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

## Run mobile

```sh
npm run mobile
```

Scan the Expo Go QR code. M3 requires a development build: `npm --workspace apps/mobile run android`.

## Run web

Copy `apps/web/.env.example` to `apps/web/.env.local` and set the Supabase project URL. Then run:

```sh
npm run web
```

The contact route is `/t/<share-token>`. It requires the `share-trip` Edge Function to be deployed. The page asks that endpoint for a minimal public response; it never queries trip tables directly. For production maps, configure an OSM tile provider that suits your expected traffic. The default OpenStreetMap tile service is best-effort and has usage limits; retain visible attribution and do not suppress the browser Referer.

## Deploy Edge Functions

Deploy the public share endpoint with `npx supabase functions deploy share-trip`. The function needs no SMS-provider credentials. Supabase supplies its project URL and service role key to the Edge runtime. M2 will add SMS and webhook functions; configure their provider credentials with `npx supabase secrets set KEY=value`. Never commit those secrets.
