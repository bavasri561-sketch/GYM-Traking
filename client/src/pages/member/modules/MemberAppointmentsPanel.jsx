import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, ChevronRight, Clock, RefreshCw, User, XCircle } from 'lucide-react';
import { appointmentSummary, formatAppointmentDate, formatAppointmentTime, gymDateTime, isUpcoming, selectAppointments } from '../../../data/memberAppointmentsUtils.js';

const labels = { all: 'All', upcoming: 'Upcoming', scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled' };

function AppointmentCard({ appointment, nowKey }) {
  const status = appointment.status || 'unknown';
  const pastScheduled = status === 'scheduled' && !isUpcoming(appointment, nowKey);
  return (
    <article className="member-appointment-card">
      <span className="member-appointment-calendar"><CalendarDays size={22}/></span>
      <div className="member-appointment-details">
        <h4>{appointment.purpose || 'Personal Training Session'}</h4>
        <div className="member-appointment-meta">
          <span><User size={15}/>{appointment.trainer_name || 'Trainer'}</span>
          <span><CalendarDays size={15}/>{formatAppointmentDate(appointment.appointment_date)}</span>
          <span><Clock size={15}/>{formatAppointmentTime(appointment.appointment_time)} · {appointment.duration_minutes} min</span>
        </div>
      </div>
      <span className={`member-appointment-status ${status}`}>{pastScheduled ? 'Scheduled (past)' : labels[status] || status}</span>
    </article>
  );
}

export function MemberAppointmentsView({ rows, loading, refreshing, error, mode = 'overview', filter = 'all', onFilter, onRefresh, onViewAll, nowKey = gymDateTime() }) {
  const full = mode === 'full';
  const summary = appointmentSummary(rows, nowKey);
  const selected = selectAppointments(rows, full ? filter : 'all', nowKey);
  const visible = full ? selected : selected.slice(0, 3);
  return (
    <section className={`glass-card member-appointments-panel ${full ? 'member-appointments-full' : ''}`} aria-label="My appointments">
      <header className="member-appointments-header">
        <div>
          <h3>{full ? 'My Appointments' : 'Trainer Appointments'}</h3>
          <p>Sessions scheduled by your trainer · Sri Lanka time</p>
        </div>
        <div className="row-actions">
          <button type="button" className="btn-glow btn-outline-glass compact-action" onClick={onRefresh} disabled={loading || refreshing}>
            <RefreshCw size={16}/>{refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          {!full && <button type="button" className="btn-glow btn-outline-glass compact-action" onClick={onViewAll}>View all <ChevronRight size={16}/></button>}
        </div>
      </header>
      {(!loading || rows.length > 0) && (
        <div className="member-appointments-summary">
          <div><CalendarDays size={19}/><span>Upcoming</span><strong>{summary.upcoming}</strong></div>
          <div><CheckCircle2 size={19}/><span>Completed</span><strong>{summary.completed}</strong></div>
          <div><XCircle size={19}/><span>Cancelled</span><strong>{summary.cancelled}</strong></div>
        </div>
      )}
      {full && (
        <div className="appointment-filter-tabs member-appointment-filters" aria-label="Filter appointments">
          {Object.entries(labels).map(([value, label]) => (
            <button key={value} type="button" className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => onFilter(value)}>{label}</button>
          ))}
        </div>
      )}
      {error && (
        <div className="member-appointment-error" role="alert">
          <AlertCircle size={18}/><span>{error}{rows.length ? ' Showing last loaded appointments.' : ''}</span>
          <button type="button" className="btn-glow btn-outline-glass compact-action" onClick={onRefresh} disabled={refreshing}>Retry</button>
        </div>
      )}
      {loading ? <div className="member-appointment-empty" role="status"><RefreshCw size={22}/><p>Loading appointments...</p></div>
        : visible.length ? (
          <div className="member-appointment-list">
            {visible.map(appointment => <AppointmentCard key={appointment.id} appointment={appointment} nowKey={nowKey}/>)}
          </div>
        ) : !error && (
          <div className="member-appointment-empty">
            <CalendarDays size={30}/>
            <strong>{rows.length ? 'No appointments match this filter' : 'No appointments scheduled yet'}</strong>
            <p>{rows.length ? 'Choose another status to view your sessions.' : 'New appointments from your trainer will appear here automatically.'}</p>
          </div>
        )}
      {full && !loading && <small className="member-appointment-count">Showing {visible.length} of {rows.length} appointments</small>}
    </section>
  );
}

export default function MemberAppointmentsPanel({ apiRequest, mode = 'overview', onViewAll }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [nowKey, setNowKey] = useState(() => gymDateTime());
  const refreshRef = useRef(null);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    const load = async (manual = false) => {
      if (!active || inFlight) return;
      inFlight = true;
      if (manual) setRefreshing(true);
      try {
        const data = await apiRequest('/member/appointments');
        if (!Array.isArray(data?.appointments)) throw new Error('Invalid appointment response.');
        if (active) {
          setRows(data.appointments);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load appointments.');
      } finally {
        inFlight = false;
        if (active) {
          setLoading(false);
          setRefreshing(false);
          setNowKey(gymDateTime());
        }
      }
    };
    setRows([]);
    setLoading(true);
    setError('');
    refreshRef.current = () => load(true);
    const refreshVisible = () => { if (!document.hidden) load(); };
    load();
    const interval = window.setInterval(refreshVisible, 15000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
      refreshRef.current = null;
    };
  }, [apiRequest]);

  const refresh = useCallback(() => refreshRef.current?.(), []);
  return <MemberAppointmentsView rows={rows} loading={loading} refreshing={refreshing} error={error}
    mode={mode} filter={filter} onFilter={setFilter} onRefresh={refresh} onViewAll={onViewAll} nowKey={nowKey}/>;
}
