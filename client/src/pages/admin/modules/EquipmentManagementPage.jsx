import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, CheckCircle, Dumbbell, Package, Plus, RefreshCw, Save, Search,
  Trash2, Wrench, XCircle
} from 'lucide-react';
import { EQUIPMENT_CATEGORIES, EQUIPMENT_STATUS_LABELS, equipmentQuantity, filterEquipment, inventoryStats } from '../../../data/equipmentInventoryUtils.js';

const blank = () => ({
  name: '', category: 'Strength', asset_code: '', quantity: 1, status: 'operational',
  location: '', last_service_date: '', next_service_date: '', notes: '', confirm_stock: false
});
const number = value => Number(value).toLocaleString('en-US');
const dateInput = value => value ? String(value).slice(0,10) : '';

function InventoryMetric({ icon, label, value, detail }) {
  return <div>{icon}<span>{label}</span><strong>{number(value)}</strong><small className="inventory-metric-detail">{detail}</small></div>;
}
function Field({ label, children }) { return <label className="pro-field inventory-form-field">{label}{children}</label>; }
function InventoryState({ title, text, action }) {
  return <div className="glass-card module-state" role={action ? 'alert' : 'status'}><Wrench size={28}/><h3>{title}</h3><p>{text}</p>{action && <button className="btn-glow btn-primary-neon" type="button" onClick={action}>Retry</button>}</div>;
}

export function EquipmentInventoryView({ rows, form, editing, saving, deleting, query, statusFilter, categoryFilter, sort,
  onFormChange, onQuery, onStatus, onCategory, onSort, onSubmit, onEdit, onDelete, onCancel, onRefresh, formAnchor }) {
  const stats = useMemo(() => inventoryStats(rows), [rows]);
  const categories = useMemo(() => [...new Map([...EQUIPMENT_CATEGORIES, ...rows.map(row => row.category).filter(Boolean)].map(category => [String(category).toLowerCase(),category])).values()].sort(),[rows]);
  const filtered = useMemo(() => filterEquipment(rows, { query, status:statusFilter, category:categoryFilter, sort }),[rows, query, statusFilter, categoryFilter, sort]);
  const matching = useMemo(() => inventoryStats(filtered), [filtered]);
  const byCategory = useMemo(() => {
    const groups = new Map();
    rows.forEach(row => {
      const category = row.category || 'Other';
      groups.set(category, (groups.get(category) || 0) + equipmentQuantity(row));
    });
    return [...groups.entries()].sort(([a],[b]) => a.localeCompare(b));
  },[rows]);
  const change = (field, value) => onFormChange(previous => ({ ...previous, [field]: value }));
  const busy = saving || deleting !== null;
  const hasFilters = Boolean(query.trim()) || statusFilter !== 'all' || categoryFilter !== 'all';
  const resetFilters = () => { onQuery(''); onStatus('all'); onCategory('all'); };

  return <div className="pro-page admin-module-page equipment-inventory-page">
    <div className="pro-header">
      <div><h2>Equipment Management</h2><p>Track equipment stock, condition and maintenance schedules.</p></div>
      <div className="module-head-actions"><div className="pro-icon"><Wrench/></div><button className="btn-glow btn-outline-glass" onClick={onRefresh} disabled={busy} type="button"><RefreshCw size={16}/> Refresh</button></div>
    </div>
    <div className="pro-kpi-grid inventory-kpis">
      <InventoryMetric icon={<Dumbbell/>} label="Total Equipment Units" value={stats.total} detail={`${stats.types} types · ${stats.records} records${stats.sample_records > 0 ? ` · ${number(stats.sample_units)} sample units` : ''}`}/>
      <InventoryMetric icon={<CheckCircle/>} label="Operational Units" value={stats.operational} detail="Available equipment"/>
      <InventoryMetric icon={<AlertTriangle/>} label="Maintenance Units" value={stats.maintenance} detail="Under maintenance"/>
      <InventoryMetric icon={<XCircle/>} label="Out of Service Units" value={stats.out_of_service} detail="Unavailable equipment"/>
    </div>
    {stats.other > 0 && <p className="inventory-notice">There are {number(stats.other)} units with an unrecognized status. Edit their records to correct the status.</p>}
    <section className="glass-card inventory-category-panel" aria-label="Equipment by category">
      <h3>Stock by category</h3>
      {byCategory.length ? <div className="inventory-category-grid">{byCategory.map(([category, units]) => (
        <button type="button" key={category} className={`inventory-category-chip ${categoryFilter === category ? 'selected' : ''}`} aria-pressed={categoryFilter === category} onClick={() => onCategory(categoryFilter === category ? 'all' : category)}>
          <span>{category}</span><strong>{number(units)} <small>units</small></strong>
        </button>
      ))}</div> : <p className="muted-empty">Register equipment to populate category totals.</p>}
    </section>
    <div className="equipment-admin-layout inventory-layout">
      <form className="glass-card admin-module-card inventory-form" onSubmit={onSubmit} ref={formAnchor}>
        <div className="module-section-head"><div><h3>{editing ? 'Edit Equipment' : 'Register Equipment'}</h3><p>Register a type or batch sharing a status and location.</p></div></div>
        <div className="pro-form-grid">
          <Field label="Equipment Name"><input className="glass-input" value={form.name} onChange={e=>change('name',e.target.value)} placeholder="Commercial Treadmill" required maxLength={120}/></Field>
          <Field label="Asset / Batch Code"><input className="glass-input" value={form.asset_code} onChange={e=>change('asset_code',e.target.value.toUpperCase())} placeholder="EQ-TM-001" required maxLength={50}/></Field>
          <Field label="Quantity (units)"><input type="number" className="glass-input" value={form.quantity} onChange={e=>change('quantity',e.target.value)} min="0" max="100000" step="1" required/></Field>
          <Field label="Category"><select className="glass-input" value={form.category} onChange={e=>change('category',e.target.value)}>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select></Field>
          <Field label="Status"><select className="glass-input" value={form.status} onChange={e=>change('status',e.target.value)}>{Object.entries(EQUIPMENT_STATUS_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Location"><input className="glass-input" value={form.location} onChange={e=>change('location',e.target.value)} placeholder="Cardio Zone" maxLength={100}/></Field>
          <Field label="Last Service"><input type="date" className="glass-input" value={form.last_service_date} onChange={e=>change('last_service_date',e.target.value)}/></Field>
          <Field label="Next Service"><input type="date" className="glass-input" value={form.next_service_date} onChange={e=>change('next_service_date',e.target.value)}/></Field>
        </div>
        <p className="inventory-form-hint">To track different conditions for the same equipment type, register separate batches with unique codes.</p>
        <Field label="Notes"><textarea rows="3" className="glass-input" value={form.notes} onChange={e=>change('notes',e.target.value)} placeholder="Maintenance notes, warranty information..." maxLength={3000}/></Field>
        {editing && Number(editing.is_sample) === 1 && <label className="inventory-verify-checkbox"><input type="checkbox" checked={form.confirm_stock} onChange={e=>change('confirm_stock',e.target.checked)}/><span>I have checked the actual quantity, condition and location.</span></label>}
        <div className="row-actions"><button type="submit" className="btn-glow btn-primary-neon" disabled={busy}>{editing?<Save size={16}/>:<Plus size={16}/>} {saving?'Saving...':editing?'Save Changes':'Add Equipment'}</button>{editing && <button type="button" className="btn-glow btn-outline-glass" disabled={busy} onClick={onCancel}>Cancel</button>}</div>
      </form>
      <section className="glass-card admin-module-card inventory-list-panel">
        <div className="module-section-head"><div><h3>Equipment inventory</h3><p>Search equipment names, asset codes, categories or locations.</p></div><Package size={22}/></div>
        <div className="pro-search inventory-search"><Search size={17}/><input aria-label="Search equipment" value={query} onChange={e=>onQuery(e.target.value)} placeholder="Search equipment..."/></div>
        <div className="inventory-filter-grid">
          <label className="inventory-filter-label">Status<select aria-label="Filter equipment status" className="glass-input" value={statusFilter} onChange={e=>onStatus(e.target.value)}><option value="all">All statuses</option>{Object.entries(EQUIPMENT_STATUS_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label className="inventory-filter-label">Category<select aria-label="Filter equipment category" className="glass-input" value={categoryFilter} onChange={e=>onCategory(e.target.value)}><option value="all">All categories</option>{categories.map(category=><option key={category} value={category}>{category}</option>)}</select></label>
          <label className="inventory-filter-label">Sort<select aria-label="Sort equipment" className="glass-input" value={sort} onChange={e=>onSort(e.target.value)}><option value="name">Name (A–Z)</option><option value="quantity-desc">Quantity (high to low)</option></select></label>
        </div>
        <div className="inventory-result-summary" role="status" aria-live="polite">
          <div><strong>{number(matching.total)} units</strong><span>{matching.records} of {stats.records} records · {matching.types} types</span></div>
          {hasFilters && <button type="button" className="inventory-clear-button" onClick={resetFilters}>Clear filters</button>}
        </div>
        <div className="equipment-list inventory-list">
          {filtered.map(row => (
            <article className="equipment-item inventory-item" key={row.id}>
              <div className="inventory-item-info">
                <div className="inventory-tags"><span className={`asset-status ${row.status}`}>{EQUIPMENT_STATUS_LABELS[row.status] || row.status}</span>{Number(row.is_sample) === 1 && <span className="inventory-sample-chip" title="Sample stock — not yet physically verified">Starter record</span>}</div>
                <h3>{row.name}</h3>
                <p>{row.asset_code} · {row.category}</p><p>{row.location || 'No location'}</p>
                <small>Last service: {dateInput(row.last_service_date) || '—'} · Next: {dateInput(row.next_service_date) || 'Not scheduled'}</small>
              </div>
              <div className="inventory-item-right">
                <div className="inventory-quantity"><strong>{number(equipmentQuantity(row))}</strong><span>units</span></div>
                <div className="row-actions">
                  <button type="button" className="btn-glow btn-outline-glass compact-action" disabled={busy} onClick={()=>onEdit(row)}><Save size={14}/> Edit</button>
                  <button type="button" className="icon-danger" disabled={busy} aria-label={`Remove ${row.name}`} onClick={()=>onDelete(row)}><Trash2 size={16}/></button>
                </div>
              </div>
            </article>
          ))}
          {!filtered.length && <div className="module-empty"><Package size={27}/><h4>{rows.length?'No matching equipment':'No equipment registered'}</h4><p>{rows.length?'Try another search or change the filters.':'Register equipment using the form.'}</p>{hasFilters && <button type="button" className="btn-glow btn-outline-glass" onClick={resetFilters}>Clear filters</button>}</div>}
        </div>
      </section>
    </div>
  </div>;
}

export default function EquipmentManagementPage({apiRequest, triggerToast}) {
  const [rows,setRows] = useState([]);
  const [form,setForm] = useState(blank);
  const [editing,setEditing] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const [deleting,setDeleting] = useState(null);
  const [query,setQuery] = useState('');
  const [statusFilter,setStatusFilter] = useState('all');
  const [categoryFilter,setCategoryFilter] = useState('all');
  const [sort,setSort] = useState('name');
  const loadVersion = useRef(0);
  const formAnchor = useRef(null);
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true);setError('');
    try {
      const data = await apiRequest('/admin-pro/equipment');
      if (!data?.success || !Array.isArray(data.equipment)) throw new Error('The equipment API returned incomplete data.');
      if (version === loadVersion.current) setRows(data.equipment);
    } catch (reason) {
      if(version === loadVersion.current) setError(reason?.message || 'Unable to load equipment.');
    } finally {
      if(version === loadVersion.current) setLoading(false);
    }
  },[apiRequest]);
  useEffect(()=>{load();return ()=>{loadVersion.current++;};},[load]);
  const cancel = () => {setEditing(null);setForm(blank());};
  const submit = async event => {
    event.preventDefault();
    if (!form.name.trim() || !form.asset_code.trim() || !form.category.trim()) return triggerToast?.('Name, asset code and category are required.','error');
    const quantity = Number(form.quantity);
    if (String(form.quantity).trim() === '' || !Number.isSafeInteger(quantity) || quantity<0 || quantity>100000) return triggerToast?.('Quantity must be a whole number from 0 to 100,000.','error');
    if(form.last_service_date && form.next_service_date && form.next_service_date < form.last_service_date) return triggerToast?.('Next service cannot be earlier than last service.','error');
    setSaving(true);
    try {
      const data = {...form,quantity};
      if (editing) await apiRequest(`/admin-pro/equipment/${editing.id}`,'PUT',data);
      else await apiRequest('/admin-pro/equipment','POST',data);
      triggerToast?.(editing?'Equipment updated successfully.':'Equipment added successfully.');
      cancel();
      await load();
    } catch (reason) {triggerToast?.(reason?.message||'Unable to save equipment.','error');}
    finally {setSaving(false);}
  };
  const edit = row => {
    setEditing(row);
    setForm({name:row.name||'',category:row.category||'Strength',asset_code:row.asset_code||'',quantity:equipmentQuantity(row),status:EQUIPMENT_STATUS_LABELS[row.status] ? row.status : 'operational',location:row.location||'',last_service_date:dateInput(row.last_service_date),next_service_date:dateInput(row.next_service_date),notes:row.notes||'',confirm_stock:false});
    formAnchor.current?.scrollIntoView({behavior:'smooth',block:'start'});
  };
  const remove = async row => {
    if (!window.confirm(`Remove ${row.name} (${equipmentQuantity(row)} units) from inventory?`)) return;
    setDeleting(row.id);
    try {
      await apiRequest(`/admin-pro/equipment/${row.id}`,'DELETE');
      if(editing?.id === row.id) cancel();
      triggerToast?.('Equipment removed.');
      await load();
    } catch (reason) {triggerToast?.(reason?.message||'Unable to remove equipment.','error');}
    finally {setDeleting(null);}
  };
  if(loading) return <InventoryState title="Loading equipment inventory" text="Retrieving stock and maintenance records..."/>;
  if(error) return <InventoryState title="Equipment management unavailable" text={error} action={load}/>;
  return <EquipmentInventoryView rows={rows} form={form} editing={editing} saving={saving} deleting={deleting}
    query={query} statusFilter={statusFilter} categoryFilter={categoryFilter} sort={sort}
    onFormChange={setForm} onQuery={setQuery} onStatus={setStatusFilter} onCategory={setCategoryFilter} onSort={setSort}
    onSubmit={submit} onEdit={edit} onDelete={remove} onCancel={cancel} onRefresh={load} formAnchor={formAnchor}/>;
}
