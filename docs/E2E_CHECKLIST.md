# E2E checklist

## M1
- [ ] Install dependencies and launch Expo Go.
- [ ] Complete the three onboarding steps.
- [ ] Request OTP using a valid E.164 phone number.
- [ ] Verify OTP and reach Home.
- [ ] Inspect Home in light and dark mode and with large system text.
- [ ] Confirm missing Supabase configuration shows a clear setup message.
- [ ] Confirm each table rejects access from another authenticated user.

## Contact website
- [ ] Deploy `share-trip` and configure `NEXT_PUBLIC_SUPABASE_URL`.
- [ ] Open an active trip link in a browser without signing in.
- [ ] Confirm the current dot and accuracy halo follow fresh location updates.
- [ ] Confirm battery and ETA show only when available.
- [ ] End the trip and confirm location disappears and the page says the trip ended.
- [ ] Try a malformed or unknown token; confirm no trip details are returned.
- [ ] Confirm map attribution remains visible at mobile and desktop sizes.
