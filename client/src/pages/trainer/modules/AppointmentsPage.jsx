import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Plus, RefreshCw, Users, XCircle } from 'lucide-react';

import { newAppointmentForm } from '../../../data/memberAppointmentsUtils.js';

export default function AppointmentsPage({ apiRequest, triggerToast }) {
  const [members, setMembers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState(newAppointmentForm);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/trainer-pro/appointments');
      setMembers(Array.isArray(data?.members) ? data.members : []);
      setAppointments(Array.isArray(data?.appointments) ? data.appointments : []);
    } catch (err) {
      const message = err?.message || 'Unable to load appointments.';
      setError(message);
      triggerToast?.(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiRequest, triggerToast]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const visibleAppointments = useMemo(() => {
    if (filter === 'all') return appointments;
    return appointments.filter(item => item.status === filter);
  }, [appointments, filter]);

  const scheduledCount = appointments.filter(x => x.status === 'scheduled').length;
  const completedCount = appointments.filter(x => x.status === 'completed').length;
  const cancelledCount = appointments.filter(x => x.status === 'cancelled').length;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.member_id) return triggerToast?.('Please select a member.', 'error');
    if (!form.appointment_date || !form.appointment_time) return triggerToast?.('Date and time are required.', 'error');

    setSaving(true);
    try {
      await apiRequest('/trainer-pro/appointments', 'POST', form);
      triggerToast?.('Appointment scheduled. The member can now view it on their dashboard.');
      setForm(newAppointmentForm());
      await loadAppointments();
    } catch (err) {
      triggerToast?.(err?.message || 'Unable to schedule appointment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (appointment, status) => {
    try {
      await apiRequest(`/trainer-pro/appointments/${appointment.id}`, 'PUT', { status });
      triggerToast?.(`Appointment marked as ${status}.`);
      await loadAppointments();
    } catch (err) {
      triggerToast?.(err?.message || 'Unable to update appointment.', 'error');
    }
  };

  return (
    <div className="pro-page trainer-module-page">
      <div className="pro-header trainer-module-hero">
        <div>
          <span className="pro-kicker">COACHING CALENDAR</span>
          <h2>Appointments</h2>
          <p>Schedule personal training sessions, track session status and keep your coaching day organised.</p>
        </div>
        <div className="trainer-module-icon"><CalendarDays size={26} /></div>
      </div>

      <div className="pro-kpi-grid trainer-module-kpis">
        <div><CalendarDays /><span>Scheduled</span><strong>{scheduledCount}</strong></div>
        <div><CheckCircle2 /><span>Completed</span><strong>{completedCount}</strong></div>
        <div><XCircle /><span>Cancelled</span><strong>{cancelledCount}</strong></div>
        <div><Users /><span>Available Members</span><strong>{members.length}</strong></div>
      </div>

      <div className="pro-grid-2 trainer-module-grid">
        <form className="glass-card trainer-module-card" onSubmit={handleSubmit}>
          <div className="trainer-module-card-head">
            <div>
              <span className="mini-label">NEW SESSION</span>
              <h3>Schedule Appointment</h3>
              <p>Schedule a coaching session. Date, time, duration, purpose and status appear on the member's dashboard.</p>
            </div>
            <Clock size={22} />
          </div>

          <label className="pro-field">Member
            <select className="glass-input" value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })}>
              <option value="">Select member</option>
              {members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>

          <div className="pro-form-grid">
            <label>Date<input type="date" required className="glass-input" value={form.appointment_date} onChange={e => setForm({ ...form, appointment_date: e.target.value })} /></label>
            <label>Time<input type="time" required className="glass-input" value={form.appointment_time} onChange={e => setForm({ ...form, appointment_time: e.target.value })} /></label>
            <label>Duration (minutes)<input type="number" min="15" max="480" step="1" required className="glass-input" value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: e.target.value })} /></label>
          </div>

          <label className="pro-field">Purpose
            <input className="glass-input" maxLength={150} value={form.purpose} onChange={e => setForm({ ...form, purpose: e.target.value })} />
          </label>
          <label className="pro-field">Private Trainer Notes
            <textarea className="glass-input" rows="4" maxLength={3000} placeholder="Session focus, preparation notes, member requests..." value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </label>

          <button className="btn-glow btn-primary-neon" disabled={saving}><Plus size={16} /> {saving ? 'Scheduling...' : 'Schedule Appointment'}</button>
        </form>

        <div className="trainer-module-list-panel">
          <div className="pro-toolbar appointment-toolbar">
            <div className="appointment-filter-tabs">
              {['all', 'scheduled', 'completed', 'cancelled'].map(status => (
                <button key={status} type="button" className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>{status}</button>
              ))}
            </div>
            <button className="btn-glow btn-outline-glass compact-action" type="button" onClick={loadAppointments}><RefreshCw size={16} /> Refresh</button>
          </div>

          {loading ? (
            <div className="trainer-module-state glass-card"><RefreshCw className="spin" size={24} /><h3>Loading appointments</h3></div>
          ) : error ? (
            <div className="trainer-module-state glass-card error-state"><CalendarDays size={28} /><h3>Calendar could not load</h3><p>{error}</p><button className="btn-glow btn-primary-neon" onClick={loadAppointments}>Try Again</button></div>
          ) : visibleAppointments.length === 0 ? (
            <div className="trainer-module-state glass-card"><CalendarDays size={30} /><h3>No {filter === 'all' ? '' : filter} appointments</h3><p>Schedule a session using the form on the left.</p></div>
          ) : (
            <div className="appointment-list professional-appointment-list">
              {visibleAppointments.map(appointment => (
                <div className="glass-card appointment-card" key={appointment.id}>
                  <div className="appointment-time">
                    <CalendarDays size={18} />
                    <strong>{appointment.appointment_date}</strong>
                    <span><Clock size={14} />{appointment.appointment_time} • {appointment.duration_minutes} min</span>
                  </div>
                  <div>
                    <h3>{appointment.member_name || 'Member'}</h3>
                    <p>{appointment.purpose || 'Personal Training Session'}</p>
                    {appointment.notes && <small className="appointment-note">{appointment.notes}</small>}
                    <span className={`status-pill ${appointment.status === 'completed' ? 'active' : appointment.status === 'cancelled' ? 'expired' : 'pending'}`}>{appointment.status || 'scheduled'}</span>
                  </div>
                  <div className="row-actions">
                    {appointment.status === 'scheduled' && (
                      <>
                        <button type="button" onClick={() => updateStatus(appointment, 'completed')} className="btn-glow btn-primary-neon"><CheckCircle2 size={15} /> Complete</button>
                        <button type="button" onClick={() => updateStatus(appointment, 'cancelled')} className="btn-glow btn-outline-glass">Cancel</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
