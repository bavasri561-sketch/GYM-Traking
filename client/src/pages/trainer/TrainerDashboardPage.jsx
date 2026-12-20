import React, { useState, useEffect, useRef } from 'react';
import { Dumbbell, TrendingDown, Target, Shield, User, Clock, Users, Search, X, ArrowRight, ShieldCheck, Flame, Plus, Trash, BookOpen, BarChart3, Camera, Lock, Save, Activity } from 'lucide-react';
import { prepareProfilePhoto } from '../../utils/profilePhoto';
import ExerciseLibraryPage from './modules/ExerciseLibraryPage';
import BodyMeasurementsPage from './modules/BodyMeasurementsPage';
import AppointmentsPage from './modules/AppointmentsPage';
import TrainerPerformancePage from './modules/TrainerPerformancePage';
import { DEFAULT_WORKOUT, WORKOUT_TEMPLATES, copyExercises } from '../../data/workoutTemplates';
import { getExerciseOptions, getRoutineDefaults, serializeRoutineRows } from '../../data/workoutExercisePresets';
import ExerciseRoutineRow from './modules/ExerciseRoutineRow';


class TrainerModuleErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'This trainer module could not be displayed.' };
  }

  componentDidCatch(error, info) {
    console.error('Trainer module render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card trainer-module-state error-state">
          <ShieldCheck size={34} />
          <h3>Module display error</h3>
          <p>{this.state.message}</p>
          <button className="btn-glow btn-primary-neon" onClick={() => window.location.reload()}>Reload Dashboard</button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function TrainerDashboardView({ activeTab, setTab, user, apiRequest, triggerToast, onProfileUpdated }) {
  const [roster, setRoster] = useState([]);
  const [selectedMember, setSelectedMember] = useState(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState('all');
  const [progressSearch, setProgressSearch] = useState('');
  const [trainerProfileForm, setTrainerProfileForm] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', avatar_url: user?.avatar_url || '' });
  const [trainerPasswordForm, setTrainerPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [trainerProfileSaving, setTrainerProfileSaving] = useState(false);
  
  // Assign workout states
  const [workoutName, setWorkoutName] = useState(DEFAULT_WORKOUT.name);
  const [workoutDesc, setWorkoutDesc] = useState(DEFAULT_WORKOUT.description);
  const routineRowCounter = useRef(0);
  const makeRoutineRow = exercise => ({ ...exercise, _rowId: ++routineRowCounter.current, _presetRevision: 0 });
  const [exercises, setExercises] = useState(() => copyExercises(DEFAULT_WORKOUT).map(makeRoutineRow));
  const [selectedTemplate, setSelectedTemplate] = useState(DEFAULT_WORKOUT.id);
  const [exerciseCatalog, setExerciseCatalog] = useState([]);
  const [assigning, setAssigning] = useState(false);

  const applyTemplate = (template) => {
    setSelectedTemplate(template.id);
    setWorkoutName(template.name);
    setWorkoutDesc(template.description);
    setExercises(copyExercises(template).map(makeRoutineRow));
  };

  const startAssignment = (member) => {
    setSelectedMember(member);
    applyTemplate(DEFAULT_WORKOUT);
    setTab('assigner');
  };

  // Progress inspection modal
  const [inspection, setInspection] = useState(null);
  const [progressMemberId, setProgressMemberId] = useState(null);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState('');
  const progressRequestId = useRef(0);

  useEffect(() => {
    if (activeTab !== 'assigner') return;
    let cancelled = false;
    apiRequest('/trainer-pro/exercise-library').then(data => {
      if (!cancelled) setExerciseCatalog([...(data.presets || []), ...(data.exercises || [])]);
    }).catch(() => {
      if (!cancelled) setExerciseCatalog([]);
    });
    return () => { cancelled = true; };
  }, [activeTab, apiRequest]);

  const exerciseOptions = getExerciseOptions(exerciseCatalog);

  useEffect(() => {
    setTrainerProfileForm({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', avatar_url: user?.avatar_url || '' });
  }, [user?.id, user?.name, user?.email, user?.phone, user?.avatar_url]);

  useEffect(() => {
    fetchRoster();
  }, [activeTab]);

  const fetchRoster = async () => {
    try {
      const data = await apiRequest('/trainer/members');
      setRoster(data.members);
    } catch (err) {
      setRoster([]);
      triggerToast('Unable to load trainer members. Please confirm the backend is running.', 'error');
    }
  };

  const handleInspectProgress = async (id, openProgressPage = false) => {
    const requestId = ++progressRequestId.current;
    setProgressMemberId(id);
    setInspection(null);
    setProgressError('');
    setProgressLoading(true);
    if (openProgressPage) setTab('progress');
    try {
      const data = await apiRequest(`/trainer/members/${encodeURIComponent(id)}/progress`);
      if (requestId !== progressRequestId.current) return;
      if (!data?.success || !data.member) throw new Error('The member record could not be loaded.');
      setInspection(data);
    } catch (err) {
      if (requestId !== progressRequestId.current) return;
      setProgressError(err.message || 'Unable to load progress logs.');
      triggerToast('Unable to load progress logs. Please try again.', 'error');
    } finally {
      if (requestId === progressRequestId.current) setProgressLoading(false);
    }
  };

  const handleTrainerPhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const avatar_url = await prepareProfilePhoto(file);
      setTrainerProfileForm(prev => ({ ...prev, avatar_url }));
      triggerToast('Photo selected. Save the trainer profile to store it.');
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleTrainerProfileSave = async (e) => {
    e.preventDefault();
    if (!trainerProfileForm.name.trim()) return triggerToast('Name is required.', 'error');
    setTrainerProfileSaving(true);
    try {
      const data = await apiRequest('/auth/profile', 'PUT', trainerProfileForm);
      triggerToast(data.message || 'Trainer profile updated successfully.');
      if (onProfileUpdated) await onProfileUpdated();
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setTrainerProfileSaving(false);
    }
  };

  const handleTrainerPasswordChange = async (e) => {
    e.preventDefault();
    if (!trainerPasswordForm.currentPassword || !trainerPasswordForm.newPassword) return triggerToast('Complete the password fields.', 'error');
    if (trainerPasswordForm.newPassword.length < 6) return triggerToast('New password must be at least 6 characters.', 'error');
    if (trainerPasswordForm.newPassword !== trainerPasswordForm.confirmPassword) return triggerToast('New passwords do not match.', 'error');
    try {
      const data = await apiRequest('/auth/change-password', 'PUT', { currentPassword: trainerPasswordForm.currentPassword, newPassword: trainerPasswordForm.newPassword });
      triggerToast(data.message || 'Password changed successfully.');
      setTrainerPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleAddExerciseRow = () => {
    const blank = makeRoutineRow({ exercise_name: '', sets: 2, reps: 10, weight_lbs: 0, day_of_week: 'General Conditioning', notes: '' });
    setExercises(prev => [...prev, blank]);
  };

  const handleRemoveExerciseRow = (rowId) => {
    setExercises(prev => prev.filter(exercise => exercise._rowId !== rowId));
  };

  const handleExerciseChange = (rowId, field, val) => {
    setExercises(prev => prev.map(exercise => exercise._rowId === rowId ? { ...exercise, [field]: val } : exercise));
  };

  const handleSelectRoutineExercise = (rowId, name) => {
    const defaults = getRoutineDefaults(name, selectedTemplate, exerciseOptions);
    setExercises(prev => prev.map(exercise => exercise._rowId === rowId
      ? { ...exercise, ...defaults, _presetRevision: exercise._presetRevision + 1 }
      : exercise));
  };

  const handleAssignPlanSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMember) return triggerToast('Please select a member first', 'error');
    if (!workoutName.trim()) return triggerToast('Plan Name is required', 'error');
    const cleanExercises = serializeRoutineRows(exercises);
    if (!cleanExercises.length || cleanExercises.some(ex => !ex.exercise_name ||
      !Number.isInteger(ex.sets) || ex.sets < 1 || !Number.isInteger(ex.reps) ||
      ex.reps < 1 || !Number.isFinite(ex.weight_lbs) || ex.weight_lbs < 0)) {
      return triggerToast('Complete every exercise with valid sets, reps and a non-negative weight.', 'error');
    }

    setAssigning(true);
    try {
      const payload = {
        memberId: selectedMember.id,
        name: workoutName.trim(),
        description: workoutDesc.trim(),
        exercises: cleanExercises
      };
      
      const res = await apiRequest('/trainer/plans', 'POST', payload);
      if (res.success) {
        triggerToast(`Workout Plan successfully assigned to ${selectedMember.name}!`);
        // Reset Assigner
        applyTemplate(DEFAULT_WORKOUT);
        progressRequestId.current++;
        setInspection(null);
        setProgressLoading(false);
        setProgressError('');
        setProgressMemberId(null);
        setSelectedMember(null);
        setTab('roster');
      }
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setAssigning(false);
    }
  };

  const filteredRoster = roster.filter(m => {
    const q = memberSearch.trim().toLowerCase();
    const matchesSearch = !q || [m.name, m.email, m.phone, m.workoutPlan?.name].some(v => String(v || '').toLowerCase().includes(q));
    const matchesFilter = memberFilter === 'all' || (memberFilter === 'with-plan' ? !!m.workoutPlan : memberFilter === 'without-plan' ? !m.workoutPlan : m.status === memberFilter);
    return matchesSearch && matchesFilter;
  });
  const activeMembers = roster.filter(m => m.status === 'active').length;
  const plannedMembers = roster.filter(m => m.workoutPlan).length;
  const recentMembers = roster.filter(m => m.lastCheckin && (Date.now() - new Date(m.lastCheckin).getTime()) < 7*24*60*60*1000).length;

  return (
    <div>
      {activeTab === 'exercise-library' && <TrainerModuleErrorBoundary><ExerciseLibraryPage apiRequest={apiRequest} triggerToast={triggerToast} /></TrainerModuleErrorBoundary>}
      {activeTab === 'body-measurements' && <TrainerModuleErrorBoundary><BodyMeasurementsPage apiRequest={apiRequest} triggerToast={triggerToast} /></TrainerModuleErrorBoundary>}
      {activeTab === 'appointments' && <TrainerModuleErrorBoundary><AppointmentsPage apiRequest={apiRequest} triggerToast={triggerToast} /></TrainerModuleErrorBoundary>}
      {activeTab === 'performance' && <TrainerModuleErrorBoundary><TrainerPerformancePage apiRequest={apiRequest} triggerToast={triggerToast} /></TrainerModuleErrorBoundary>}
      {/* ----------------------------------------------------
         TRAINER VIEW - TAB 1: MEMBERS ROSTER
      ---------------------------------------------------- */}
      {activeTab === 'roster' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Personal Trainer Console</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Track dynamic fitness achievements, modify programs, and review member bio-indicators.</p>
          </div>

          <div className="trainer-stat-grid">
            <div className="glass-card trainer-stat"><Users size={22}/><div><span>Total Members</span><strong>{roster.length}</strong></div></div>
            <div className="glass-card trainer-stat"><Activity size={22}/><div><span>Active Members</span><strong>{activeMembers}</strong></div></div>
            <div className="glass-card trainer-stat"><Dumbbell size={22}/><div><span>Plans Assigned</span><strong>{plannedMembers}</strong></div></div>
            <div className="glass-card trainer-stat"><Clock size={22}/><div><span>Visited This Week</span><strong>{recentMembers}</strong></div></div>
          </div>

          <div className="glass-card">
            <div className="roster-toolbar">
              <div><h3 style={{ fontSize: '1.25rem' }}>My Members</h3><p>Search, review progress and assign programmes from one workspace.</p></div>
              <div className="roster-controls">
                <div className="search-control"><Search size={16}/><input value={memberSearch} onChange={e=>setMemberSearch(e.target.value)} placeholder="Search member..." /></div>
                <select className="glass-input compact-select" value={memberFilter} onChange={e=>setMemberFilter(e.target.value)}>
                  <option value="all">All members</option><option value="active">Active</option><option value="with-plan">With plan</option><option value="without-plan">Without plan</option>
                </select>
              </div>
            </div>
            {filteredRoster.length === 0 ? (
              <div style={{ padding: '20px', textAlignment: 'center', color: 'var(--text-muted)' }}>No matching members.</div>
            ) : (
              <div className="table-wrapper">
                <table className="glass-table">
                  <thead>
                    <tr>
                      <th>Profile</th>
                      <th>Contact Method</th>
                      <th>Assigned Plan</th>
                      <th>Last Check-In</th>
                      <th>Progress Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoster.map(m => (
                      <tr key={m.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <img src={m.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${m.name}`} alt="avatar" style={{ width: '34px', height: '34px', borderRadius: '50%' }} />
                            <div>
                              <strong style={{ color: 'var(--text-primary)' }}>{m.name}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status: <span className="status-pill active" style={{ padding: '1px 5px', fontSize: '0.6rem' }}>{m.status}</span></div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.85rem' }}>{m.email || 'No Email'}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{m.phone || 'No Phone'}</div>
                        </td>
                        <td>
                          {m.workoutPlan ? (
                            <span className="status-pill active" style={{ background: 'rgba(15, 118, 110, 0.10)', color: 'var(--accent-primary)', border: 'none' }}>
                              {m.workoutPlan.name}
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>None Assigned</span>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.8rem' }}>
                            {m.lastCheckin ? (
                              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock size={12} className="neon-text-cyan" /> {new Date(m.lastCheckin).toLocaleDateString()}</span>
                            ) : (
                              'Never Scanned'
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button className="btn-glow btn-outline-glass" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => handleInspectProgress(m.id, true)}>
                              Monitor Progress
                            </button>
                            <button className="btn-glow btn-primary-neon" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => startAssignment(m)}>
                              Assign Plan
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>


        </div>
      )}

      {/* ----------------------------------------------------
         TRAINER VIEW - TAB 2: WORKOUT ASSIGNER
      ---------------------------------------------------- */}
      {activeTab === 'assigner' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Personal Program Builder</h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              {selectedMember 
                ? `Designing customized training routine for: ${selectedMember.name}` 
                : 'Choose a member to customise and assign a ready-made programme.'
              }
            </p>
          </div>

          <div className="workout-template-strip glass-card">
            <div><strong>Quick Templates</strong><span>Start faster, then customise every exercise.</span></div>
            <div className="template-buttons">
              {WORKOUT_TEMPLATES.map(template => (
                <button key={template.id} type="button" aria-pressed={selectedTemplate === template.id}
                  className={`btn-glow ${selectedTemplate === template.id ? 'btn-primary-neon' : 'btn-outline-glass'}`}
                  onClick={() => applyTemplate(template)}>{template.label}</button>
              ))}
            </div>
          </div>

          {selectedMember ? (
            <div className="glass-panel workout-builder-panel" style={{ padding: '30px' }}>
              <form onSubmit={handleAssignPlanSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="form-grid">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label htmlFor="routine-program-name" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Routine Program Name</label>
                    <input id="routine-program-name"  
                      type="text" 
                      placeholder="e.g. Incline Push Strength Block" 
                      className="glass-input" 
                      value={workoutName}
                      required maxLength={100}
                      onChange={e => setWorkoutName(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label htmlFor="routine-program-description" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Program Description</label>
                    <textarea id="routine-program-description" rows={3} 
                      placeholder="Focusing on hypertrophy & linear progressive overload" 
                      className="glass-input" 
                      value={workoutDesc}
                      onChange={e => setWorkoutDesc(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ height: '1px', background: 'var(--glass-border)', margin: '10px 0' }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div><h4 style={{ fontSize: '1.1rem' }}>Exercises Routines List</h4><p className="workout-template-note">Choose an exercise to fill its default sets, reps, weight, day and notes. Change any value using its dropdown. A weight of 0 means no external load has been prescribed.</p></div>
                  <button type="button" className="btn-glow btn-outline-glass" onClick={handleAddExerciseRow} style={{ padding: '8px 14px' }}>
                    <Plus size={16} /> Add Exercise
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {exercises.map(ex => (
                    <ExerciseRoutineRow key={ex._rowId} row={ex} options={exerciseOptions}
                      onSelectExercise={name => handleSelectRoutineExercise(ex._rowId, name)}
                      onChange={(field, value) => handleExerciseChange(ex._rowId, field, value)}
                      canRemove={exercises.length > 1} onRemove={() => handleRemoveExerciseRow(ex._rowId)} />
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '14px', marginTop: '10px' }}>
                  <button type="submit" className="btn-glow btn-primary-neon" style={{ flex: 1 }} disabled={assigning}>{assigning ? 'Assigning...' : 'Assign Custom Program'}</button>
                  <button type="button" className="btn-glow btn-outline-glass" disabled={assigning} onClick={() => { setSelectedMember(null); applyTemplate(DEFAULT_WORKOUT); setTab('roster'); }}>Cancel Assigning</button>
                </div>
              </form>
            </div>
          ) : (
            <div className="glass-card" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <Dumbbell size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
              <h3>Roster Selection Required</h3>
              <p style={{ marginTop: '8px', fontSize: '0.9rem' }}>Choose a member to open the pre-filled programme builder.</p>
              {roster.length > 0 && <select className="glass-input" aria-label="Choose member" value="" onChange={e => {
                const m = roster.find(x => String(x.id) === e.target.value);
                if (m) { setSelectedMember(m); }
              }} style={{ marginTop: '16px', maxWidth: '100%' }}><option value="">Select member...</option>{roster.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
              <button className="btn-glow btn-primary-neon" style={{ marginTop: '20px' }} onClick={() => setTab('roster')}>Go To Members Roster</button>
            </div>
          )}
        </div>
      )}

      {/* ----------------------------------------------------
         TRAINER VIEW - TAB 3: MEMBER PROGRESS MONITOR
      ---------------------------------------------------- */}
      {activeTab === 'progress' && (
        <div>
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Monitor Member Progress</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Select a member and review weight, calories, workout consistency, active goals and current programme in one dedicated progress workspace.</p>
          </div>

          <div className="progress-monitor-layout">
            <div className="glass-card progress-member-list">
              <div className="section-title-row"><div><h3>Member Directory</h3><p>Choose who you want to monitor.</p></div><Users size={22} className="neon-text-cyan"/></div>
              <div className="search-control progress-search"><Search size={16}/><input value={progressSearch} onChange={e => setProgressSearch(e.target.value)} placeholder="Search member..." /></div>
              <div className="progress-member-scroll">
                {roster.filter(m => !progressSearch.trim() || [m.name,m.email,m.phone].some(v => String(v||'').toLowerCase().includes(progressSearch.trim().toLowerCase()))).map(m => (
                  <button key={m.id} type="button" className={`progress-member-card ${progressMemberId === m.id ? 'selected' : ''}`} onClick={() => handleInspectProgress(m.id)}>
                    <img src={m.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(m.name)}`} alt="member" />
                    <div><strong>{m.name}</strong><span>{m.workoutPlan?.name || 'No workout plan'}</span></div>
                    <ArrowRight size={16}/>
                  </button>
                ))}
              </div>
            </div>

            <div className="progress-main-panel">
              {progressLoading ? (
                <div className="glass-card progress-empty-state" role="status"><BarChart3 size={52}/><h3>Loading member progress...</h3><p>Retrieving saved records.</p></div>
              ) : progressError ? (
                <div className="glass-card progress-empty-state" role="alert"><BarChart3 size={52}/><h3>Progress could not be loaded</h3><p>{progressError}</p><button className="btn-glow btn-outline-glass" onClick={() => handleInspectProgress(progressMemberId)}>Try Again</button></div>
              ) : !inspection ? (
                <div className="glass-card progress-empty-state">
                  <BarChart3 size={52}/><h3>Select a member to monitor</h3><p>Weight trends, workout activity, calorie data and goals will appear here.</p>
                </div>
              ) : (() => {
                const latestWeight = inspection.weightLogs?.length ? inspection.weightLogs[inspection.weightLogs.length - 1] : null;
                const firstWeight = inspection.weightLogs?.length ? inspection.weightLogs[0] : null;
                const weightChange = latestWeight && firstWeight ? (Number(latestWeight.weight) - Number(firstWeight.weight)).toFixed(1) : null;
                const totalWorkouts = inspection.workoutLogs?.length || 0;
                const activeGoalsCount = (inspection.goals || []).filter(g => g.status === 'active').length;
                const latestCalories = inspection.calorieLogs?.length ? inspection.calorieLogs[inspection.calorieLogs.length - 1] : null;
                return (
                  <>
                    <div className="profile-hero glass-panel progress-profile-hero">
                      <div className="profile-avatar-large"><img src={inspection.member.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(inspection.member.name)}`} alt="member" /></div>
                      <div style={{ flex:1 }}><div className="profile-kicker">MEMBER PROGRESS</div><h3 style={{fontSize:'1.6rem'}}>{inspection.member.name}</h3><p style={{color:'var(--text-secondary)'}}>{inspection.member.email || inspection.member.phone || 'No contact details'}</p></div>
                      <button className="btn-glow btn-primary-neon" onClick={() => { const m=roster.find(x=>x.id===inspection.member.id); if(m) startAssignment(m); }}><Dumbbell size={16}/> Assign Workout</button>
                    </div>

                    <div className="trainer-stat-grid">
                      <div className="glass-card trainer-stat"><TrendingDown size={22}/><div><span>Latest Weight</span><strong>{latestWeight ? `${latestWeight.weight} lbs` : '—'}</strong></div></div>
                      <div className="glass-card trainer-stat"><Activity size={22}/><div><span>Weight Change</span><strong>{weightChange !== null ? `${Number(weightChange)>0?'+':''}${weightChange} lbs` : '—'}</strong></div></div>
                      <div className="glass-card trainer-stat"><Dumbbell size={22}/><div><span>Workout Logs</span><strong>{totalWorkouts}</strong></div></div>
                      <div className="glass-card trainer-stat"><Target size={22}/><div><span>Active Goals</span><strong>{activeGoalsCount}</strong></div></div>
                    </div>

                    <div className="progress-data-grid">
                      <div className="glass-card progress-section">
                        <div className="section-title-row"><div><h3>Weight History</h3><p>Recorded body-weight progression.</p></div><TrendingDown size={20}/></div>
                        <div className="progress-log-list">{(inspection.weightLogs || []).length ? inspection.weightLogs.slice().reverse().map((l,i)=><div className="progress-log-row" key={`${l.date_logged}-${i}`}><span>{l.date_logged}</span><strong>{l.weight} lbs</strong></div>) : <p className="muted-empty">No weight logs available.</p>}</div>
                      </div>
                      <div className="glass-card progress-section">
                        <div className="section-title-row"><div><h3>Calorie Tracking</h3><p>Latest consumption and burn records.</p></div><Flame size={20}/></div>
                        {latestCalories && <div className="calorie-summary"><div><span>Consumed</span><strong>{latestCalories.calories_consumed || 0} kcal</strong></div><div><span>Burned</span><strong>{latestCalories.calories_burned || 0} kcal</strong></div></div>}
                        <div className="progress-log-list">{(inspection.calorieLogs || []).length ? inspection.calorieLogs.slice().reverse().map((l,i)=><div className="progress-log-row" key={`${l.date_logged}-${i}`}><span>{l.date_logged}</span><strong>{l.calories_burned || 0} burned</strong></div>) : <p className="muted-empty">No calorie logs available.</p>}</div>
                      </div>
                      <div className="glass-card progress-section">
                        <div className="section-title-row"><div><h3>Recent Workouts</h3><p>Completed exercises logged by the member.</p></div><Dumbbell size={20}/></div>
                        <div className="progress-log-list">{(inspection.workoutLogs || []).length ? inspection.workoutLogs.map(w=><div className="progress-workout-row" key={w.id}><div><strong>{w.exercise_name}</strong><span>{w.date_logged}</span></div><div>{w.sets_completed} × {w.reps_completed}<span>{w.weight_lifted || 0} lbs</span></div></div>) : <p className="muted-empty">No workout logs available.</p>}</div>
                      </div>
                      <div className="glass-card progress-section">
                        <div className="section-title-row"><div><h3>Fitness Goals</h3><p>Current and completed member goals.</p></div><Target size={20}/></div>
                        <div className="progress-log-list">{(inspection.goals || []).length ? inspection.goals.map(g=><div className="progress-goal-row" key={g.id}><div><strong>{String(g.type).replaceAll('_',' ')}</strong><span>Target: {g.target_value}</span></div><span className={`status-pill ${g.status==='active'?'active':''}`}>{g.status}</span></div>) : <p className="muted-empty">No fitness goals created.</p>}</div>
                      </div>
                    </div>

                    <div className="glass-card progress-section" style={{marginTop:'18px'}}>
                      <div className="section-title-row"><div><h3>Current Workout Programme</h3><p>Programme currently assigned to this member.</p></div><BookOpen size={20}/></div>
                      {inspection.activePlan ? <><h4 style={{margin:'14px 0 4px'}}>{inspection.activePlan.name}</h4><p style={{color:'var(--text-secondary)',fontSize:'.85rem'}}>{inspection.activePlan.description || 'No description'}</p><div className="assigned-exercise-grid">{(inspection.activePlan.exercises||[]).map(ex=><div className="glass-card" key={ex.id} style={{padding:'12px'}}><strong>{ex.exercise_name}</strong><span>{ex.sets} sets × {ex.reps} reps</span><small>{ex.day_of_week}</small></div>)}</div></> : <p className="muted-empty">No active workout programme assigned.</p>}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         TRAINER VIEW - TAB 4: PROFILE MANAGEMENT
      ---------------------------------------------------- */}
      {activeTab === 'profile' && (
        <div>
          <div style={{ marginBottom:'28px' }}><h2 style={{fontSize:'2.1rem'}}>Trainer Profile Management</h2><p style={{color:'var(--text-secondary)'}}>Manage your trainer identity, profile picture, contact information and login security.</p></div>
          <div className="profile-hero glass-panel">
            <div className="profile-avatar-large"><img src={trainerProfileForm.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(trainerProfileForm.name || 'Trainer')}`} alt="Trainer profile" /></div>
            <div style={{flex:1}}><div className="profile-kicker">PERSONAL TRAINER ACCOUNT</div><h3 style={{fontSize:'1.7rem',marginBottom:'5px'}}>{trainerProfileForm.name || 'Gym Trainer'}</h3><p style={{color:'var(--text-secondary)',marginBottom:'12px'}}>{trainerProfileForm.email || trainerProfileForm.phone || 'Add your contact information'}</p><div className="profile-badges"><span className="status-pill active"><ShieldCheck size={13}/> {user?.status || 'active'}</span><span className="status-pill"><Users size={13}/> {roster.length} Members</span><span className="status-pill"><Dumbbell size={13}/> {plannedMembers} Plans Assigned</span></div></div>
          </div>
          <div className="profile-management-grid">
            <form className="glass-card profile-form-card" onSubmit={handleTrainerProfileSave}>
              <div className="section-title-row"><div><h3>Trainer Information</h3><p>Update the details displayed across your trainer workspace.</p></div><User size={22} className="neon-text-cyan"/></div>
              <div className="form-grid">
                <label className="field-stack"><span>Full Name</span><input className="glass-input" value={trainerProfileForm.name} onChange={e=>setTrainerProfileForm({...trainerProfileForm,name:e.target.value})}/></label>
                <label className="field-stack"><span>Email Address</span><input type="email" className="glass-input" value={trainerProfileForm.email} onChange={e=>setTrainerProfileForm({...trainerProfileForm,email:e.target.value})}/></label>
                <label className="field-stack"><span>Phone Number</span><input className="glass-input" value={trainerProfileForm.phone} onChange={e=>setTrainerProfileForm({...trainerProfileForm,phone:e.target.value})}/></label>
                <div className="field-stack profile-photo-field"><span>Profile Picture</span><div className="profile-upload-row"><label className="btn-glow btn-outline-glass profile-upload-button"><Camera size={16}/> Choose Photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleTrainerPhotoSelect} hidden/></label>{trainerProfileForm.avatar_url && <button type="button" className="btn-glow btn-outline-glass" onClick={()=>setTrainerProfileForm({...trainerProfileForm,avatar_url:''})}><Trash size={15}/> Remove</button>}</div><small>JPG, PNG or WebP. Image is resized automatically.</small></div>
              </div>
              <button className="btn-glow btn-primary-neon" disabled={trainerProfileSaving}><Save size={16}/> {trainerProfileSaving?'Saving...':'Save Trainer Profile'}</button>
            </form>
            <form className="glass-card profile-form-card" onSubmit={handleTrainerPasswordChange}>
              <div className="section-title-row"><div><h3>Account Security</h3><p>Change your trainer login password.</p></div><Lock size={22} className="neon-text-purple"/></div>
              <label className="field-stack"><span>Current Password</span><input type="password" className="glass-input" value={trainerPasswordForm.currentPassword} onChange={e=>setTrainerPasswordForm({...trainerPasswordForm,currentPassword:e.target.value})}/></label>
              <label className="field-stack"><span>New Password</span><input type="password" className="glass-input" value={trainerPasswordForm.newPassword} onChange={e=>setTrainerPasswordForm({...trainerPasswordForm,newPassword:e.target.value})}/></label>
              <label className="field-stack"><span>Confirm New Password</span><input type="password" className="glass-input" value={trainerPasswordForm.confirmPassword} onChange={e=>setTrainerPasswordForm({...trainerPasswordForm,confirmPassword:e.target.value})}/></label>
              <button className="btn-glow btn-outline-glass"><Lock size={16}/> Change Password</button>
            </form>
          </div>
          <div className="glass-card profile-account-summary"><div><span>Trainer Status</span><strong>{user?.status || 'active'}</strong></div><div><span>Assigned Members</span><strong>{roster.length}</strong></div><div><span>Plans Assigned</span><strong>{plannedMembers}</strong></div><div><span>Weekly Visitors</span><strong>{recentMembers}</strong></div></div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ADMIN DASHBOARD VIEW
// ============================================================================
