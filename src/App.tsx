import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { demoEvents, loadDashboardData, type DashboardData, type Interaction, type OpsEvent } from './lib/dashboardData';
import './App.css';

type EventTab = 'all' | 'past' | 'upcoming';

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

function capacityPercent(event: OpsEvent) {
  return event.maxCapacity ? Math.min(100, Math.round((event.headcount / event.maxCapacity) * 100)) : null;
}

function countInteractions(interactions: Interaction[], prefix: string) {
  const counts = new Map<string, number>();
  interactions.filter((item) => item.interaction.startsWith(prefix)).forEach((item) => {
    const label = item.interaction.replace(prefix, '').replace(/_/g, ' ').replace(':', ' / ');
    counts.set(label, (counts.get(label) ?? 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function VerticalBarChart({ entries, empty }: { entries: [string, number][]; empty: string }) {
  if (!entries.length) return <p className="panel-copy">{empty}</p>;
  return <div className="usage-chart"><div className="usage-bars">{entries.map(([label, count]) => <div className="usage-bar-item" key={label} title={`${label}: ${count} interactions`}><b>{count}</b><div className="usage-bar-track"><i style={{ height: `${Math.max(10, (count / entries[0][1]) * 100)}%` }} /></div><span>{label}</span></div>)}</div></div>;
}

function App() {
  const [data, setData] = useState<DashboardData>({ events: demoEvents, interactions: [], sources: [], warnings: [], demo: true });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [eventTab, setEventTab] = useState<EventTab>('all');
  const [now, setNow] = useState(() => Date.now());
  const [lastUpdated, setLastUpdated] = useState(() => new Date());

  const refresh = async () => {
    setLoading(true);
    setData(await loadDashboardData());
    setLastUpdated(new Date());
    setNow(Date.now());
    setLoading(false);
  };

  useEffect(() => { void refresh(); }, []);

  const events = useMemo(() => {
    if (data.demo) return data.events;
    const attendanceByEvent = new Map<string, number>();
    data.interactions.filter((item) => item.interaction === 'attendance' && item.eventId).forEach((item) => attendanceByEvent.set(item.eventId as string, (attendanceByEvent.get(item.eventId as string) ?? 0) + 1));
    return data.events.map((event) => ({ ...event, headcount: event.headcount + (attendanceByEvent.get(event.id) ?? 0) }));
  }, [data]);
  const tabEvents = useMemo(() => {
    if (eventTab === 'past') return events.filter((event) => new Date(event.endTime).getTime() < now);
    if (eventTab === 'upcoming') return events.filter((event) => new Date(event.endTime).getTime() >= now);
    return events;
  }, [eventTab, events, now]);
  const pastEvents = useMemo(() => events.filter((event) => new Date(event.endTime).getTime() < now), [events, now]);
  const upcomingEvents = useMemo(() => events.filter((event) => new Date(event.endTime).getTime() >= now), [events, now]);
  const filteredEvents = useMemo(() => tabEvents.filter((event) => `${event.company} ${event.title}`.toLowerCase().includes(query.toLowerCase())), [query, tabEvents]);
  const totalHeadcount = events.reduce((total, event) => total + event.headcount, 0);
  const capacityEvents = events.filter((event) => event.maxCapacity);
  const capacityUsage = capacityEvents.length ? Math.round((capacityEvents.reduce((total, event) => total + event.headcount / (event.maxCapacity as number), 0) / capacityEvents.length) * 100) : 0;
  const attendance = data.interactions.filter((item) => item.interaction === 'attendance');
  const versionA = attendance.filter((item) => item.variant === 'A').length;
  const versionB = attendance.filter((item) => item.variant === 'B').length;
  const variantTracked = versionA + versionB > 0;
  const filterCounts = countInteractions(data.interactions, 'filter_selected_');
  const featureCounts = countInteractions(data.interactions, 'feature:');
  const apiErrors = data.sources.filter((source) => source.status === 'error').length;

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div><p className="eyebrow">CAREERPIN OPERATIONS</p><h1>Operations dashboard</h1></div>
        <div className="topbar-actions"><span className="live-status"><span className={`status-dot ${data.demo ? 'is-warning' : ''}`} /> {data.demo ? 'Preview mode' : 'Live data'}</span><button className="button secondary" onClick={() => void refresh()} type="button">Refresh</button></div>
      </header>

      {data.warnings.length > 0 ? <div className="notice"><strong>Data note:</strong> {data.warnings.join(' · ')}<span> Configure Supabase table grants to enable live metrics.</span></div> : null}

      <section className="metrics" aria-label="MVP metrics">
        <Metric label="Upcoming events" value={String(data.events.length)} detail="Events in the monitor" />
        <Metric label="Student check-ins" value={String(totalHeadcount)} detail="Current event headcount" />
        <Metric label="Capacity usage" value={`${capacityUsage}%`} detail="Average for capped events" />
        <Metric label="A/B check-ins" value={variantTracked ? `${versionA} / ${versionB}` : '—'} detail={variantTracked ? 'Version A / Version B' : 'Variant not recorded yet'} />
        <Metric label="API errors" value={String(apiErrors)} detail={apiErrors ? 'Sources need attention' : 'No errors reported'} tone={apiErrors ? 'danger' : 'default'} />
      </section>

      <section className="workspace-grid">
        <div className="panel events-panel">
          <div className="panel-heading"><div><p className="eyebrow">1 · EVENT HEALTH</p><h2>Event monitor</h2></div><input aria-label="Search events" onChange={(event) => setQuery(event.target.value)} placeholder="Search events" value={query} /></div>
          <div className="event-tabs" role="tablist" aria-label="Event status"><TabButton active={eventTab === 'all'} label={`All events · ${events.length}`} onClick={() => setEventTab('all')} /><TabButton active={eventTab === 'past'} label={`Past events · ${pastEvents.length}`} onClick={() => setEventTab('past')} /><TabButton active={eventTab === 'upcoming'} label={`Upcoming events · ${upcomingEvents.length}`} onClick={() => setEventTab('upcoming')} /></div>
          <div className="event-table-wrap"><table><thead><tr><th>Event</th><th>When</th><th>Attendance</th><th>Capacity</th></tr></thead><tbody>
            {loading ? <tr><td className="empty" colSpan={4}>Loading connected events…</td></tr> : filteredEvents.map((event) => { const percent = capacityPercent(event); return <tr key={event.id}><td><strong>{event.company}</strong><span>{event.title}</span></td><td>{formatDate(event.startTime)}<span>{event.locationName}</span></td><td><strong>{event.headcount}</strong><span>checked in</span></td><td>{event.maxCapacity ? <><div className="capacity-line"><span style={{ width: `${percent}%` }} /></div><span>{percent}% · {event.maxCapacity - event.headcount} spots left</span></> : <span>No limit</span>}</td></tr>; })}
            {!loading && filteredEvents.length === 0 ? <tr><td className="empty" colSpan={4}>No matching events.</td></tr> : null}
          </tbody></table></div>
          <p className="updated">Last checked {lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p>
        </div>

        <aside className="side-column">
          <MetricPanel eyebrow="2 · CAPACITY" title="Near-full events"><div className="watch-list">{capacityEvents.filter((event) => (capacityPercent(event) ?? 0) >= 80).map((event) => <div className="watch-item" key={event.id}><div><strong>{event.company}</strong><span>{event.headcount} / {event.maxCapacity}</span></div><b>{capacityPercent(event)}%</b></div>)}{!capacityEvents.some((event) => (capacityPercent(event) ?? 0) >= 80) ? <p className="panel-copy">No events are near capacity.</p> : null}</div></MetricPanel>
          <MetricPanel eyebrow="3 · A/B TEST" title="Attendance check-in rate"><div className="split-bars">{variantTracked ? <><Bar label="Version A · button" value={versionA} total={attendance.length} color="green" /><Bar label="Version B · prompt" value={versionB} total={attendance.length} color="blue" /></> : <p className="panel-copy">Attendance is recorded, but the current mobile interaction does not store the A/B variant yet.</p>}</div></MetricPanel>
        </aside>
      </section>

      <section className="lower-grid">
        <MetricPanel eyebrow="4 · USABILITY" title="Most-used filters"><VerticalBarChart entries={filterCounts} empty="No filter interactions recorded." /></MetricPanel>
        <MetricPanel eyebrow="5 · FEATURE USE" title="Feature engagement"><VerticalBarChart entries={featureCounts} empty="No feature interactions recorded." /></MetricPanel>
        <MetricPanel eyebrow="6 · RELIABILITY" title="Connected sources"><div className="source-list">{data.sources.length ? data.sources.map((source) => <div className="source-row" key={source.name}><span className={`source-dot ${source.status}`} /><div><strong>{source.name}</strong><small>{source.detail}</small></div><b className={source.status}>{source.status === 'ok' ? 'OK' : 'ERROR'}</b></div>) : <p className="panel-copy">Waiting for the first refresh.</p>}</div><p className="panel-copy reliability-note">API error count is based on the latest dashboard refresh.</p></MetricPanel>
      </section>
    </main>
  );
}

function Metric({ label, value, detail, tone = 'default' }: { label: string; value: string; detail: string; tone?: 'default' | 'danger' }) {
  return <article className={`metric-card ${tone}`}><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

function MetricPanel({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return <div className="panel"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{children}</div>;
}

function Bar({ label, value, total, color }: { label: string; value: number; total: number; color: 'green' | 'blue' }) {
  return <div className="bar-row"><div><span>{label}</span><b>{value}</b></div><div className="bar-track"><i className={color} style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></div></div>;
}

function TabButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return <button aria-selected={active} className={`event-tab ${active ? 'active' : ''}`} onClick={onClick} role="tab" type="button">{label}</button>;
}

export default App;
