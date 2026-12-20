import React, { useEffect, useMemo, useState } from 'react';
import { Activity, BarChart3, Clock, RefreshCw, Search, Users } from 'lucide-react';

export default function AttendanceAnalyticsPage({ apiRequest, triggerToast }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { setData(await apiRequest('/admin-pro/attendance-analytics')); }
    catch (e) { setError(e.message || 'Unable to load attendance analytics.'); triggerToast(e.message || 'Unable to load attendance analytics.', 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const topMembers = useMemo(() => (data?.topMembers || []).filter(x => x.name.toLowerCase().includes(query.toLowerCase())), [data, query]);
  const maxDaily = Math.max(1, ...(data?.daily || []).map(x => Number(x.count || 0)));

  if (loading) return <ModuleState icon={<RefreshCw size={26}/>} title="Loading attendance intelligence" text="Preparing traffic and member engagement analytics..." />;
  if (error) return <ModuleState icon={<BarChart3 size={28}/>} title="Attendance analytics unavailable" text={error} action={load} />;

  return <div className="pro-page admin-module-page">
    <ModuleHeader kicker="FACILITY INTELLIGENCE" title="Attendance Analytics" text="Monitor daily check-ins, peak usage periods and the most active gym members." icon={<BarChart3/>} action={load}/>

    <div className="pro-kpi-grid">
      <Kpi icon={<Users/>} label="Today Check-ins" value={data?.summary?.today_checkins ?? 0} />
      <Kpi icon={<Clock/>} label="Peak Hour" value={data?.summary?.peak_hour || '—'} />
      <Kpi icon={<Activity/>} label="Total Scans" value={data?.summary?.total_scans ?? 0} />
      <Kpi icon={<BarChart3/>} label="Active Days" value={data?.summary?.active_days ?? 0} />
    </div>

    <div className="pro-grid-2">
      <section className="glass-card admin-module-card">
        <div className="module-section-head"><div><h3>14-Day Check-in Trend</h3><p>Daily entry activity across recent operating days.</p></div></div>
        {(data?.daily || []).length ? <div className="admin-bar-chart">
          {data.daily.map(x => <div className="admin-bar-col" key={x.date} title={`${x.date}: ${x.count} check-ins`}>
            <b>{x.count}</b><span style={{height:`${Math.max(10, (x.count / maxDaily) * 170)}px`}}/><small>{x.date.slice(5)}</small>
          </div>)}
        </div> : <Empty text="No attendance activity has been recorded yet." />}
      </section>

      <section className="glass-card admin-module-card">
        <div className="module-section-head"><div><h3>Most Active Members</h3><p>Members ranked by recorded check-ins.</p></div></div>
        <div className="pro-search module-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search member..."/></div>
        <div className="module-list">
          {topMembers.length ? topMembers.map((x,i)=><div className="module-list-row" key={x.name}><span className="rank-badge">#{i+1}</span><div><strong>{x.name}</strong><small>Attendance engagement</small></div><b>{x.visits} visits</b></div>) : <Empty text="No members match this search." />}
        </div>
      </section>
    </div>
  </div>;
}

function ModuleHeader({kicker,title,text,icon,action}){return <div className="pro-header"><div><span className="pro-kicker">{kicker}</span><h2>{title}</h2><p>{text}</p></div><div className="module-head-actions"><div className="pro-icon">{icon}</div><button className="btn-glow btn-outline-glass" onClick={action}><RefreshCw size={16}/> Refresh</button></div></div>}
function Kpi({icon,label,value}){return <div>{icon}<span>{label}</span><strong>{value}</strong></div>}
function Empty({text}){return <div className="module-empty">{text}</div>}
function ModuleState({icon,title,text,action}){return <div className="glass-card module-state">{icon}<h3>{title}</h3><p>{text}</p>{action&&<button className="btn-glow btn-primary-neon" onClick={action}>Retry</button>}</div>}
