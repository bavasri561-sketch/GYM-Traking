// Pure aggregation shared by the authenticated trainer analytics endpoint and tests.
// A session belongs to the trainer who created its referenced workout plan.
export const PERFORMANCE_PERIODS = ['30', '90', '180', 'all'];
const DAY_MS = 86400000;
const numeric = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const positive = value => Math.max(0, numeric(value));
const rounded = value => Math.round(positive(value) * 100) / 100;
const completion = value => Math.min(100, positive(value));
const average = values => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

export function dateKey(value) {
  // SQLite stores timestamps as UTC ISO or YYYY-MM-DD HH:mm:ss; appointment
  // dates are already calendar dates. Keep the recorded date consistently.
  if (value instanceof Date) return Number.isNaN(value.valueOf()) ? null : value.toISOString().slice(0, 10);
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|[ T])/.test(value)) return null;
  const candidate = value.slice(0, 10);
  const parsed = new Date(candidate + 'T00:00:00Z');
  return Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== candidate ? null : candidate;
}

export function performanceRange(period = 'all', now = new Date()) {
  if (!PERFORMANCE_PERIODS.includes(period)) throw new RangeError('Choose a period of 30, 90, 180 or all.');
  const end = dateKey(now);
  if (!end) throw new RangeError('Invalid reporting date.');
  const midnight = Date.parse(end + 'T00:00:00Z');
  const start = period === 'all' ? null : dateKey(new Date(midnight - (Number(period) - 1) * DAY_MS));
  return { period, start, end };
}

const inRange = (date, range) => date && date <= range.end && (!range.start || date >= range.start);
const memberKey = id => String(id);
const memberName = row => row.member_name || 'Member #' + row.member_id;

function sessionDate(row) {
  return row.status === 'completed' ? dateKey(row.completed_at) || dateKey(row.started_at) : dateKey(row.started_at);
}
function timestamp(value) {
  if (!value) return 0;
  if (value instanceof Date) return Number.isFinite(value.valueOf()) ? value.valueOf() : 0;
  const normalized = String(value).replace(' ', 'T');
  const time = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized) ? normalized : normalized + 'Z');
  return Number.isFinite(time) ? time : 0;
}
function sortedSessions(sessions) {
  return [...sessions].sort((a, b) =>
    timestamp(b.completed_at || b.started_at) - timestamp(a.completed_at || a.started_at) || numeric(b.id) - numeric(a.id));
}

function monthSeries(range, sessions, appointments) {
  // Up to the last 12 calendar months, including zero-activity months.
  const [year, month] = range.end.split('-').map(Number);
  const startLimit = dateKey(new Date(Date.UTC(year, month - 12, 1))).slice(0, 7);
  const first = range.start ? (range.start.slice(0, 7) > startLimit ? range.start.slice(0, 7) : startLimit) : startLimit;
  const series = new Map();
  const cursor = new Date(first + '-01T00:00:00Z');
  while (cursor.toISOString().slice(0, 7) <= range.end.slice(0, 7)) {
    const key = cursor.toISOString().slice(0, 7);
    series.set(key, { month: key, sessions: 0, appointments: 0 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  sessions.forEach(row => {
    const entry = series.get(sessionDate(row)?.slice(0, 7));
    if (entry) entry.sessions += 1;
  });
  appointments.forEach(row => {
    const entry = series.get(dateKey(row.appointment_date)?.slice(0, 7));
    if (entry) entry.appointments += 1;
  });
  return [...series.values()];
}

export function aggregateTrainerPerformance({ plans = [], sessions = [], appointments = [], period = 'all', now = new Date() }) {
  const range = performanceRange(period, now);
  const memberRows = new Map();
  function ensureMember(row) {
    const id = memberKey(row.member_id);
    if (!memberRows.has(id)) memberRows.set(id, {
      member_id: row.member_id, member_name: memberName(row), plans_created: 0,
      completed_sessions: 0, active_sessions: 0, completionValues: [],
      total_volume: 0, last_session_date: null, completed_appointments: 0, total_appointments: 0
    });
    return memberRows.get(id);
  }
  plans.forEach(plan => { ensureMember(plan).plans_created += 1; });
  const assignedMembers = memberRows.size;
  // Enforce relationship in the aggregation as well as in the SQL join.
  const ownPlans = new Map(plans.map(plan => [memberKey(plan.id), memberKey(plan.member_id)]));
  const scopedSessions = sessions.filter(row => ownPlans.get(memberKey(row.plan_id)) === memberKey(row.member_id));
  const activeInRange = scopedSessions.filter(row => row.status === 'active' && inRange(sessionDate(row), range));
  const completed = sortedSessions(scopedSessions.filter(row => row.status === 'completed' && inRange(sessionDate(row), range)));
  const appointmentRange = appointments.filter(row => inRange(dateKey(row.appointment_date), range));
  const completedAppointments = appointmentRange.filter(row => row.status === 'completed');
  const scheduled = appointmentRange.filter(row => row.status === 'scheduled');
  const cancelled = appointmentRange.filter(row => row.status === 'cancelled');
  const upcoming = appointments.filter(row => {
    const date = dateKey(row.appointment_date);
    return row.status === 'scheduled' && date && date >= range.end;
  });
  const appointmentStatus = [
    { status: 'completed', count: completedAppointments.length },
    { status: 'scheduled', count: scheduled.length },
    { status: 'cancelled', count: cancelled.length },
    { status: 'other', count: appointmentRange.length - completedAppointments.length - scheduled.length - cancelled.length }
  ];
  activeInRange.forEach(row => { ensureMember(row).active_sessions += 1; });
  completed.forEach(row => {
    const member = ensureMember(row);
    member.completed_sessions += 1;
    member.completionValues.push(completion(row.completion_percent));
    member.total_volume += positive(row.total_volume);
    const date = sessionDate(row);
    if (!member.last_session_date || date > member.last_session_date) member.last_session_date = date;
  });
  // Include appointment-only clients in the member table without inflating the count of assigned members.
  appointmentRange.forEach(row => {
    const member = ensureMember(row);
    member.total_appointments += 1;
    if (row.status === 'completed') member.completed_appointments += 1;
  });
  const members = [...memberRows.values()].map(({ completionValues, ...row }) => ({
    ...row, total_volume: rounded(row.total_volume), avg_completion: average(completionValues)
  })).sort((a, b) => b.completed_sessions - a.completed_sessions || a.member_name.localeCompare(b.member_name) || numeric(a.member_id) - numeric(b.member_id));
  const summary = {
    assigned_members: assignedMembers,
    plans_created: plans.length,
    plans_created_in_period: plans.filter(row => inRange(dateKey(row.created_at), range)).length,
    completed_sessions: completed.length,
    active_sessions: activeInRange.length,
    active_members: new Set(completed.map(row => memberKey(row.member_id))).size,
    avg_completion: average(completed.map(row => completion(row.completion_percent))),
    total_volume: rounded(completed.reduce((sum, row) => sum + positive(row.total_volume), 0)),
    avg_duration_minutes: completed.length ? Math.round(completed.reduce((sum, row) => sum + positive(row.duration_seconds), 0) / completed.length / 60) : null,
    total_appointments: appointmentRange.length,
    completed_appointments: completedAppointments.length,
    upcoming_appointments: upcoming.length,
    appointment_completion: appointmentRange.length ? Math.round(completedAppointments.length / appointmentRange.length * 100) : null
  };
  return {
    success: true,
    range,
    summary,
    monthly: monthSeries(range, completed, completedAppointments),
    appointmentStatus,
    members,
    recentSessions: completed.slice(0, 12).map(row => ({
      id: row.id, member_id: row.member_id, member_name: memberName(row),
      plan_name: row.plan_name || 'Workout programme', date: sessionDate(row),
      completed_at: row.completed_at || null, completion_percent: completion(row.completion_percent),
      total_volume: rounded(row.total_volume), duration_seconds: positive(row.duration_seconds)
    }))
  };
}
