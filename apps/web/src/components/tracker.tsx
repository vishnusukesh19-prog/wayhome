'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Point } from './trip-map';

const TripMap = dynamic(() => import('./trip-map'), { ssr: false, loading: () => <div className="absolute inset-0 bg-[#EAE6DF]" /> });
type LiveTrip = { state: 'active' | 'overdue' | 'alert'; name: string | null; current: Point; destination: Point | null; destinationName: string | null; eta: string | null; battery: number | null; updatedAt: string };
type WaitingTrip = { state: 'waiting'; name: string | null };
type EndTrip = { state: 'ended' | 'arrived'; name: string | null; endedAt: string | null };
type ApiTrip = LiveTrip | WaitingTrip | EndTrip;
type ViewState = { kind: 'loading' } | { kind: 'error' } | { kind: 'data'; trip: ApiTrip };

export default function Tracker({ token }: { token: string }) {
  const [view, setView] = useState<ViewState>(token ? { kind: 'loading' } : { kind: 'error' });
  const [now, setNow] = useState(Date.now());
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!base || !token) { setView({ kind: 'error' }); return; }
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch(`${base.replace(/\/$/, '')}/functions/v1/share-trip`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }), cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Unavailable');
      const trip = await response.json() as ApiTrip;
      if (trip.state === 'active' || trip.state === 'overdue' || trip.state === 'alert') {
        if (!trip.current || !Number.isFinite(trip.current.lat) || !Number.isFinite(trip.current.lng)) throw new Error('Invalid trip response');
      } else if (trip.state !== 'waiting' && trip.state !== 'ended' && trip.state !== 'arrived') throw new Error('Invalid trip response');
      setView({ kind: 'data', trip });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setView({ kind: 'error' });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [token]);
  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 5000);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { request.current?.abort(); request.current = null; window.clearInterval(interval); window.clearInterval(clock); };
  }, [load]);
  const trip = view.kind === 'data' ? view.trip : null;
  const live = trip && (trip.state === 'active' || trip.state === 'overdue' || trip.state === 'alert') ? trip : null;
  const ended = trip?.state === 'ended' || trip?.state === 'arrived';
  return <main className="relative h-[100svh] min-h-[100svh] overflow-hidden bg-[#EAE6DF]">
    {live ? <TripMap current={live.current} destination={live.destination} /> : <div className="absolute inset-0" aria-hidden="true" />}
    {live && <div className="pointer-events-none absolute left-5 top-5 rounded-full border border-[#DAD4CA] bg-[#F6F2EC] px-3 py-2 text-[15px] font-semibold text-[#14313A]"><span className={`mr-2 inline-block h-2 w-2 rounded-full ${live.state === 'alert' || live.state === 'overdue' ? 'bg-[#E5484D]' : 'bg-[#14313A]'}`} aria-hidden="true" />{live.state === 'alert' ? 'Safety alert' : live.state === 'overdue' ? 'Trip update' : 'Live trip'}</div>}
    <section aria-live="polite" className="absolute inset-x-0 bottom-0 mx-auto max-w-[520px] rounded-t-[24px] border border-[#DAD4CA] bg-[#F6F2EC] px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-6 md:bottom-6 md:left-6 md:right-auto md:mx-0 md:w-[min(440px,calc(100vw-48px))] md:rounded-[24px]">
      {ended ? <EndState trip={trip as EndTrip} /> : live ? <LiveState trip={live} now={now} /> : <WaitingState loading={view.kind === 'loading'} waiting={trip?.state === 'waiting'} />}
    </section>
  </main>;
}

function LiveState({ trip, now }: { trip: LiveTrip; now: number }) {
  const name = trip.name?.trim() || 'Your contact';
  const updated = timeAgo(trip.updatedAt, now);
  const heading = trip.state === 'alert' ? `${name} has an active safety alert.` : trip.state === 'overdue' ? `${name} is still on her way.` : `${name} is on her way.`;
  return <>
    <div className="mb-3 flex items-center gap-2 text-[15px] font-semibold tracking-[0.08em] text-[#5E6A70]"><span className={`h-2 w-2 rounded-full ${trip.state === 'alert' || trip.state === 'overdue' ? 'bg-[#E5484D]' : 'bg-[#14313A]'}`} aria-hidden="true" />{trip.state === 'alert' ? 'SAFETY ALERT' : trip.state === 'overdue' ? 'TRIP UPDATE' : 'LIVE TRIP'}</div>
    <h1 className="text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#1B1F22]">{heading}</h1>
    <p className="mt-3 text-[15px] text-[#5E6A70]">Updated {updated}.</p>
    <div className="my-5 h-px bg-[#DAD4CA]" />
    <div className="grid grid-cols-2 gap-5"><Metric label="ETA" value={trip.eta ? formatEta(trip.eta) : 'Not shared'} /><Metric label="BATTERY" value={typeof trip.battery === 'number' ? `${Math.round(trip.battery)}%` : 'Not shared'} /></div>
    {trip.destinationName && <p className="mt-5 truncate text-[15px] text-[#5E6A70]">Heading to <span className="font-semibold text-[#1B1F22]">{trip.destinationName}</span></p>}
    <p className="mt-5 text-[15px] leading-relaxed text-[#5E6A70]">This location is shared with you for this trip. The map stops updating when sharing ends.</p>
  </>;
}

function EndState({ trip }: { trip: EndTrip }) {
  return <><div className="mb-3 text-[15px] font-semibold tracking-[0.08em] text-[#5E6A70]">TRIP UPDATE</div><h1 className="text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#1B1F22]">{trip.state === 'arrived' ? `${trip.name?.trim() || 'Your contact'} arrived safely.` : 'This trip has ended.'}</h1><p className="mt-3 text-[15px] text-[#5E6A70]">Location sharing has stopped.</p></>;
}

function WaitingState({ loading, waiting }: { loading: boolean; waiting: boolean }) {
  return <><div className="mb-3 text-[15px] font-semibold tracking-[0.08em] text-[#5E6A70]">TRIP UPDATE</div><h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] text-[#1B1F22]">{loading ? 'Connecting to the trip.' : waiting ? 'Waiting for the first location update.' : 'This trip update is unavailable.'}</h1><p className="mt-3 text-[15px] leading-relaxed text-[#5E6A70]">{loading ? 'Waiting for a secure location update.' : waiting ? 'Location will appear when the trip begins sharing.' : 'The link may have ended or the update could not be reached. Try again in a moment.'}</p></>;
}
function Metric({ label, value }: { label: string; value: string }) { return <div><div className="text-[15px] font-semibold tracking-[0.08em] text-[#5E6A70]">{label}</div><div className="mt-1 tabular-nums text-[22px] font-semibold tracking-[-0.02em] text-[#1B1F22]">{value}</div></div>; }
function timeAgo(value: string, now: number) { const timestamp = new Date(value).getTime(); if (!Number.isFinite(timestamp)) return 'a moment ago'; const seconds = Math.max(0, Math.floor((now - timestamp) / 1000)); if (seconds < 5) return 'just now'; if (seconds < 60) return `${seconds} seconds ago`; const minutes = Math.floor(seconds / 60); return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`; }
function formatEta(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Not shared' : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date); }
