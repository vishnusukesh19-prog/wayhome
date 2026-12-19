# Setup

## Requirements

Node.js 20.19+ and npm 10+, Expo Go for M1/M2. Create a Supabase project. Enable Phone in Authentication and configure its SMS OTP provider. Supabase credentials and provider setup were not supplied, so live OTP signup requires that configuration.

## Install

```sh
npm install
```

## Environment

Copy `.env.example` to `apps/mobile/.env`. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` from Supabase Project Settings → API. Never place service-role or SMS-provider secrets in the mobile app.

## Run migrations

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

## Local mobile storage

The mobile app opens its SQLite database before rendering the screens. The database is the device-side source of truth for profile data, contacts, settings, last known location, and the persistent SMS outbox. Remote Supabase sync will update this cache when the sync milestones are implemented. Do not put Supabase service-role keys or SMS provider secrets in the app.

The Settings screen includes a readiness check. Location permission can be requested there. Expo Go can report whether a text-message app is available, but it cannot verify Android direct-SMS permission or SIM delivery; those checks require the native Android SMS module and a development build.

## Run mobile

```sh
npm run mobile
```

Scan the Expo Go QR code. Android background location and direct SIM SMS require a development build: `npm --workspace apps/mobile run android`.

## Run web

Copy `apps/web/.env.example` to `apps/web/.env.local` and set the Supabase project URL and publishable key (or legacy anon key). Never put a service-role key in a browser environment. Then run:

```sh
npm run web
```

The home route provides phone OTP sign-in, trip creation and sharing, and trusted-contact management. Browser trip sharing requires location permission and keeping the page open; use the mobile app for background location. SMS invitations and SOS messages are not sent until an SMS provider is configured. The contact route is `/t/<share-token>`. It requires the `share-trip` Edge Function to be deployed. The page asks that endpoint for a minimal public response; it never queries trip tables directly. For production maps, configure an OSM tile provider that suits your expected traffic. The default OpenStreetMap tile service is best-effort and has usage limits; retain visible attribution and do not suppress the browser Referer.

### Hardware telemetry and SOS SMS

The dashboard can read the ESP32 over Web Serial. When signed in with an active trip, fresh device GPS fixes are stored in that trip. A device alert or the website SOS countdown creates an SOS record and calls the authenticated `send-sos` Edge Function. That function sends only to contacts whose owners confirm that they agreed to receive Wayhome SMS. It needs the migration `20261219090000_sos_sms_delivery_ledger.sql` and the Edge Function deployed.

The browser dashboard's server SMS path uses Twilio and requires those credentials in Supabase Edge Function secrets. The A7670C can send directly over its SIM, but the firmware keeps this separate path disabled by default. When you have a SIM and a recipient number, copy firmware/wayhome_config.example.h to the ignored firmware/wayhome_config.h, set SMS enabled and put the number there, then flash the sketch. The private config file is excluded from Git. The current firmware sends to one configured number; it does not yet load the website's contact list.

The live database must be active before applying migrations or deploying functions. Deploy with `npx supabase db push`, then `npx supabase functions deploy send-sos`. `share-trip` is a public token-based endpoint; `send-sos` requires a valid signed-in user. Test with an opted-in number you control before relying on it.

For a clickable prototype without phone sign-in, choose **Open the working prototype** on the welcome screen. Prototype trips and contacts are stored in that browser's local storage only. Prototype share links only show the saved trip plan in the same browser; they do not share live location or send SMS.

Vercel deployment settings are documented in [VERCEL_DEPLOY.md](VERCEL_DEPLOY.md).

## Deploy Edge Functions

Deploy the public share endpoint with `npx supabase functions deploy share-trip`. The function needs no SMS-provider credentials. Supabase supplies its project URL and service role key to the Edge runtime. M2 will add SMS and webhook functions; configure their provider credentials with `npx supabase secrets set KEY=value`. Never commit those secrets.
