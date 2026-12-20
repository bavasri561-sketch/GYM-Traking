import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Dumbbell, Plus, RefreshCw, Search, Save, Trash2, X } from 'lucide-react';

const EMPTY_FORM = {
  name: '',
  muscle_group: '',
  equipment: '',
  difficulty: 'Beginner',
  instructions: ''
};

// A ready-to-edit draft separate from the seeded library entries.
const DEFAULT_FORM = {
  name: 'Bodyweight Reverse Lunge', muscle_group: 'Legs', equipment: 'Bodyweight',
  difficulty: 'Beginner', instructions: ''
};

export default function ExerciseLibraryPage({ apiRequest, triggerToast }) {
  const [exercises, setExercises] = useState([]);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(DEFAULT_FORM);
  const [presets, setPresets] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadExercises = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/trainer-pro/exercise-library');
      setExercises(Array.isArray(data?.exercises) ? data.exercises : []);
      setPresets(Array.isArray(data?.presets) ? data.presets : []);
    } catch (err) {
      const message = err?.message || 'Unable to load the exercise library.';
      setError(message);
      triggerToast?.(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiRequest, triggerToast]);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  const filteredExercises = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return exercises;
    return exercises.filter((item) =>
      [item?.name, item?.muscle_group, item?.equipment, item?.difficulty]
        .some((value) => String(value || '').toLowerCase().includes(search))
    );
  }, [exercises, query]);

  const allSuggestions = useMemo(() => {
    const byName = new Map();
    for (const exercise of [DEFAULT_FORM, ...presets, ...exercises]) {
      if (exercise.name) byName.set(exercise.name.toLowerCase(), exercise);
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [presets, exercises]);
  const muscleOptions = [...new Set(allSuggestions.map(ex => ex.muscle_group).filter(Boolean))].sort();
  const equipmentOptions = [...new Set(allSuggestions.map(ex => ex.equipment).filter(Boolean))].sort();

  const handleNameChange = name => {
    const match = allSuggestions.find(ex => ex.name.toLowerCase() === name.trim().toLowerCase());
    setForm(prev => match && !editingId ? {
      ...prev, name: match.name, muscle_group: match.muscle_group || '',
      equipment: match.equipment || '', difficulty: match.difficulty || 'Beginner'
    } : { ...prev, name });
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.muscle_group.trim()) {
      return triggerToast?.('Exercise name and muscle group are required.', 'error');
    }

    const duplicate = exercises.find(ex => ex.id !== editingId &&
      ex.name?.trim().toLowerCase() === form.name.trim().toLowerCase() &&
      (ex.muscle_group || '').trim().toLowerCase() === form.muscle_group.trim().toLowerCase() &&
      (ex.equipment || '').trim().toLowerCase() === form.equipment.trim().toLowerCase());
    if (duplicate) return triggerToast?.('This exercise is already in the library. Use Edit to update its details or coaching instructions.', 'error');

    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/trainer-pro/exercise-library/${editingId}`, 'PUT', form);
        triggerToast?.('Exercise updated successfully.');
      } else {
        await apiRequest('/trainer-pro/exercise-library', 'POST', form);
        triggerToast?.('Exercise added to the library.');
      }
      resetForm();
      await loadExercises();
    } catch (err) {
      triggerToast?.(err?.message || 'Unable to save exercise.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (exercise) => {
    setEditingId(exercise.id);
    setForm({
      name: exercise.name || '',
      muscle_group: exercise.muscle_group || '',
      equipment: exercise.equipment || '',
      difficulty: exercise.difficulty || 'Beginner',
      instructions: exercise.instructions || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/trainer-pro/exercise-library/${id}`, 'DELETE');
      triggerToast?.('Exercise removed from library.');
      await loadExercises();
    } catch (err) {
      triggerToast?.(err?.message || 'Unable to delete exercise.', 'error');
    }
  };

  return (
    <div className="pro-page trainer-module-page">
      <div className="pro-header trainer-module-hero">
        <div>
          <span className="pro-kicker">COACHING KNOWLEDGE BASE</span>
          <h2>Exercise Library</h2>
          <p>Create a reusable professional catalogue of exercises for faster, more consistent workout programming.</p>
        </div>
        <div className="trainer-module-icon"><BookOpen size={26} /></div>
      </div>

      <div className="pro-kpi-grid trainer-module-kpis">
        <div><BookOpen /><span>Total Exercises</span><strong>{exercises.length}</strong></div>
        <div><Dumbbell /><span>Muscle Groups</span><strong>{new Set(exercises.map(x => x.muscle_group).filter(Boolean)).size}</strong></div>
        <div><Search /><span>Visible Results</span><strong>{filteredExercises.length}</strong></div>
        <div><Save /><span>Library Status</span><strong>{error ? 'Needs Attention' : 'Ready'}</strong></div>
      </div>

      <div className="pro-grid-2 trainer-module-grid">
        <form className="glass-card trainer-module-card" onSubmit={handleSubmit}>
          <div className="trainer-module-card-head">
            <div>
              <span className="mini-label">{editingId ? 'EDIT MODE' : 'NEW EXERCISE'}</span>
              <h3>{editingId ? 'Update Exercise' : 'Add Exercise'}</h3>
              <p>Select a suggested exercise or enter your own. Muscle group and equipment fill automatically for known exercises.</p>
            </div>
            {editingId && (
              <button type="button" className="icon-soft" onClick={resetForm} title="Cancel edit">
                <X size={18} />
              </button>
            )}
          </div>

          <datalist id="library-exercise-names">{allSuggestions.map(ex => <option key={ex.name} value={ex.name} />)}</datalist>
          <datalist id="library-muscle-groups">{muscleOptions.map(group => <option key={group} value={group} />)}</datalist>
          <datalist id="library-equipment-options">{equipmentOptions.map(equipment => <option key={equipment} value={equipment} />)}</datalist>
          {!editingId && <label className="pro-field">Exercise preset
            <select className="glass-input" value={allSuggestions.some(ex => ex.name === form.name) ? form.name : ''} onChange={e => { if (e.target.value) handleNameChange(e.target.value); }}>
              <option value="">Choose a preset or type a custom exercise</option>
              {allSuggestions.map(ex => <option key={ex.name} value={ex.name}>{ex.name}</option>)}
            </select></label>}
          <div className="pro-form-grid">
            <label>Exercise Name
              <input className="glass-input" placeholder="e.g. Bulgarian Split Squat" list="library-exercise-names" required maxLength={120} value={form.name} onChange={e => handleNameChange(e.target.value)} />
            </label>
            <label>Muscle Group
              <input className="glass-input" placeholder="e.g. Legs" list="library-muscle-groups" required maxLength={80} value={form.muscle_group} onChange={e => setForm({ ...form, muscle_group: e.target.value })} />
            </label>
            <label>Equipment
              <input className="glass-input" placeholder="e.g. Dumbbells" list="library-equipment-options" maxLength={100} value={form.equipment} onChange={e => setForm({ ...form, equipment: e.target.value })} />
            </label>
            <label>Difficulty
              <select className="glass-input" value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })}>
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
          </div>

          <label className="pro-field">Coaching Instructions
            <textarea className="glass-input" rows="5" placeholder="Technique cues, safety notes and coaching instructions..." value={form.instructions} onChange={e => setForm({ ...form, instructions: e.target.value })} />
          </label>

          <div className="trainer-module-actions">
            <button className="btn-glow btn-primary-neon" disabled={saving}>
              {editingId ? <Save size={16} /> : <Plus size={16} />}
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add to Library'}
            </button>
            <button type="button" className="btn-glow btn-outline-glass" onClick={resetForm}>Clear</button>
          </div>
        </form>

        <div className="trainer-module-list-panel">
          <div className="pro-toolbar">
            <div className="pro-search">
              <Search size={17} />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, muscle group, equipment..." />
            </div>
            <button className="btn-glow btn-outline-glass compact-action" type="button" onClick={loadExercises}><RefreshCw size={16} /> Refresh</button>
          </div>

          {loading ? (
            <div className="trainer-module-state glass-card"><RefreshCw className="spin" size={24} /><h3>Loading exercise library</h3><p>Please wait while your coaching catalogue is prepared.</p></div>
          ) : error ? (
            <div className="trainer-module-state glass-card error-state"><BookOpen size={28} /><h3>Library could not load</h3><p>{error}</p><button className="btn-glow btn-primary-neon" onClick={loadExercises}>Try Again</button></div>
          ) : filteredExercises.length === 0 ? (
            <div className="trainer-module-state glass-card"><BookOpen size={30} /><h3>No exercises found</h3><p>Add your first exercise or change the search filter.</p></div>
          ) : (
            <div className="exercise-library-list">
              {filteredExercises.map((exercise) => (
                <div className="glass-card exercise-library-item" key={exercise.id}>
                  <div className="exercise-library-content">
                    <div className="exercise-library-topline">
                      <span className="difficulty-chip">{exercise.difficulty || 'Beginner'}</span>
                      <span className="muscle-chip">{exercise.muscle_group || 'General'}</span>
                    </div>
                    <h3>{exercise.name}</h3>
                    <p>{exercise.equipment || 'Bodyweight / No equipment'}</p>
                    <small>{exercise.instructions || 'No coaching instructions added yet.'}</small>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="btn-glow btn-outline-glass" onClick={() => handleEdit(exercise)}><Save size={14} /> Edit</button>
                    <button type="button" className="icon-danger" onClick={() => handleDelete(exercise.id)} title="Delete exercise"><Trash2 size={16} /></button>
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
