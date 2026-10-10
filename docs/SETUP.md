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

M4 will add `/apps/web`; no web app exists in M1.

## Deploy Edge Functions

M2 will add SMS and webhook functions. Then deploy with `npx supabase functions deploy FUNCTION_NAME` and configure credentials with `npx supabase secrets set KEY=value`. Never commit those secrets.
