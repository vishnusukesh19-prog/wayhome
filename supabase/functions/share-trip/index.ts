import { createClient } from 'npm:@supabase/supabase-js@2.57.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store, private',
  'Content-Type': 'application/json; charset=utf-8',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: 'invalid_request' }, 400); }
  const token = body && typeof body === 'object' && 'token' in body ? (body as { token?: unknown }).token : null;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return json({ error: 'not_found' }, 404);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: 'temporarily_unavailable' }, 503);
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: trip, error: tripError } = await supabase.from('trips')
    .select('id,user_id,status,eta,destination_name,dest_lat,dest_lng,ended_at')
    .eq('share_token', token).maybeSingle();
  if (tripError) return json({ error: 'temporarily_unavailable' }, 503);
  if (!trip) return json({ error: 'not_found' }, 404);

  const { data: profile } = await supabase.from('profiles').select('name').eq('id', trip.user_id).maybeSingle();
  const name = typeof profile?.name === 'string' && profile.name.trim() ? profile.name.trim() : null;
  if (trip.status === 'ended') return json({ state: 'ended', name, endedAt: trip.ended_at });
  if (trip.status === 'arrived') return json({ state: 'arrived', name, endedAt: trip.ended_at });

  const [{ data: activeAlert }, { data: location, error: locationError }] = await Promise.all([
    supabase.from('alerts').select('id').eq('trip_id', trip.id).eq('status', 'active').order('triggered_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('locations').select('lat,lng,accuracy,battery,recorded_at').eq('trip_id', trip.id).order('recorded_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (locationError) return json({ error: 'temporarily_unavailable' }, 503);
  if (!location) return json({ state: 'waiting', name });
  const alertActive = Boolean(activeAlert) || trip.status === 'alert';
  const state = alertActive ? 'alert' : trip.status === 'overdue' ? 'overdue' : 'active';
  const battery = typeof location.battery === 'number' ? Math.max(0, Math.min(100, Math.round(location.battery <= 1 ? location.battery * 100 : location.battery))) : null;
  return json({
    state,
    name,
    current: { lat: location.lat, lng: location.lng, accuracy: location.accuracy },
    destination: typeof trip.dest_lat === 'number' && typeof trip.dest_lng === 'number' ? { lat: trip.dest_lat, lng: trip.dest_lng } : null,
    destinationName: trip.destination_name,
    eta: trip.eta,
    battery,
    updatedAt: location.recorded_at,
  });
});
