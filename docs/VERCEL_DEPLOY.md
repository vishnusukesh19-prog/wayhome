# Publish Wayhome with Vercel

The Vercel project is linked to the GitHub repository. A push to master starts a new deployment automatically.

## Project settings

The web app is in the apps/web workspace. In Vercel Project Settings:

- Set Root Directory to apps/web.
- Keep the detected Next.js framework preset and default build command (npm run build).
- Enable Include source files outside of the Root Directory if Vercel shows that option, so workspace files and the root lockfile are available.
- Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to the Production and Preview environments. Use the project URL and publishable key from Supabase Project Settings → API.
- Redeploy the latest master commit.

The web package must declare each library it imports. The Supabase client is declared directly in apps/web/package.json; this fixes the earlier Vercel build error where the package was only present through the mobile workspace.

After deployment, open the assigned HTTPS domain and check /, /app, /hardware, and a live trip share link. Web Serial works in desktop Chrome or Brave on HTTPS, with the ESP32 connected to the same computer.

## Public dashboard and GSM

The public dashboard is available at `/demo` and `/app`; visitors do not need an account or approval. Trip plans and trusted contacts are saved in each visitor's browser.

The browser sends an SOS request to an ESP32 connected to that same computer over USB. The A7670C sends the SMS to opted-in contacts saved in that browser. SMS delivery needs an active SIM and network coverage. Web Serial requires desktop Chrome or Brave and an HTTPS deployment (localhost also works for development).

Supabase is not required for visitors to open the public dashboard. Do not add Twilio credentials or private contact numbers to Vercel environment variables or GitHub.
