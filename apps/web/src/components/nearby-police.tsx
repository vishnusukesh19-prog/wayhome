'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

const SEARCH_RADIUS_METERS = 15000;
const SAVED_AREA_EVENT = 'wayhome-saved-area-change';

type Coordinates = { lat: number; lon: number };
type SavedArea = Coordinates & { label: string };
type Station = Coordinates & {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  phoneSource: string | null;
  distance: number;
};
type SearchState = { area: string; stations: Station[] };

function subscribeSavedArea(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(SAVED_AREA_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SAVED_AREA_EVENT, onChange);
  };
}

function getSavedAreaSnapshot(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseSavedArea(raw: string | null): SavedArea | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SavedArea>;
    if (typeof value.lat !== 'number' || typeof value.lon !== 'number' || typeof value.label !== 'string') return null;
    return { lat: value.lat, lon: value.lon, label: value.label };
  } catch {
    return null;
  }
}

function distanceInMeters(from: Coordinates, to: Coordinates) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const a = Math.sin(latDelta / 2) ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lonDelta / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

function stationAddress(tags: Record<string, string>) {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  return [street, tags['addr:suburb'], tags['addr:city'] || tags['addr:town'], tags['addr:postcode']].filter(Boolean).join(', ');
}

export default function NearbyPolice({ storageKey = 'demo' }: { storageKey?: string }) {
  const savedKey = `wayhome-saved-police-area:${storageKey}`;
  const getSnapshot = useCallback(() => getSavedAreaSnapshot(savedKey), [savedKey]);
  const savedAreaRaw = useSyncExternalStore(subscribeSavedArea, getSnapshot, () => null);
  const savedArea = parseSavedArea(savedAreaRaw);
  const [search, setSearch] = useState<SearchState | null>(null);
  const [busy, setBusy] = useState<'current' | 'saved' | null>(null);
  const [message, setMessage] = useState('');
  const [areaLabel, setAreaLabel] = useState('My saved area');
  const [currentCoordinates, setCurrentCoordinates] = useState<Coordinates | null>(null);

  async function findStations(coordinates: Coordinates, area: string, source: 'current' | 'saved') {
    setMessage('');
    setBusy(source);
    try {
      const response = await fetch('/api/police', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(coordinates),
      });
      const result = await response.json() as { stations?: Station[]; error?: string; notice?: string };
      if (!response.ok) throw new Error(result.error || 'Nearby stations could not be loaded. Try again.');
      const stations = (result.stations ?? []).map((station) => ({
        ...station,
        distance: distanceInMeters(coordinates, station),
      })).sort((left, right) => left.distance - right.distance);
      setMessage(result.notice ?? '');
      setSearch({ area, stations });
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Nearby stations could not be loaded. Try again.');
    } finally {
      setBusy(null);
    }
  }

  function findCurrentLocation() {
    setMessage('');
    if (!navigator.geolocation) {
      setMessage('Location is not available in this browser. You can still search your saved area.');
      return;
    }
    setBusy('current');
    navigator.geolocation.getCurrentPosition((position) => {
      const coordinates = { lat: position.coords.latitude, lon: position.coords.longitude };
      setCurrentCoordinates(coordinates);
      setAreaLabel(savedArea?.label ?? 'My saved area');
      void findStations(coordinates, 'your current location', 'current');
    }, (error) => {
      setBusy(null);
      setMessage(error.code === error.PERMISSION_DENIED
        ? 'Location permission is off. Allow location for this site in your browser settings, then try again.'
        : 'Your location could not be read. Check that location is on and try again.');
    }, { enableHighAccuracy: true, maximumAge: 60000, timeout: 15000 });
  }

  function saveCurrentArea() {
    if (!currentCoordinates) return;
    const area = { ...currentCoordinates, label: areaLabel.trim() || 'My saved area' };
    try {
      window.localStorage.setItem(savedKey, JSON.stringify(area));
      window.dispatchEvent(new Event(SAVED_AREA_EVENT));
      setMessage(`${area.label} saved in this browser.`);
    } catch {
      setMessage('This browser could not save the area. Check its storage settings and try again.');
    }
  }

  function removeSavedArea() {
    try {
      window.localStorage.removeItem(savedKey);
      window.dispatchEvent(new Event(SAVED_AREA_EVENT));
      setSearch(null);
      setMessage('Saved area removed from this browser.');
    } catch {
      setMessage('This browser could not remove the saved area.');
    }
  }

  return <section aria-labelledby="nearby-police-title" className="border-y border-[#DAD4CA] py-7">
    <p className="text-sm font-semibold uppercase tracking-[.13em] text-[#5E6A70]">NEARBY HELP</p>
    <h2 id="nearby-police-title" className="mt-2 text-3xl font-semibold tracking-[-.035em]">Find a nearby police station</h2>
    <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#5E6A70]">Use your current location for a nearby search, or save a familiar area for quick access next time. Your coordinates are sent to OpenStreetMap for the station search and are not saved by Wayhome.</p>

    <div className="mt-5 flex flex-wrap gap-3">
      <button type="button" disabled={busy !== null} onClick={findCurrentLocation} className="min-h-12 rounded-[12px] bg-[#14313A] px-5 font-semibold text-white disabled:opacity-50">
        {busy === 'current' ? 'Finding stations…' : 'Use my current location'}
      </button>
      {savedArea && <button type="button" disabled={busy !== null} onClick={() => void findStations(savedArea, savedArea.label, 'saved')} className="min-h-12 rounded-[12px] border border-[#DAD4CA] px-5 font-semibold disabled:opacity-50">
        {busy === 'saved' ? 'Finding stations…' : `Search ${savedArea.label}`}
      </button>}
    </div>

    {currentCoordinates && <div className="mt-4 flex flex-col gap-3 rounded-[14px] bg-[#EEEAE3] p-4 sm:flex-row sm:items-end">
      <label className="flex-1 text-sm font-semibold text-[#5E6A70]">SAVE THIS AREA FOR NEXT TIME
        <input value={areaLabel} onChange={(event) => setAreaLabel(event.target.value)} maxLength={60} className="mt-2 min-h-12 w-full rounded-[10px] border border-[#DAD4CA] bg-[#F6F2EC] px-3 text-base font-normal text-[#1B1F22] outline-none focus:border-[#14313A]" />
      </label>
      <button type="button" onClick={saveCurrentArea} className="min-h-12 rounded-[12px] bg-[#14313A] px-5 font-semibold text-white">Save area</button>
    </div>}

    {savedArea && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-[#14313A] pl-3 text-[15px]">
      <p><span className="font-semibold">Saved area:</span> {savedArea.label}</p>
      <button type="button" onClick={removeSavedArea} className="min-h-10 text-sm font-semibold text-[#5E6A70] underline underline-offset-4">Remove saved area</button>
    </div>}

    {message && <p role="status" className="mt-4 border-l-2 border-[#14313A] pl-3 text-[15px] text-[#5E6A70]">{message}</p>}

    {search && <div className="mt-6" aria-live="polite">
      <h3 className="text-lg font-semibold">Stations near {search.area}</h3>
      {search.stations.length ? <>
        <p className="mt-1 text-sm text-[#5E6A70]">Sorted by straight-line distance · within {SEARCH_RADIUS_METERS / 1000} km</p>
        <ul className="mt-2">
          {search.stations.slice(0, 8).map((station) => <li key={station.id} className="flex flex-col justify-between gap-3 border-t border-[#DAD4CA] py-4 sm:flex-row sm:items-center">
            <div>
              <h4 className="text-xl font-semibold">{station.name}</h4>
              <p className="mt-1 text-[15px] text-[#5E6A70]">{station.address || 'Address not listed'} · {formatDistance(station.distance)}</p>
            </div>
            <div className="flex shrink-0 gap-5 text-[15px] font-semibold">
              {station.phone ? <a className="inline-flex min-h-11 items-center text-[#14313A] underline underline-offset-4" href={`tel:${station.phone.replace(/[^\d+]/g, '')}`}>Call {station.phone}</a> : <span className="inline-flex min-h-11 items-center text-[#5E6A70]">No phone listed</span>}
              <a className="inline-flex min-h-11 items-center text-[#14313A] underline underline-offset-4" href={`https://www.openstreetmap.org/?mlat=${station.lat}&mlon=${station.lon}#map=18/${station.lat}/${station.lon}`} target="_blank" rel="noreferrer">Open map</a>
            </div>
            {station.phone && station.phoneSource && <a className="text-xs text-[#5E6A70] underline underline-offset-2" href={station.phoneSource} target="_blank" rel="noreferrer">Phone listing source</a>}
          </li>)}
        </ul>
      </> : <p className="mt-3 text-[15px] leading-relaxed text-[#5E6A70]">OpenStreetMap did not return a police station within {SEARCH_RADIUS_METERS / 1000} km. Its local listings may be incomplete. Try the saved area or call 112 for immediate help.</p>}
      <p className="mt-3 border-t border-[#DAD4CA] pt-3 text-xs text-[#5E6A70]">Station listings and map links use <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap data</a>. Confirm details before travelling. For immediate help in India, call <a className="font-semibold underline underline-offset-2" href="tel:112">112</a>.</p>
    </div>}
  </section>;
}
