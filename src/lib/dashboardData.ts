import { supabase } from './supabase';

export type OpsEvent = {
  id: string;
  company: string;
  title: string;
  startTime: string;
  endTime: string;
  locationName: string;
  headcount: number;
  maxCapacity: number | null;
};

export type Interaction = {
  interaction: string;
  eventId: string | null;
  createdAt: string;
  variant?: 'A' | 'B';
};

export type SourceStatus = { name: string; status: 'ok' | 'error'; detail: string };

export type DashboardData = {
  events: OpsEvent[];
  interactions: Interaction[];
  sources: SourceStatus[];
  warnings: string[];
  demo: boolean;
};

export const demoEvents: OpsEvent[] = [
  { id: 'demo-1', company: 'Roblox', title: 'Level Design Workshop', startTime: '2026-12-12T17:00:00-05:00', endTime: '2026-12-12T19:00:00-05:00', locationName: 'Klaus 1116', headcount: 42, maxCapacity: 80 },
  { id: 'demo-2', company: 'Databricks', title: 'Big Data Big Impact', startTime: '2026-12-13T18:30:00-05:00', endTime: '2026-12-13T19:30:00-05:00', locationName: 'Howey Physics L3', headcount: 28, maxCapacity: 60 },
  { id: 'demo-3', company: 'Stripe', title: 'SWE Internship Lunch & Learn', startTime: '2026-12-14T12:00:00-05:00', endTime: '2026-12-14T14:00:00-05:00', locationName: 'Klaus 1116 E&W', headcount: 92, maxCapacity: 100 },
  { id: 'demo-4', company: 'Samsung Research America', title: 'Intern Program Info Session', startTime: '2026-12-15T13:30:00-05:00', endTime: '2026-12-15T14:30:00-05:00', locationName: 'Virtual', headcount: 17, maxCapacity: null },
];

export const demoInteractions: Interaction[] = [
  ...Array.from({ length: 31 }, (_, index) => ({ interaction: 'attendance', eventId: 'demo-1', createdAt: new Date().toISOString(), variant: index < 18 ? 'A' as const : 'B' as const })),
  ...Array.from({ length: 22 }, () => ({ interaction: 'feature:map_tab_selected', eventId: null, createdAt: new Date().toISOString() })),
  ...Array.from({ length: 14 }, () => ({ interaction: 'feature:events_tab_selected', eventId: null, createdAt: new Date().toISOString() })),
  ...Array.from({ length: 15 }, () => ({ interaction: 'feature:search_submitted', eventId: null, createdAt: new Date().toISOString() })),
  ...Array.from({ length: 9 }, () => ({ interaction: 'feature:route_requested', eventId: 'demo-1', createdAt: new Date().toISOString() })),
  ...Array.from({ length: 6 }, () => ({ interaction: 'feature:settings_opened', eventId: null, createdAt: new Date().toISOString() })),
  ...Array.from({ length: 5 }, () => ({ interaction: 'feature:contribute_tab_selected', eventId: null, createdAt: new Date().toISOString() })),
];

function value(row: Record<string, unknown>, ...keys: string[]) {
  return keys.map((key) => row[key]).find((item) => item !== undefined && item !== null);
}

function normalizeEvent(row: Record<string, unknown>, index: number): OpsEvent {
  const rawCapacity = value(row, 'max_capacity', 'maxCapacity');
  return {
    id: String(value(row, 'id') ?? `event-${index}`),
    company: String(value(row, 'company', 'company_name') ?? 'Unknown company'),
    title: String(value(row, 'title', 'name') ?? 'Untitled event'),
    startTime: String(value(row, 'start_time', 'startTime', 'start') ?? new Date().toISOString()),
    endTime: String(value(row, 'end_time', 'endTime', 'end') ?? value(row, 'start_time', 'startTime', 'start') ?? new Date().toISOString()),
    locationName: String(value(row, 'location_name', 'locationName', 'location') ?? 'Location pending'),
    headcount: Number(value(row, 'headcount', 'initial_headcount', 'initialHeadcount') ?? 0),
    maxCapacity: rawCapacity === undefined ? null : Number(rawCapacity),
  };
}

function normalizeInteraction(row: Record<string, unknown>): Interaction {
  const rawVariant = String(value(row, 'variant', 'experiment_variant') ?? '');
  return {
    interaction: String(value(row, 'interaction', 'event') ?? 'unknown'),
    eventId: value(row, 'event_id', 'eventId') ? String(value(row, 'event_id', 'eventId')) : null,
    createdAt: String(value(row, 'created_at', 'createdAt') ?? new Date().toISOString()),
    variant: rawVariant === 'A' || rawVariant === 'B' ? rawVariant : undefined,
  };
}

export async function loadDashboardData(): Promise<DashboardData> {
  if (!supabase) {
    return {
      events: demoEvents,
      interactions: demoInteractions,
      demo: true,
      warnings: ['Supabase environment variables are missing. Showing demo data.'],
      sources: [{ name: 'Supabase', status: 'error', detail: 'Environment variables missing' }],
    };
  }

  const [eventsResult, interactionsResult] = await Promise.all([
    supabase.from('events').select('*').limit(100),
    supabase.from('interactions').select('*').limit(1000),
  ]);
  const warnings: string[] = [];
  const sources: SourceStatus[] = [];

  if (eventsResult.error) {
    warnings.push(`Events query failed: ${eventsResult.error.message}`);
    sources.push({ name: 'Events API', status: 'error', detail: eventsResult.error.message });
  } else {
    sources.push({ name: 'Events API', status: 'ok', detail: `${eventsResult.data?.length ?? 0} records` });
  }
  if (interactionsResult.error) {
    warnings.push(`Interactions query failed: ${interactionsResult.error.message}`);
    sources.push({ name: 'Interactions API', status: 'error', detail: interactionsResult.error.message });
  } else {
    sources.push({ name: 'Interactions API', status: 'ok', detail: `${interactionsResult.data?.length ?? 0} records` });
  }

  return {
    events: eventsResult.error ? demoEvents : (eventsResult.data ?? []).map((row, index) => normalizeEvent(row, index)),
    interactions: interactionsResult.error ? [] : (interactionsResult.data ?? []).map((row) => normalizeInteraction(row)),
    sources,
    warnings,
    demo: Boolean(eventsResult.error),
  };
}
