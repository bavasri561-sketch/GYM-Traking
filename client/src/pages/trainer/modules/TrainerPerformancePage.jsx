import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, BarChart3, CalendarCheck, CalendarDays, CheckCircle2, Clock,
  Download, Dumbbell, RefreshCw, Search, Target, Users, AlertCircle
} from 'lucide-react';
import { buildMemberPerformanceCsv, filterAndSortMembers, formatDate, formatMonth, formatNumber, formatPercent } from '../../../data/trainerPerformanceUtils.js';

const PERIODS = [
  { value: 'all', label: 'All time' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '180', label: 'Last 180 days' }
];

function PerformanceMetric({ Icon, label, value, detail }) {
  return (
    <div className="performance-metric">
      <div className="performance-metric-icon"><Icon size={21} /></div>
      <div className="performance-metric-content">
        <span>{label}</span><strong>{value}</strong><small>{detail}</small>
      </div>
    </div>
  );
}

function CompletionMeter({ value }) {
  const numeric = Number(value);
  const percent = value != null && Number.isFinite(numeric) ? Math.max(0, Math.min(100, numeric)) : null;
  return (
    <div className="performance-completion">
      <div className="performance-meter" role="progressbar" aria-label="Completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}>
        <span style={{ width: `${percent ?? 0}%` }} />
      </div>
      <strong>{formatPercent(value)}</strong>
    </div>
  );
}

function MonthlyActivity({ monthly }) {
  const maximum = Math.max(1, ...monthly.flatMap(row => [row.sessions, row.appointments]));
  return (
    <section className="glass-card performance-panel">
      <div className="performance-panel-heading">
        <div><h3>Monthly activity</h3><p>Completed sessions and appointments · up to 12 months</p></div>
        <BarChart3 size={22} />
      </div>
      <div className="performance-chart-legend">
        <span><i className="performance-swatch sessions" /> Smart workout sessions</span>
        <span><i className="performance-swatch appointments" /> Appointments</span>
      </div>
      <div className="performance-chart-scroll">
        <div className="performance-chart" style={{ gridTemplateColumns: `repeat(${Math.max(1, monthly.length)}, minmax(70px, 1fr))` }} role="img"
          aria-label={monthly.map(row => `${formatMonth(row.month)}: ${row.sessions} sessions, ${row.appointments} appointments`).join('; ')}>
          {monthly.map(row => (
            <div key={row.month} className="performance-chart-month">
              <div className="performance-bars">
                {[
                  { type: 'sessions', value: row.sessions, label: 'sessions' },
                  { type: 'appointments', value: row.appointments, label: 'appointments' }
                ].map(bar => (
                  <div className="performance-bar-track" key={bar.type} title={`${bar.value} ${bar.label}`}>
                    <div className={`performance-bar ${bar.type}`} style={{ height: `${bar.value / maximum * 100}%` }}>
                      <b>{bar.value}</b>
                    </div>
                  </div>
                ))}
              </div>
              <small>{formatMonth(row.month)}</small>
            </div>
          ))}
        </div>
      </div>
      {!monthly.some(row => row.sessions || row.appointments) && <p className="performance-empty-note">No completed activity in this reporting period.</p>}
    </section>
  );
}

function AppointmentBreakdown({ summary, statuses }) {
  return (
    <section className="glass-card performance-panel">
      <div className="performance-panel-heading">
        <div><h3>Appointment activity</h3><p>Appointment dates through the end of the selected period</p></div>
        <CalendarDays size={22} />
      </div>
      <div className="performance-appointment-total">
        <div><span>Appointments due</span><strong>{formatNumber(summary.total_appointments)}</strong></div>
        <div><span>Completion rate</span><strong>{formatPercent(summary.appointment_completion)}</strong></div>
      </div>
      <CompletionMeter value={summary.appointment_completion} />
      <div className="performance-status-list">
        {statuses.map(item => (
          <div className="performance-status-row" key={item.status}>
            <span><i className={`performance-status-dot ${item.status}`} />{item.status === 'scheduled' ? 'Scheduled / pending' : item.status.charAt(0).toUpperCase() + item.status.slice(1)}</span>
            <strong>{formatNumber(item.count)}</strong>
          </div>
        ))}
      </div>
      <div className="performance-upcoming">
        <CalendarCheck size={20} />
        <div><strong>{formatNumber(summary.upcoming_appointments)} upcoming</strong><span>Scheduled appointments from today onward</span></div>
      </div>
    </section>
  );
}

export function TrainerPerformanceDashboard({ data }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('sessions');
  const summary = data.summary;
  const visibleMembers = useMemo(() => filterAndSortMembers(data.members, search, sort), [data.members, search, sort]);

  const exportCsv = () => {
    const blob = new Blob([buildMemberPerformanceCsv(visibleMembers, data.range)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trainer-member-performance-${data.range.end}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <div className="performance-metric-grid">
        <PerformanceMetric Icon={Users} label="Assigned members" value={formatNumber(summary.assigned_members)} detail="Members with a programme · all time" />
        <PerformanceMetric Icon={Dumbbell} label="Workout plans" value={formatNumber(summary.plans_created)} detail={`${formatNumber(summary.plans_created_in_period)} created this period`} />
        <PerformanceMetric Icon={CheckCircle2} label="Completed sessions" value={formatNumber(summary.completed_sessions)} detail={`${formatNumber(summary.active_sessions)} in progress in this period`} />
        <PerformanceMetric Icon={Target} label="Average completion" value={formatPercent(summary.avg_completion)} detail="Average of completed smart sessions" />
        <PerformanceMetric Icon={Activity} label="Active members" value={formatNumber(summary.active_members)} detail="Members who completed a smart session" />
        <PerformanceMetric Icon={Dumbbell} label="Training volume (lbs)" value={formatNumber(summary.total_volume)} detail="Recorded sets × reps × weight" />
        <PerformanceMetric Icon={Clock} label="Avg. session duration" value={summary.avg_duration_minutes == null ? '—' : `${formatNumber(summary.avg_duration_minutes)} min`} detail="Completed smart sessions only" />
        <PerformanceMetric Icon={CalendarCheck} label="Appointment completion" value={formatPercent(summary.appointment_completion)} detail={`${formatNumber(summary.completed_appointments)} / ${formatNumber(summary.total_appointments)} due appointments`} />
      </div>

      <div className="performance-visual-grid">
        <MonthlyActivity monthly={data.monthly} />
        <AppointmentBreakdown summary={summary} statuses={data.appointmentStatus} />
      </div>

      <section className="glass-card performance-panel">
        <div className="performance-panel-heading performance-table-heading">
          <div><h3>Member performance</h3><p>Workload and completed activity for your assigned members and appointment clients</p></div>
          <button type="button" className="btn-glow btn-outline-glass compact-action" onClick={exportCsv} disabled={!visibleMembers.length}><Download size={16} /> Export member CSV</button>
        </div>
        <div className="performance-table-toolbar">
          <div className="pro-search"><Search size={17} /><input aria-label="Search member performance" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search member..." /></div>
          <label className="performance-filter-label">Sort by
            <select className="glass-input" value={sort} onChange={event => setSort(event.target.value)}>
              <option value="sessions">Completed sessions</option><option value="completion">Average completion</option>
              <option value="plans">Plans created</option><option value="name">Member name</option>
            </select>
          </label>
        </div>
        {visibleMembers.length ? (
          <div className="performance-table-wrap">
            <table className="performance-table">
              <thead><tr><th scope="col">Member</th><th scope="col">Plans (all time)</th><th scope="col">Completed sessions</th><th scope="col">Avg. completion</th><th scope="col">Volume (lbs)</th><th scope="col">Appointments</th><th scope="col">Last session</th></tr></thead>
              <tbody>{visibleMembers.map(row => (
                <tr key={row.member_id}>
                  <td><strong>{row.member_name}</strong>{row.active_sessions > 0 && <small>{row.active_sessions} session(s) in progress</small>}</td>
                  <td>{formatNumber(row.plans_created)}</td><td>{formatNumber(row.completed_sessions)}</td>
                  <td><CompletionMeter value={row.avg_completion} /></td><td>{formatNumber(row.total_volume)}</td>
                  <td>{formatNumber(row.completed_appointments)} / {formatNumber(row.total_appointments)}</td><td>{formatDate(row.last_session_date)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="performance-empty"><Users size={30} /><h4>{search ? 'No matching member' : 'No members to report'}</h4><p>{search ? 'Try another search.' : 'Assign a programme or schedule an appointment to begin tracking member performance.'}</p></div>}
      </section>

      <section className="glass-card performance-panel">
        <div className="performance-panel-heading"><div><h3>Recent completed workout sessions</h3><p>Latest 12 smart sessions recorded in the reporting period</p></div><Dumbbell size={22} /></div>
        {data.recentSessions.length ? (
          <div className="performance-table-wrap">
            <table className="performance-table">
              <thead><tr><th scope="col">Member</th><th scope="col">Programme</th><th scope="col">Completed date</th><th scope="col">Completion</th><th scope="col">Volume (lbs)</th><th scope="col">Duration</th></tr></thead>
              <tbody>{data.recentSessions.map(session => (
                <tr key={session.id}><td><strong>{session.member_name}</strong></td><td>{session.plan_name}</td><td>{formatDate(session.date)}</td>
                  <td><CompletionMeter value={session.completion_percent} /></td><td>{formatNumber(session.total_volume)}</td><td>{formatNumber(Math.round(session.duration_seconds / 60))} min</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="performance-empty"><Dumbbell size={30} /><h4>No completed sessions</h4><p>Completed smart workouts will appear automatically as members finish their assigned programmes.</p></div>}
      </section>
    </>
  );
}

export default function TrainerPerformancePage({ apiRequest }) {
  const [period, setPeriod] = useState('all');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.resolve().then(() => apiRequest(`/trainer-pro/performance?period=${encodeURIComponent(period)}`))
      .then(result => {
        if (cancelled) return;
        if (!result?.success || !result.summary || !result.range ||
          !Array.isArray(result.monthly) || !Array.isArray(result.appointmentStatus) ||
          !Array.isArray(result.members) || !Array.isArray(result.recentSessions)) {
          throw new Error('The analytics API returned incomplete data. Restart the updated backend and try again.');
        }
        setData(result);
      })
      .catch(reason => { if (!cancelled) { setData(null); setError(reason?.message || 'Unable to load trainer analytics.'); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [apiRequest, period, refreshVersion]);

  const refresh = () => { setLoading(true); setRefreshVersion(value => value + 1); };
  const changePeriod = event => { setLoading(true); setPeriod(event.target.value); };

  return (
    <div className="pro-page trainer-module-page performance-page">
      <div className="pro-header trainer-module-hero">
        <div><h2>Trainer Performance Analytics</h2><p>Review programme assignments, completed workout sessions and coaching appointments using your recorded activity.</p></div>
        <div className="trainer-module-icon"><BarChart3 size={26} /></div>
      </div>
      <div className="pro-toolbar performance-report-toolbar">
        <label className="performance-filter-label">Reporting period
          <select className="glass-input" value={period} onChange={changePeriod}>
            {PERIODS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <span>{!loading && data ? `${data.range.start ? formatDate(data.range.start) : 'All recorded history'} – ${formatDate(data.range.end)}` : ''}</span>
        <button className="btn-glow btn-outline-glass compact-action" type="button" onClick={refresh} disabled={loading}><RefreshCw size={16} /> {loading ? 'Loading...' : 'Refresh'}</button>
      </div>
      {loading ? (
        <div className="glass-card trainer-module-state" role="status"><RefreshCw size={30} /><h3>Loading performance analytics</h3><p>Reading your saved workout and appointment records.</p></div>
      ) : error ? (
        <div className="glass-card trainer-module-state error-state" role="alert"><AlertCircle size={30} /><h3>Analytics could not load</h3><p>{error}</p><button className="btn-glow btn-primary-neon" onClick={refresh}>Try again</button></div>
      ) : data ? <TrainerPerformanceDashboard data={data} /> : null}
    </div>
  );
}
