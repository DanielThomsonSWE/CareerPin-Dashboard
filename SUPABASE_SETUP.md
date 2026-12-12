# Supabase setup

The dashboard reads `public.events` and `public.interactions` using the publishable key. The project currently has both tables, but their Data API permissions do not yet allow the `anon` role to read them.

Run the following in the Supabase SQL Editor only after confirming that event details are appropriate for public read access:

```sql
grant usage on schema public to anon;
grant select on table public.events to anon;

alter table public.events enable row level security;

drop policy if exists "Public can read events" on public.events;
create policy "Public can read events"
on public.events
for select
to anon
using (true);
```

Do not expose raw `public.interactions` to anonymous browsers if it contains user IDs. For a real operations deployment, use an authenticated ops account or create a sanitized aggregate view containing only counts. The current dashboard falls back to demo interaction data when interaction access is unavailable.

The dashboard's Version A/B selector is currently a local preview control. To persist it for the mobile app, add a protected `feature_flags` table and connect updates through authenticated access. Do not expose a Supabase `service_role` key in this frontend.
