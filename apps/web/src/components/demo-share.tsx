'use client';

import { useEffect, useState } from 'react';

type DemoTrip = { share_token: string; destination_name: string | null; eta: string | null; status: string; prototype?: boolean };
type DemoData = { trip?: DemoTrip | null };

export default function DemoShare({ token }: { token: string }) {
  const [trip, setTrip] = useState<DemoTrip | null | undefined>(undefined);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('wayhome-prototype') || '{}') as DemoData;
      setTrip(saved.trip?.share_token === token ? saved.trip : null);
    } catch { setTrip(null); }
  }, [token]);
  return <main className="flex min-h-screen items-center bg-[#F6F2EC] px-6 py-12 text-[#1B1F22]"><section className="mx-auto w-full max-w-2xl">
    <a href="/" className="text-sm font-bold tracking-[.13em] text-[#14313A]">WAYHOME</a>
    <p className="mt-16 text-sm font-semibold uppercase tracking-[.14em] text-[#5E6A70]">PROTOTYPE TRIP</p>
    {trip === undefined ? <h1 className="mt-5 text-4xl font-semibold tracking-[-.04em]">Opening trip plan.</h1> : trip ? <>
      <h1 className="mt-5 text-5xl font-semibold leading-tight tracking-[-.045em]">{trip.status === 'active' ? 'Trip plan shared for preview.' : 'This prototype trip has ended.'}</h1>
      {trip.destination_name && <p className="mt-8 border-t border-[#DAD4CA] pt-5 text-2xl font-semibold">Heading to {trip.destination_name}</p>}
      {trip.eta && <p className="mt-3 text-lg text-[#5E6A70]">Planned arrival {new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(trip.eta))}</p>}
      <p className="mt-8 max-w-xl border-l-2 border-[#14313A] pl-4 leading-relaxed text-[#5E6A70]">This is a local prototype link. It does not include live location, and no SMS was sent. The trip details are stored only in the browser that created them.</p>
    </> : <>
      <h1 className="mt-5 text-5xl font-semibold leading-tight tracking-[-.045em]">This prototype link is not available here.</h1>
      <p className="mt-5 max-w-xl leading-relaxed text-[#5E6A70]">Prototype trip plans are stored in the browser that created them. This link does not contain anyone’s live location.</p>
    </>}
    <a href="/" className="mt-10 inline-flex min-h-14 items-center rounded-[14px] bg-[#14313A] px-7 font-semibold text-white">Back to Wayhome</a>
  </section></main>;
}
