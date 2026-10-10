revoke all on all tables in schema public from anon;
drop policy "profile owner" on public.profiles;
create policy "profile owner" on public.profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy "contact owner" on public.contacts;
create policy "contact owner" on public.contacts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy "trip owner" on public.trips;
create policy "trip owner" on public.trips for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy "locations trip owner" on public.locations;
create policy "locations trip owner" on public.locations for all to authenticated
using (exists (select 1 from public.trips t where t.id = locations.trip_id and t.user_id = (select auth.uid())))
with check (exists (select 1 from public.trips t where t.id = locations.trip_id and t.user_id = (select auth.uid())));
drop policy "alert owner" on public.alerts;
create policy "alert owner" on public.alerts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy "evidence alert owner" on public.evidence;
create policy "evidence alert owner" on public.evidence for all to authenticated
using (exists (select 1 from public.alerts a where a.id = evidence.alert_id and a.user_id = (select auth.uid())))
with check (exists (select 1 from public.alerts a where a.id = evidence.alert_id and a.user_id = (select auth.uid())));
create index if not exists evidence_alert_id_idx on public.evidence(alert_id);
