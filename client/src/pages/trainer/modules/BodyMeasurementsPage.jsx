import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Plus, RefreshCw, Ruler, Scale, TrendingDown, UserRound } from 'lucide-react';

const TODAY = new Date().toISOString().slice(0, 10);
const EMPTY_FORM = { measured_at: TODAY, weight: '', body_fat: '', chest: '', waist: '', arms: '', thighs: '', notes: '' };

export default function BodyMeasurementsPage({ apiRequest, triggerToast }) {
  const [members, setMembers] = useState([]);
  const [measurements, setMeasurements] = useState([]);
  const [selectedMember, setSelectedMember] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/trainer-pro/body-measurements');
      setMembers(Array.isArray(data?.members) ? data.members : []);
      setMeasurements(Array.isArray(data?.measurements) ? data.measurements : []);
    } catch (err) {
      const message = err?.message || 'Unable to load body measurement data.';
      setError(message);
      triggerToast?.(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiRequest, triggerToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const memberHistory = useMemo(() => {
    if (!selectedMember) return measurements;
    return measurements.filter(item => String(item.member_id) === String(selectedMember));
  }, [measurements, selectedMember]);

  const selectedMemberInfo = members.find(m => String(m.id) === String(selectedMember));
  const latest = memberHistory[0] || null;
  const previous = memberHistory[1] || null;
  const weightDelta = latest?.weight && previous?.weight ? Number(latest.weight) - Number(previous.weight) : null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedMember) return triggerToast?.('Please select a member first.', 'error');
    if (!form.measured_at) return triggerToast?.('Measurement date is required.', 'error');

    setSaving(true);
    try {
      await apiRequest('/trainer-pro/body-measurements', 'POST', { ...form, member_id: selectedMember });
      triggerToast?.('Body measurements recorded successfully.');
      setForm({ ...EMPTY_FORM, measured_at: TODAY });
      await loadData();
    } catch (err) {
      triggerToast?.(err?.message || 'Unable to save measurements.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pro-page trainer-module-page">
      <div className="pro-header trainer-module-hero">
        <div>
          <span className="pro-kicker">PHYSIQUE PROGRESSION</span>
          <h2>Body Measurement Tracking</h2>
          <p>Track measurable physique changes over time using weight, body-fat and circumference records.</p>
        </div>
        <div className="trainer-module-icon"><Ruler size={26} /></div>
      </div>

      <div className="pro-kpi-grid trainer-module-kpis">
        <div><UserRound /><span>Assigned Members</span><strong>{members.length}</strong></div>
        <div><Ruler /><span>Total Assessments</span><strong>{measurements.length}</strong></div>
        <div><Scale /><span>Latest Weight</span><strong>{latest?.weight ? `${latest.weight} lbs` : '—'}</strong></div>
        <div><TrendingDown /><span>Weight Change</span><strong>{weightDelta === null ? '—' : `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} lbs`}</strong></div>
      </div>

      <div className="pro-grid-2 trainer-module-grid">
        <form className="glass-card trainer-module-card" onSubmit={handleSubmit}>
          <div className="trainer-module-card-head">
            <div>
              <span className="mini-label">NEW ASSESSMENT</span>
              <h3>Record Measurements</h3>
              <p>Capture consistent measurements to make progress reviews more objective.</p>
            </div>
            <Activity size={22} />
          </div>

          <label className="pro-field">Member
            <select className="glass-input" value={selectedMember} onChange={e => setSelectedMember(e.target.value)}>
              <option value="">Select member</option>
              {members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>

          <div className="pro-form-grid">
            <label>Date<input type="date" className="glass-input" value={form.measured_at} onChange={e => setForm({ ...form, measured_at: e.target.value })} /></label>
            <label>Weight (lbs)<input type="number" step="0.1" className="glass-input" placeholder="e.g. 172.5" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} /></label>
            <label>Body Fat (%)<input type="number" step="0.1" className="glass-input" placeholder="e.g. 18.5" value={form.body_fat} onChange={e => setForm({ ...form, body_fat: e.target.value })} /></label>
            <label>Chest<input type="number" step="0.1" className="glass-input" placeholder="inches" value={form.chest} onChange={e => setForm({ ...form, chest: e.target.value })} /></label>
            <label>Waist<input type="number" step="0.1" className="glass-input" placeholder="inches" value={form.waist} onChange={e => setForm({ ...form, waist: e.target.value })} /></label>
            <label>Arms<input type="number" step="0.1" className="glass-input" placeholder="inches" value={form.arms} onChange={e => setForm({ ...form, arms: e.target.value })} /></label>
            <label>Thighs<input type="number" step="0.1" className="glass-input" placeholder="inches" value={form.thighs} onChange={e => setForm({ ...form, thighs: e.target.value })} /></label>
          </div>

          <label className="pro-field">Trainer Notes
            <textarea className="glass-input" rows="4" placeholder="Assessment notes, changes observed, next review focus..." value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </label>

          <button className="btn-glow btn-primary-neon" disabled={saving}><Plus size={16} /> {saving ? 'Saving...' : 'Record Assessment'}</button>
        </form>

        <div className="glass-card trainer-module-card">
          <div className="trainer-module-card-head">
            <div>
              <span className="mini-label">PROGRESS HISTORY</span>
              <h3>{selectedMemberInfo ? `${selectedMemberInfo.name}'s Measurements` : 'Measurement History'}</h3>
              <p>Select a member to focus the history, or review all recorded assessments.</p>
            </div>
            <button type="button" className="icon-soft" onClick={loadData}><RefreshCw size={18} /></button>
          </div>

          {loading ? (
            <div className="trainer-module-state"><RefreshCw className="spin" size={24} /><h3>Loading assessments</h3></div>
          ) : error ? (
            <div className="trainer-module-state error-state"><Ruler size={28} /><h3>Measurements could not load</h3><p>{error}</p><button className="btn-glow btn-primary-neon" onClick={loadData}>Try Again</button></div>
          ) : memberHistory.length === 0 ? (
            <div className="trainer-module-state"><Ruler size={30} /><h3>No measurements yet</h3><p>Select a member and record the first assessment.</p></div>
          ) : (
            <div className="measure-history professional-history">
              {memberHistory.map((item) => (
                <div key={item.id}>
                  <div className="measurement-history-head">
                    <TrendingDown size={17} />
                    <strong>{item.member_name || selectedMemberInfo?.name || 'Member'}</strong>
                    <span>{item.measured_at}</span>
                  </div>
                  <div className="measurement-grid">
                    <span>Weight <b>{item.weight || '—'}</b></span>
                    <span>Body Fat <b>{item.body_fat ? `${item.body_fat}%` : '—'}</b></span>
                    <span>Chest <b>{item.chest || '—'}</b></span>
                    <span>Waist <b>{item.waist || '—'}</b></span>
                    <span>Arms <b>{item.arms || '—'}</b></span>
                    <span>Thighs <b>{item.thighs || '—'}</b></span>
                  </div>
                  {item.notes && <p className="measurement-note">{item.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
