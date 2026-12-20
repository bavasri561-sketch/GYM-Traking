import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, BriefcaseBusiness, CheckCircle, Edit3, RefreshCw,
  Save, Search, ShieldCheck, Star, Users, X
} from 'lucide-react';
import {
  TRAINER_STATUSES, buildTrainerPayload, filterTrainers,
  normalizeTrainer, trainerDraft, trainerStats
} from '../../../data/trainerManagementUtils.js';

const formatNumber = value => Number(value).toLocaleString('en-US');
const statusLabel = status => TRAINER_STATUSES[status] || status || 'Unknown';

function Metric({ icon, label, value, detail }) {
  return (
    <div>
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
      <small className="trainer-management-metric-detail">{detail}</small>
    </div>
  );
}

function State({ title, text, action, busy = false }) {
  return (
    <div className="glass-card module-state" role={action ? 'alert' : 'status'}>
      {action ? <AlertCircle size={28}/> : <Users size={28}/>}
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button type="button" className="btn-glow btn-primary-neon" onClick={action} disabled={busy}>Retry</button>
      )}
    </div>
  );
}

function TrainerAvatar({ trainer }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [trainer.avatar_url]);
  const initials = String(trainer.name || 'Trainer').trim().split(/\s+/).slice(0, 2)
    .map(word => word[0]).join('').toUpperCase();
  return (
    <span className="trainer-management-avatar" aria-hidden="true">
      {trainer.avatar_url && !failed
        ? <img src={trainer.avatar_url} alt="" onError={() => setFailed(true)}/>
        : initials}
    </span>
  );
}

function CapacityMeter({ trainer }) {
  const percentage = Math.min(100, Math.round(trainer.assigned_members / trainer.max_clients * 100));
  const full = trainer.assigned_members >= trainer.max_clients;
  const remaining = Math.max(0, trainer.max_clients - trainer.assigned_members);
  return (
    <div className="trainer-management-capacity">
      <div><strong>Client capacity</strong><span>{trainer.assigned_members} / {trainer.max_clients}</span></div>
      <progress className={full ? 'capacity-full' : ''} value={percentage} max={100} aria-label={`Client capacity for ${trainer.name}`}/>
      <small>{full ? (trainer.assigned_members > trainer.max_clients ? 'Above capacity' : 'At capacity') : `${remaining} ${remaining === 1 ? "slot" : "slots"} available`}</small>
    </div>
  );
}

function TrainerCard({ trainer, onEdit, busy }) {
  return (
    <article className="glass-card trainer-admin-card trainer-directory-card">
      <div className="trainer-directory-header">
        <TrainerAvatar trainer={trainer}/>
        <div className="trainer-directory-identity">
          <h3>{trainer.name}</h3>
          <p>{trainer.email || 'No email recorded'}</p>
          {trainer.phone && <p>{trainer.phone}</p>}
        </div>
        <span className={`trainer-management-status ${trainer.status === 'active' ? 'active' : 'inactive'}`}>
          {statusLabel(trainer.status)}
        </span>
      </div>
      <div className="pro-stats-mini trainer-directory-stats">
        <div><BriefcaseBusiness size={16}/><strong>{formatNumber(trainer.assigned_members)}</strong><span>Members</span></div>
        <div><Star size={16}/><strong>{trainer.rating > 0 ? trainer.rating.toFixed(1) : '—'}</strong><span>Rating</span></div>
        <div><ShieldCheck size={16}/><strong>{trainer.experience_years == null ? '—' : `${trainer.experience_years}y`}</strong><span>Experience</span></div>
      </div>
      <CapacityMeter trainer={trainer}/>
      <div className="trainer-directory-specialties">
        <strong>Specialties</strong>
        <div className="trainer-management-tags">
          {trainer.specialties.length
            ? trainer.specialties.map(specialty => <span key={specialty}>{specialty}</span>)
            : <small>Not specified</small>}
        </div>
      </div>
      <p className="trainer-directory-bio">{trainer.bio || 'No trainer bio added yet.'}</p>
      <button type="button" className="btn-glow btn-outline-glass trainer-directory-edit" disabled={busy}
        onClick={() => onEdit(trainer)}><Edit3 size={16}/> Edit Trainer</button>
    </article>
  );
}

function TrainerEditor({ trainer, draft, onChange, onSave, onCancel, busy, error, editorRef }) {
  const field = (key, value) => onChange(previous => ({ ...previous, [key]: value }));
  return (
    <form className="glass-card admin-module-card trainer-management-editor" ref={editorRef} onSubmit={onSave}>
      <div className="module-section-head">
        <div><h3>Edit {trainer.name}</h3><p>Update this trainer's coaching profile and account status.</p></div>
        <button type="button" className="btn-glow btn-outline-glass" disabled={busy} onClick={onCancel} aria-label="Close trainer editor"><X size={18}/></button>
      </div>
      <fieldset disabled={busy}>
        <label className="pro-field">
          Specialties
          <input className="glass-input" value={draft.specialties} maxLength={2100}
            onChange={event => field('specialties', event.target.value)} placeholder="Strength, Cardio, General Fitness"/>
          <small>Separate specialties with commas.</small>
        </label>
        <div className="pro-form-grid">
          <label>Maximum Clients
            <input className="glass-input" type="number" min="1" max="1000" step="1" required
              value={draft.max_clients} onChange={event => field('max_clients', event.target.value)}/>
          </label>
          <label>Experience Years
            <input className="glass-input" type="number" min="0" max="80" step="1" required
              value={draft.experience_years} onChange={event => field('experience_years', event.target.value)}/>
          </label>
          <label>Rating (0–5)
            <input className="glass-input" type="number" min="0" max="5" step="0.01" required
              value={draft.rating} onChange={event => field('rating', event.target.value)}/>
            <small>0 means not rated.</small>
          </label>
          <label>Account Status
            <select className="glass-input" required value={draft.status}
              onChange={event => field('status', event.target.value)}>
              {!Object.hasOwn(TRAINER_STATUSES, draft.status) && <option value={draft.status} disabled>{statusLabel(draft.status)}</option>}
              {Object.entries(TRAINER_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <label className="pro-field">Trainer Bio
          <textarea className="glass-input" rows={4} maxLength={3000} value={draft.bio}
            onChange={event => field('bio', event.target.value)} placeholder="Coaching approach, qualifications and experience..."/>
        </label>
        {draft.status === 'suspended' && trainer.status !== 'suspended' && (
          <p className="trainer-management-notice">Suspending this trainer prevents new logins. Existing workout records will be retained.</p>
        )}
        {Number(draft.max_clients) > 0 && Number(draft.max_clients) < trainer.assigned_members && (
          <p className="trainer-management-notice">This capacity is below the current assigned member count. Existing assignments will not be removed.</p>
        )}
        {error && <p className="trainer-management-error" role="alert">{error}</p>}
        <div className="row-actions">
          <button type="submit" className="btn-glow btn-primary-neon"><Save size={16}/>{busy ? 'Saving...' : 'Save Trainer'}</button>
          <button type="button" className="btn-glow btn-outline-glass" onClick={onCancel}>Cancel</button>
        </div>
      </fieldset>
    </form>
  );
}

export function TrainerManagementView({
  rows, query, status, capacity, sort, selected, draft, error, busy, refreshing,
  onQuery, onStatus, onCapacity, onSort, onRefresh, onEdit, onChange, onSave, onCancel, editorRef
}) {
  const stats = useMemo(() => trainerStats(rows), [rows]);
  const filtered = useMemo(() => filterTrainers(rows, { query, status, capacity, sort }), [rows, query, status, capacity, sort]);
  const hasFilters = query.trim() || status !== 'all' || capacity !== 'all';
  const clearFilters = () => { onQuery(''); onStatus('all'); onCapacity('all'); };

  return (
    <div className="pro-page admin-module-page trainer-management-page">
      <header className="pro-header">
        <div>
          <h2>Trainer Management</h2>
          <p>Manage trainer profiles, coaching capacity and account availability.</p>
        </div>
        <button type="button" className="btn-glow btn-outline-glass" onClick={onRefresh} disabled={busy || refreshing || Boolean(selected)}>
          <RefreshCw size={16}/>{refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>
      <div className="pro-kpi-grid trainer-management-kpis">
        <Metric icon={<Users/>} label="Total Trainers" value={formatNumber(stats.total)} detail={`${stats.suspended} suspended`}/>
        <Metric icon={<CheckCircle/>} label="Active Trainers" value={formatNumber(stats.active)} detail="Active accounts"/>
        <Metric icon={<BriefcaseBusiness/>} label="Assigned Members" value={formatNumber(stats.assignments)} detail="Trainer–member links"/>
        <Metric icon={<Star/>} label="Average Rating" value={stats.averageRating == null ? '—' : stats.averageRating.toFixed(1)} detail={`${stats.rated} rated trainers`}/>
      </div>
      {selected && draft && <TrainerEditor trainer={selected} draft={draft} onChange={onChange} onSave={onSave}
        onCancel={onCancel} busy={busy} error={error} editorRef={editorRef}/>}
      <section className="glass-card admin-module-card trainer-management-controls" aria-label="Trainer directory filters">
        <div className="module-section-head"><h3>Trainer Directory</h3></div>
        <div className="trainer-management-filter-grid">
          <div className="pro-search">
            <Search size={17}/>
            <input aria-label="Search trainers" value={query} onChange={event => onQuery(event.target.value)}
              placeholder="Search name, email, phone or specialty..."/>
          </div>
          <label>Status
            <select className="glass-input" value={status} onChange={event => onStatus(event.target.value)}>
              <option value="all">All statuses</option>
              {Object.entries(TRAINER_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              {[...new Set(rows.map(row => row.status))].filter(value => value && !Object.hasOwn(TRAINER_STATUSES, value))
                .map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}
            </select>
          </label>
          <label>Capacity
            <select className="glass-input" value={capacity} onChange={event => onCapacity(event.target.value)}>
              <option value="all">All capacities</option>
              <option value="available">Slots available</option>
              <option value="full">At or above capacity</option>
            </select>
          </label>
          <label>Sort
            <select className="glass-input" value={sort} onChange={event => onSort(event.target.value)}>
              <option value="name">Name (A–Z)</option>
              <option value="workload">Most assigned members</option>
              <option value="rating">Highest rated</option>
            </select>
          </label>
        </div>
        <div className="trainer-management-results" role="status">
          <span>Showing {filtered.length} of {rows.length} trainers</span>
          {hasFilters && <button type="button" className="inventory-clear-button" onClick={clearFilters}>Clear filters</button>}
        </div>
      </section>
      {filtered.length ? (
        <div className="pro-grid-2 trainer-management-directory">
          {filtered.map(trainer => <TrainerCard key={trainer.id} trainer={trainer} onEdit={onEdit} busy={busy || Boolean(selected)}/>)}
        </div>
      ) : (
        <div className="glass-card module-empty">
          <Users size={26}/><h3>{rows.length ? 'No matching trainers' : 'No trainers registered'}</h3>
          <p>{rows.length ? 'Try clearing the search or filters.' : 'Registered trainer accounts will appear here.'}</p>
          {hasFilters && <button type="button" className="btn-glow btn-outline-glass" onClick={clearFilters}>Clear filters</button>}
        </div>
      )}
    </div>
  );
}

export default function TrainerManagementPage({ apiRequest, triggerToast }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [capacity, setCapacity] = useState('all');
  const [sort, setSort] = useState('name');
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);
  const saveLock = useRef(false);
  const editorRef = useRef(null);

  const load = useCallback(async (initial = false) => {
    const id = ++requestId.current;
    if (initial) setLoading(true);
    else setRefreshing(true);
    setLoadError('');
    try {
      const data = await apiRequest('/admin-pro/trainers');
      if (!Array.isArray(data?.trainers)) throw new Error('Invalid trainer directory response.');
      if (id === requestId.current) setRows(data.trainers.map(normalizeTrainer));
    } catch (error) {
      if (id === requestId.current) setLoadError(error.message || 'Unable to load trainers.');
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [apiRequest]);

  useEffect(() => {
    load(true);
    return () => { requestId.current += 1; };
  }, [load]);

  useEffect(() => {
    if (selected) editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  const edit = trainer => {
    setSelected(trainer);
    setDraft(trainerDraft(trainer));
    setSaveError('');
  };
  const cancel = () => {
    setSelected(null);
    setDraft(null);
    setSaveError('');
  };
  const save = async event => {
    event.preventDefault();
    if (saveLock.current || !selected || !draft) return;
    let payload;
    try { payload = buildTrainerPayload(draft); }
    catch (error) { setSaveError(error.message); return; }
    saveLock.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const data = await apiRequest(`/admin-pro/trainers/${selected.id}`, 'PUT', payload);
      if (data?.success !== true) throw new Error(data?.message || 'Unable to save trainer.');
      const updated = normalizeTrainer(data.trainer || { ...selected, ...payload });
      setRows(previous => previous.map(row => row.id === selected.id ? updated : row));
      cancel();
      triggerToast?.('Trainer profile updated successfully.');
    } catch (error) {
      setSaveError(error.message || 'Unable to save trainer. Please try again.');
      triggerToast?.(error.message || 'Unable to save trainer.', 'error');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  if (loading) return <State title="Loading trainer management" text="Retrieving trainer profiles and workload data..."/>;
  if (loadError) return <State title="Trainer management unavailable" text={loadError} action={() => load(true)} busy={refreshing}/>;

  return (
    <TrainerManagementView rows={rows} query={query} status={status} capacity={capacity} sort={sort}
      selected={selected} draft={draft} error={saveError} busy={saving || refreshing} refreshing={refreshing}
      onQuery={setQuery} onStatus={setStatus} onCapacity={setCapacity} onSort={setSort}
      onRefresh={() => load()} onEdit={edit} onChange={setDraft} onSave={save} onCancel={cancel} editorRef={editorRef}/>
  );
}
