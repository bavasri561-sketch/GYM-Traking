// Appointments are wall-clock times in the gym's Sri Lanka timezone.
export function gymDateTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

export function newAppointmentForm() {
  return {
    member_id: '', appointment_date: gymDateTime().slice(0, 10), appointment_time: '09:00',
    duration_minutes: 60, purpose: 'Personal Training Session', notes: ''
  };
}

const appointmentKey = row => `${row.appointment_date || ''}T${String(row.appointment_time || '').slice(0, 5)}`;
export const isUpcoming = (row, nowKey) => row.status === 'scheduled' && appointmentKey(row) >= nowKey;

export function appointmentSummary(rows, nowKey = gymDateTime()) {
  return {
    upcoming: rows.filter(row => isUpcoming(row, nowKey)).length,
    scheduled: rows.filter(row => row.status === 'scheduled').length,
    completed: rows.filter(row => row.status === 'completed').length,
    cancelled: rows.filter(row => row.status === 'cancelled').length
  };
}

export function selectAppointments(rows, filter = 'all', nowKey = gymDateTime()) {
  return rows.filter(row => filter === 'all' || (filter === 'upcoming' ? isUpcoming(row, nowKey) : row.status === filter))
    .sort((a, b) => {
      const aUpcoming = isUpcoming(a, nowKey);
      const bUpcoming = isUpcoming(b, nowKey);
      if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
      const order = appointmentKey(a).localeCompare(appointmentKey(b));
      return (aUpcoming ? order : -order) || Number(b.id) - Number(a.id);
    });
}

export function formatAppointmentDate(value) {
  const day = String(value || '').slice(0, 10);
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime())) return day || 'Date not set';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(date);
}

export function formatAppointmentTime(value) {
  const time = String(value || '').slice(0, 5);
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return time || 'Time not set';
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}
