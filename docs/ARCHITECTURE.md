# Wayhome architecture

M1 is an Expo Router TypeScript mobile app with Supabase phone OTP, SecureStore-backed auth, and a Postgres schema whose tables all enable RLS. Only a signed-in owner may access profile, contacts, trips, locations, alerts, and evidence. Public trip viewing must use a token-validating Edge Function; direct anonymous table reads are intentionally absent. Provider secrets belong only in Edge Function secrets. Mobile public configuration uses `EXPO_PUBLIC_*` variables in local `.env`.
