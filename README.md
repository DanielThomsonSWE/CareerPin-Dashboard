# CareerPin Operations Dashboard

Separate React/Vite front end for monitoring CareerPin events, capacity, headcount, attendance A/B testing, filter usage, and API health.

## Run locally

```bash
npm install
npm run dev
```

The app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env.local`. The publishable key is safe for browser use; never add a `service_role` key to this project.

The dashboard queries `events` for event health and `interactions` for attendance/filter metrics. If Supabase table access is not configured yet, it shows demo data and an explanatory warning. See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md).

The current mobile app records attendance and filter interactions but does not yet persist the A/B variant on each interaction. The dashboard therefore shows the A/B comparison with demo data until a `variant` field is added to the interaction record.
