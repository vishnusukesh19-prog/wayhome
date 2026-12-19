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

## SMS and secrets

The website's Edge Function SMS route uses Twilio and its secrets stay in Supabase. The A7670C firmware SMS route is separate and remains disabled until a SIM and private emergency-number configuration are available. Never put Twilio credentials or private phone numbers in Vercel client environment variables or GitHub.
