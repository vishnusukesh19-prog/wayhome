import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store, private",
  "Content-Type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST")
    return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const fromNumber = Deno.env.get("TWILIO_FROM_NUMBER");
  const messagingServiceSid = Deno.env.get("TWILIO_MESSAGING_SERVICE_SID");
  if (!url || !anonKey || !serviceKey)
    return json({ error: "temporarily_unavailable" }, 503);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer "))
    return json({ error: "unauthorized" }, 401);
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "unauthorized" }, 401);

  let body: { alertId?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
  if (
    typeof body.alertId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(body.alertId)
  )
    return json({ error: "invalid_request" }, 400);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: alert, error: alertError } = await admin
    .from("alerts")
    .select("id,user_id,trip_id,type,status,triggered_at")
    .eq("id", body.alertId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (alertError) return json({ error: "temporarily_unavailable" }, 503);
  if (!alert || alert.type !== "sos" || alert.status !== "active")
    return json({ error: "not_found" }, 404);

  const { data: recentAlerts, error: rateError } = await admin
    .from("alerts")
    .select("id")
    .eq("user_id", user.id)
    .eq("type", "sos")
    .gt("triggered_at", new Date(Date.now() - 60_000).toISOString())
    .neq("id", alert.id)
    .limit(1);
  if (rateError) return json({ error: "temporarily_unavailable" }, 503);
  if (recentAlerts?.length) return json({ error: "rate_limited" }, 429);

  const { data: recipients, error: contactsError } = await admin
    .from("contacts")
    .select("id,name,phone,tier")
    .eq("user_id", user.id)
    .eq("status", "accepted");
  if (contactsError) return json({ error: "temporarily_unavailable" }, 503);
  const eligible = (recipients ?? []).filter(
    (contact) =>
      (contact.tier === "sos_only" || contact.tier === "trips_and_sos") &&
      /^\+[1-9]\d{7,14}$/.test(contact.phone),
  );
  if (!eligible.length)
    return json({
      sent: 0,
      failed: 0,
      message: "No opted-in contacts are available.",
    });
  if (!accountSid || !authToken || (!fromNumber && !messagingServiceSid))
    return json({ error: "sms_not_configured" }, 503);

  let tripQuery = admin
    .from("trips")
    .select("id,share_token")
    .eq("user_id", user.id)
    .in("status", ["active", "overdue", "alert"]);
  if (alert.trip_id) tripQuery = tripQuery.eq("id", alert.trip_id);
  const { data: trip } = await tripQuery
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  let location: { lat: number; lng: number } | null = null;
  if (trip) {
    const { data } = await admin
      .from("locations")
      .select("lat,lng")
      .eq("trip_id", trip.id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data && Number.isFinite(data.lat) && Number.isFinite(data.lng))
      location = data;
  }
  const displayName =
    typeof user.user_metadata?.name === "string" &&
    user.user_metadata.name.trim()
      ? user.user_metadata.name.trim().slice(0, 60)
      : "A Wayhome user";
  const publicBase = Deno.env.get("PUBLIC_WEB_URL")?.replace(/\/+$/, "");
  const links = [
    location
      ? `Location: https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=16/${location.lat}/${location.lng}`
      : "",
    trip && publicBase ? `Live trip: ${publicBase}/t/${trip.share_token}` : "",
  ].filter(Boolean);
  const messageBody = [
    `SOS: ${displayName} needs help now.`,
    ...links,
    "If there is immediate danger, contact local emergency services.",
  ].join("\n");
  const basic = btoa(`${accountSid}:${authToken}`);
  let sent = 0;
  let failed = 0;

  for (const recipient of eligible) {
    const { data: ledgerRow, error: ledgerError } = await admin
      .from("sms_deliveries")
      .insert({
        alert_id: alert.id,
        contact_id: recipient.id,
        user_id: user.id,
        status: "sending",
      })
      .select("id")
      .maybeSingle();
    if (ledgerError || !ledgerRow) continue;

    const form = new URLSearchParams({
      To: recipient.phone,
      Body: messageBody,
    });
    if (messagingServiceSid)
      form.set("MessagingServiceSid", messagingServiceSid);
    else form.set("From", fromNumber!);
    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${basic}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form,
          signal: AbortSignal.timeout(12_000),
        },
      );
      const result = (await response.json()) as { sid?: string };
      const delivered = response.ok && typeof result.sid === "string";
      await admin
        .from("sms_deliveries")
        .update({
          status: delivered ? "sent" : "failed",
          provider_message_id: delivered ? result.sid : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", ledgerRow.id);
      if (delivered) sent += 1;
      else failed += 1;
    } catch {
      await admin
        .from("sms_deliveries")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("id", ledgerRow.id);
      failed += 1;
    }
  }
  return json({ sent, failed });
});
