export const formatNumber = value => Number.isFinite(Number(value)) && value !== null && value !== undefined ? Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—';
export const formatPercent = value => value === null || value === undefined ? '—' : formatNumber(value) + '%';

export function formatDate(date) {
  if (!date) return '—';
  const value = new Date(String(date).slice(0, 10) + 'T12:00:00Z');
  return Number.isNaN(value.valueOf()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(value);
}

export function formatMonth(month) {
  const date = new Date(month + '-01T12:00:00Z');
  return Number.isNaN(date.valueOf()) ? month : new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date);
}

export function filterAndSortMembers(members, search, sort) {
  const query = String(search || '').trim().toLowerCase();
  const filtered = members.filter(row => !query || String(row.member_name || '').toLowerCase().includes(query));
  return [...filtered].sort((a, b) => {
    let order = 0;
    if (sort === 'name') order = a.member_name.localeCompare(b.member_name);
    else if (sort === 'completion') order = (b.avg_completion ?? -1) - (a.avg_completion ?? -1);
    else if (sort === 'plans') order = b.plans_created - a.plans_created;
    else order = b.completed_sessions - a.completed_sessions;
    return order || a.member_name.localeCompare(b.member_name) || Number(a.member_id) - Number(b.member_id);
  });
}

function csvCell(value) {
  let text = String(value ?? '');
  // Protect spreadsheets from interpreting user-entered names as formulas.
  if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function buildMemberPerformanceCsv(members, range) {
  const rows = [
    ['Report period', range.start || 'All time', range.end],
    ['Member', 'Plans (all time)', 'Completed sessions', 'Active sessions', 'Average completion (%)', 'Training volume (lbs)', 'Completed appointments', 'Total appointments', 'Last completed session']
  ];
  members.forEach(row => rows.push([
    row.member_name, row.plans_created, row.completed_sessions, row.active_sessions,
    row.avg_completion, row.total_volume, row.completed_appointments, row.total_appointments, row.last_session_date
  ]));
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
