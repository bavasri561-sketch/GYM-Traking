import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Dumbbell, CreditCard, Calendar, QrCode, TrendingDown, Target, Shield, Award, User, Users, Search, CheckCircle, RefreshCw, X, ShieldCheck, Flame, Plus, Trash, Sparkles, Camera, Copy, Lock, Save, Activity, Play, BrainCircuit, LineChart, TimerReset, CircleStop, ChevronRight, Zap, Trophy, Gauge, HeartPulse, Star } from 'lucide-react';
import { prepareProfilePhoto } from '../../utils/profilePhoto';
import MemberAppointmentsPanel from './modules/MemberAppointmentsPanel.jsx';

export default function MemberDashboardView({ activeTab, setTab, user, apiRequest, triggerToast, onProfileUpdated }) {
  const [metrics, setMetrics] = useState({ weightLogs: [], calorieLogs: [], workoutLogs: [], goals: [] });
  const [workoutPlan, setWorkoutPlan] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [qrDetails, setQrDetails] = useState({ qrSignature: '', activeMembership: null });
  const memberQrRef = useRef(null);

  // Purchase/Renew Plan Modal State
  const [plans, setPlans] = useState([]);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', avatar_url: user?.avatar_url || '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [ccNumber, setCcNumber] = useState('');
  const [ccExpiry, setCcExpiry] = useState('');
  const [ccCvv, setCcCvv] = useState('');
  const [paying, setPaying] = useState(false);

  // Quick exercise logging
  const [quickExName, setQuickExName] = useState('');
  const [quickSets, setQuickSets] = useState('');
  const [quickReps, setQuickReps] = useState('');
  const [quickWeight, setQuickWeight] = useState('');

  // Daily calorie/weight logs input
  const [dailyWeight, setDailyWeight] = useState('');
  const [dailyBurned, setDailyBurned] = useState('');
  const [dailyConsumed, setDailyConsumed] = useState('');

  // Goals Establish States
  const [goalType, setGoalType] = useState('weight');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState('');

  // Filters/Searches for Workout Log lists
  const [workoutSearch, setWorkoutSearch] = useState('');
  const [workoutDateFilter, setWorkoutDateFilter] = useState('');

  // Advanced smart fitness suite
  const [smartSession, setSmartSession] = useState(null);
  const [sessionEntries, setSessionEntries] = useState([]);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionElapsed, setSessionElapsed] = useState(0);
  const [fitnessProfile, setFitnessProfile] = useState({ primary_goal: 'general_fitness', fitness_level: 'beginner', preferred_days: 3, preferred_focus: 'Full body', experience_months: 0 });
  const [trainerRecommendations, setTrainerRecommendations] = useState([]);
  const [recommendationEngine, setRecommendationEngine] = useState('Pulse Match AI');
  const [smartAnalytics, setSmartAnalytics] = useState(null);

  useEffect(() => {
    setProfileForm({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', avatar_url: user?.avatar_url || '' });
  }, [user?.id, user?.name, user?.email, user?.phone, user?.avatar_url]);

  useEffect(() => {
    fetchDashboardData();
  }, [activeTab]);

  useEffect(() => {
    if (!smartSession || smartSession.status !== 'active') return;
    const tick = () => {
      const start = new Date(smartSession.started_at).getTime();
      setSessionElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [smartSession?.id, smartSession?.status, smartSession?.started_at]);

  // Render a bundled QR code for the member card (no external CDN required).
  useEffect(() => {
    if (activeTab !== 'qr' || !qrDetails.qrSignature || !memberQrRef.current) return;
    const host = memberQrRef.current;
    host.innerHTML = '';
    const canvas = document.createElement('canvas');
    host.appendChild(canvas);
    QRCode.toCanvas(canvas, qrDetails.qrSignature, { width: 190, margin: 1, errorCorrectionLevel: 'H' })
      .catch(() => { host.innerHTML = '<div style="padding:20px;color:#64748b">Unable to render QR code.</div>'; });
  }, [activeTab, qrDetails.qrSignature]);

  const fetchDashboardData = async () => {
    try {
      const metricsData = await apiRequest('/member/metrics');
      setMetrics(metricsData);
      
      const planData = await apiRequest('/member/workout-plan');
      setWorkoutPlan(planData.plan);
      setExercises(planData.exercises);

      const qrData = await apiRequest('/attendance/qr-details');
      setQrDetails(qrData);

      const planCatalog = await apiRequest('/memberships/plans');
      setPlans(planCatalog.plans);

      // Smart features are loaded independently so existing dashboard data stays compatible.
      try {
        const activeSessionData = await apiRequest('/smart-fitness/sessions/active');
        setSmartSession(activeSessionData.session);
        setSessionEntries(activeSessionData.entries || []);
        const profileData = await apiRequest('/smart-fitness/member/profile');
        if (profileData.profile) setFitnessProfile(profileData.profile);
        const matchData = await apiRequest('/smart-fitness/trainer-recommendations');
        setTrainerRecommendations(matchData.recommendations || []);
        setRecommendationEngine(matchData.engine || 'Pulse Match AI');
        const analyticsData = await apiRequest('/smart-fitness/analytics');
        setSmartAnalytics(analyticsData);
      } catch (smartErr) {
        console.warn('Smart fitness module is not ready yet:', smartErr.message);
      }
    } catch (err) {
      setMetrics({ weightLogs: [], calorieLogs: [], workoutLogs: [], goals: [] });
      setWorkoutPlan(null);
      setExercises([]);
      setQrDetails({ qrSignature: '', activeMembership: null });
      setPlans([]);
      triggerToast('Unable to load member dashboard data. Please confirm the backend is running.', 'error');
    }
  };

  const handleMemberPhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const avatar_url = await prepareProfilePhoto(file);
      setProfileForm(prev => ({ ...prev, avatar_url }));
      triggerToast('Photo selected. Click Save Profile Changes to store it.');
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) return triggerToast('Name is required.', 'error');
    setProfileSaving(true);
    try {
      const data = await apiRequest('/auth/profile', 'PUT', profileForm);
      triggerToast(data.message || 'Profile updated successfully.');
      if (onProfileUpdated) await onProfileUpdated();
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) return triggerToast('Complete the password fields.', 'error');
    if (passwordForm.newPassword.length < 6) return triggerToast('New password must be at least 6 characters.', 'error');
    if (passwordForm.newPassword !== passwordForm.confirmPassword) return triggerToast('New passwords do not match.', 'error');
    try {
      const data = await apiRequest('/auth/change-password', 'PUT', { currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
      triggerToast(data.message || 'Password changed successfully.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handlePurchaseMembership = async (e) => {
    e.preventDefault();
    if (!ccNumber || !ccExpiry || !ccCvv) return triggerToast('Please complete credit card fields.', 'error');
    
    setPaying(true);
    try {
      const data = await apiRequest('/memberships/purchase', 'POST', {
        planId: selectedPlan.id,
        paymentMethod: 'Credit Card',
        cardDetails: { ccNumber, ccExpiry, ccCvv }
      });
      if (data.success) {
        triggerToast('Membership purchased successfully! Receipt dispatched.');
        setPayModalOpen(false);
        fetchDashboardData();
      }
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setPaying(false);
    }
  };

  const handleLogWeight = async (e) => {
    e.preventDefault();
    if (!dailyWeight) return;
    try {
      await apiRequest('/member/weight-log', 'POST', { weight: parseFloat(dailyWeight) });
      triggerToast('Weight logged successfully!');
      setDailyWeight('');
      fetchDashboardData();
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleLogCalories = async (e) => {
    e.preventDefault();
    if (!dailyBurned && !dailyConsumed) return;
    try {
      await apiRequest('/member/calorie-log', 'POST', {
        caloriesConsumed: dailyConsumed ? parseInt(dailyConsumed) : undefined,
        caloriesBurned: dailyBurned ? parseInt(dailyBurned) : undefined
      });
      triggerToast('Calories updated!');
      setDailyBurned('');
      setDailyConsumed('');
      fetchDashboardData();
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleEstablishGoal = async (e) => {
    e.preventDefault();
    if (!goalTarget || !goalDate) return;
    try {
      await apiRequest('/member/goals', 'POST', {
        type: goalType,
        targetValue: parseFloat(goalTarget),
        targetDate: goalDate
      });
      triggerToast('Goal established successfully!');
      setGoalTarget('');
      setGoalDate('');
      fetchDashboardData();
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleQuickLogWorkout = async (e) => {
    e.preventDefault();
    if (!quickExName || !quickSets || !quickReps) return triggerToast('Please complete exercise name, sets and reps.', 'error');
    try {
      await apiRequest('/member/workout-log', 'POST', {
        exercise_name: quickExName,
        sets_completed: parseInt(quickSets),
        reps_completed: parseInt(quickReps),
        weight_lifted: quickWeight ? parseInt(quickWeight) : 0
      });
      triggerToast('Workout set successfully logged!');
      setQuickExName('');
      setQuickSets('');
      setQuickReps('');
      setQuickWeight('');
      fetchDashboardData();
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleRemoveGoal = async (id) => {
    try {
      await apiRequest(`/member/goals/${id}`, 'DELETE');
      triggerToast('Goal removed');
      fetchDashboardData();
    } catch (err) {}
  };

  const formatSessionTime = (seconds = 0) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const sec = seconds % 60;
    return [h, m, sec].map(v => String(v).padStart(2, '0')).join(':');
  };

  const handleStartSmartSession = async () => {
    setSessionBusy(true);
    try {
      const data = await apiRequest('/smart-fitness/sessions/start', 'POST', {});
      setSmartSession(data.session);
      setSessionEntries(data.entries || []);
      triggerToast(data.resumed ? 'Active workout session resumed.' : 'Smart workout session started!');
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setSessionBusy(false);
    }
  };

  const updateSessionEntryLocal = (id, field, value) => {
    setSessionEntries(prev => prev.map(entry => entry.id === id ? { ...entry, [field]: value } : entry));
  };

  const handleSaveSessionEntry = async (entry, markComplete = true) => {
    if (!smartSession) return;
    try {
      const completed_sets = parseInt(entry.completed_sets || entry.target_sets || 0);
      const completed_reps = parseInt(entry.completed_reps || entry.target_reps || 0);
      const weight_lifted = parseFloat(entry.weight_lifted || 0);
      await apiRequest(`/smart-fitness/sessions/${smartSession.id}/entries/${entry.id}`, 'PUT', { completed_sets, completed_reps, weight_lifted, completed: markComplete });
      setSessionEntries(prev => prev.map(x => x.id === entry.id ? { ...x, completed_sets, completed_reps, weight_lifted, completed: markComplete ? 1 : 0 } : x));
      const refreshed = await apiRequest('/smart-fitness/sessions/active');
      setSmartSession(refreshed.session);
      setSessionEntries(refreshed.entries || []);
      triggerToast(markComplete ? `${entry.exercise_name} completed!` : 'Exercise updated.');
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleFinishSmartSession = async () => {
    if (!smartSession) return;
    setSessionBusy(true);
    try {
      const data = await apiRequest(`/smart-fitness/sessions/${smartSession.id}/finish`, 'POST', {});
      triggerToast(`Session complete — ${data.summary.completion_percent}% plan finished!`);
      setSmartSession(null);
      setSessionEntries([]);
      setSessionElapsed(0);
      await fetchDashboardData();
      setTab('analytics');
    } catch (err) {
      triggerToast(err.message, 'error');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSaveFitnessProfile = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/smart-fitness/member/profile', 'PUT', fitnessProfile);
      const data = await apiRequest('/smart-fitness/trainer-recommendations');
      setTrainerRecommendations(data.recommendations || []);
      setRecommendationEngine(data.engine || 'Pulse Match AI');
      triggerToast('AI coach matches refreshed for your fitness profile.');
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleCopyMemberCode = async () => {
    try {
      await navigator.clipboard.writeText(qrDetails.qrSignature);
      triggerToast('Member card code copied.');
    } catch (err) {
      triggerToast('Could not copy automatically. Please copy the code shown below.', 'error');
    }
  };

  // EXCEL & PDF FRONTEND EXPORTER
  const handleExportReport = (format) => {
    const filename = `pulse_report_${user.name.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}`;
    
    // Prepare table CSV structure (Excel fallback) or JSON printable layout
    let headers = ['Date', 'Exercise Name', 'Sets', 'Reps', 'Weight (lbs)'];
    let rows = metrics.workoutLogs.map(w => [
      w.date_logged,
      w.exercise_name,
      w.sets_completed,
      w.reps_completed,
      w.weight_lifted
    ]);

    let content = headers.join(',') + '\n' + rows.map(r => r.join(',')).join('\n');

    if (format === 'excel') {
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.setAttribute('download', `${filename}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('Excel summary report exported successfully!');
    } else {
      // Custom beautiful PDF summary report structure printed in new window
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
        <head>
          <title>Pulse Gym | Workout Report - ${user.name}</title>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; padding: 40px; color: #1f2937; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f766e; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: bold; color: #0f172a; }
            .meta { font-size: 14px; color: #4b5563; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background: #f3f4f6; text-align: left; padding: 12px; font-weight: 600; font-size: 14px; border-bottom: 1px solid #d1d5db; }
            td { padding: 12px; font-size: 14px; border-bottom: 1px solid #e5e7eb; }
            .summary { margin-top: 40px; font-size: 12px; color: #9ca3af; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">PULSE GYM WORKOUT REPORT</div>
              <div class="meta">Member Name: <strong>${user.name}</strong></div>
              <div class="meta">Contact: ${user.email || user.phone}</div>
            </div>
            <div style="text-align: right;">
              <div>Report Date: ${new Date().toLocaleDateString()}</div>
              <div>Membership ID: PULSE_MEM_${user.id}</div>
            </div>
          </div>
          <h3>Logged Training History</h3>
          <table>
            <thead>
              <tr>
                ${headers.map(h => `<th>${h}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr>
                  ${r.map(col => `<td>${col}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="summary">Generated automatically via Pulse Gym Membership and Workout Tracking System. © 2026 Pulse Gym.</div>
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
      triggerToast('PDF formatted report generated successfully!');
    }
  };

  // Canvas drawing helper for charts
  const canvasRef1 = useRef(null);
  const canvasRef2 = useRef(null);

  useEffect(() => {
    if (activeTab === 'metrics' || activeTab === 'overview') {
      drawWeightChart();
      drawCalorieChart();
    }
  }, [metrics, activeTab]);

  const drawWeightChart = () => {
    const canvas = canvasRef1.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Clear and set sizes
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dLogs = metrics.weightLogs || [];
    if (dLogs.length === 0) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px sans-serif';
      ctx.fillText('No weight logs recorded yet', 50, 100);
      return;
    }

    // Drawing a simple progressive weight-loss grid
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(30, 40 + i * 35);
      ctx.lineTo(270, 40 + i * 35);
      ctx.stroke();
    }

    // Plot weights
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(15, 118, 110, 0.22)';
    ctx.beginPath();
    
    const widthStep = 240 / (dLogs.length > 1 ? dLogs.length - 1 : 1);
    
    // Find min and max weight
    const weights = dLogs.map(l => parseFloat(l.weight));
    const maxWeight = Math.max(...weights) + 5;
    const minWeight = Math.min(...weights) - 5;
    const weightRange = maxWeight - minWeight || 1;

    dLogs.forEach((l, idx) => {
      const x = 30 + idx * widthStep;
      // Normalize y height
      const y = 180 - ((l.weight - minWeight) / weightRange) * 120;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    
    // Draw dots
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#06b6d4';
    dLogs.forEach((l, idx) => {
      const x = 30 + idx * widthStep;
      const y = 180 - ((l.weight - minWeight) / weightRange) * 120;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  const drawCalorieChart = () => {
    const canvas = canvasRef2.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dLogs = metrics.calorieLogs || [];
    if (dLogs.length === 0) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px sans-serif';
      ctx.fillText('No calories tracking logged', 50, 100);
      return;
    }

    // Draw Consumed (purple) vs Burned (cyan) comparison bars
    const widthStep = 240 / dLogs.length;
    dLogs.forEach((l, idx) => {
      const x = 40 + idx * widthStep;
      
      // Consumed bar (max 4000 kcal scale)
      const hConsumed = (l.calories_consumed / 3000) * 120;
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(x, 160 - hConsumed, 10, hConsumed);
      
      // Burned bar
      const hBurned = (l.calories_burned / 3000) * 120;
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(x + 14, 160 - hBurned, 10, hBurned);
    });

    // Baseline axis
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(20, 160);
    ctx.lineTo(280, 160);
    ctx.stroke();
  };

  // Filtering workout logs
  const filteredWorkouts = metrics.workoutLogs.filter(w => {
    const matchSearch = w.exercise_name.toLowerCase().includes(workoutSearch.toLowerCase());
    const matchDate = workoutDateFilter ? w.date_logged === workoutDateFilter : true;
    return matchSearch && matchDate;
  });

  return (
    <div>
      {/* ----------------------------------------------------
         MEMBER VIEW - TAB 1: OVERVIEW
      ---------------------------------------------------- */}
      {activeTab === 'overview' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Welcome to Your Pulse Console, <span className="neon-text-purple">{user.name}</span></h2>
            <p style={{ color: 'var(--text-secondary)' }}>Track dynamic fitness achievements, log daily diets, and check-in to group training.</p>
          </div>

          {/* Quick Metrics Cards */}
          <div className="analytics-cards-row">
            <div className="glass-card metric-card">
              <div className="icon-box icon-box-purple">
                <Dumbbell size={22} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Membership Plan</span>
                <h4 style={{ fontSize: '1.2rem' }}>{qrDetails.activeMembership ? qrDetails.activeMembership.plan_name : 'No Active Membership'}</h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {qrDetails.activeMembership ? `Expires: ${qrDetails.activeMembership.end_date}` : 'Buy a package to activate gating'}
                </span>
              </div>
            </div>

            <div className="glass-card metric-card">
              <div className="icon-box icon-box-cyan">
                <TrendingDown size={22} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Body Weight</span>
                <h4 style={{ fontSize: '1.3rem' }}>
                  {metrics.weightLogs.length > 0 ? `${metrics.weightLogs[metrics.weightLogs.length - 1].weight} lbs` : 'No logs'}
                </h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--success)' }}>
                  {metrics.weightLogs.length > 1 ? `↓ ${Math.abs(metrics.weightLogs[metrics.weightLogs.length - 1].weight - metrics.weightLogs[0].weight).toFixed(1)} lbs overall` : 'First entry'}
                </span>
              </div>
            </div>

            <div className="glass-card metric-card">
              <div className="icon-box icon-box-purple">
                <Flame size={22} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Avg Daily Sweat</span>
                <h4 style={{ fontSize: '1.3rem' }}>
                  {metrics.calorieLogs.length > 0 
                    ? `${Math.floor(metrics.calorieLogs.reduce((acc, curr) => acc + curr.calories_burned, 0) / metrics.calorieLogs.length)} kcal`
                    : '0 kcal'
                  }
                </h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>From tracked exercises</span>
              </div>
            </div>
          </div>

          <MemberAppointmentsPanel key={`overview-appointments-${user.id}`} apiRequest={apiRequest}
            onViewAll={() => setTab('appointments')}/>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '30px', margin: '30px 0' }} className="form-grid">
            {/* Quick Logging Section */}
            <div className="glass-card">
              <h3 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Update Daily Body Indicators</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }} className="form-grid">
                <form onSubmit={handleLogWeight} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Current Weight (lbs)</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input 
                      type="number" 
                      step="0.1" 
                      placeholder="e.g. 180" 
                      className="glass-input" 
                      value={dailyWeight}
                      onChange={e => setDailyWeight(e.target.value)}
                      style={{ flex: 1 }} 
                    />
                    <button type="submit" className="btn-glow btn-primary-neon" style={{ padding: '10px 14px' }}><Plus size={16} /></button>
                  </div>
                </form>

                <form onSubmit={handleLogCalories} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Calories (Burned / Consumed)</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input 
                      type="number" 
                      placeholder="Burned" 
                      className="glass-input"
                      value={dailyBurned}
                      onChange={e => setDailyBurned(e.target.value)}
                      style={{ width: '45%' }} 
                    />
                    <input 
                      type="number" 
                      placeholder="Eaten" 
                      className="glass-input"
                      value={dailyConsumed}
                      onChange={e => setDailyConsumed(e.target.value)}
                      style={{ width: '45%' }} 
                    />
                    <button type="submit" className="btn-glow btn-secondary-neon" style={{ padding: '10px 14px' }}><Plus size={16} /></button>
                  </div>
                </form>
              </div>

              <div style={{ height: '1px', background: 'var(--glass-border)', margin: '24px 0' }} />

              <h3 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Active Fitness Targets</h3>
              {metrics.goals.length === 0 ? (
                <div style={{ padding: '20px', textAlignment: 'center', color: 'var(--text-muted)' }}>No target goals set. Establish one on the right!</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {metrics.goals.map(g => (
                    <div key={g.id} className="glass-card" style={{ padding: '12px', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Target size={16} className="neon-text-purple" />
                          <span style={{ fontWeight: '600', textTransform: 'capitalize', fontSize: '0.9rem' }}>{g.type.replace('_', ' ')} Target</span>
                        </div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          Target: <strong className="neon-text-cyan">{g.target_value}</strong> | Current: <strong>{g.current_value}</strong>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span className={`status-pill ${g.status === 'achieved' ? 'active' : 'pending'}`}>{g.status.toUpperCase()}</span>
                        <button onClick={() => handleRemoveGoal(g.id)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}><Trash size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Goals Establishent */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Establish A Goal</h3>
                <form onSubmit={handleEstablishGoal} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Goal Metric Type</label>
                    <select className="glass-input" value={goalType} onChange={e => setGoalType(e.target.value)} style={{ background: 'var(--bg-secondary)' }}>
                      <option value="weight">Body Weight Target (lbs)</option>
                      <option value="calories_burned">Daily Calories Burned (kcal)</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Target Value</label>
                    <input 
                      type="number" 
                      placeholder="e.g. 170 or 600" 
                      className="glass-input" 
                      value={goalTarget}
                      onChange={e => setGoalTarget(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Target Date</label>
                    <input 
                      type="date" 
                      className="glass-input" 
                      value={goalDate}
                      onChange={e => setGoalDate(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn-glow btn-primary-neon" style={{ width: '100%', marginTop: '10px' }}>
                    Save Target Goal
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         MEMBER VIEW - TAB 2: MY WORKOUTS (WORKOUT PLANNER)
      ---------------------------------------------------- */}
      {activeTab === 'appointments' && (
        <MemberAppointmentsPanel key={`all-appointments-${user.id}`} apiRequest={apiRequest} mode="full"/>
      )}

      {activeTab === 'workouts' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }} className="form-grid">
            <div>
              <h2 style={{ fontSize: '2.1rem' }}>Your Training Program</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Execute exercises customized for you by our certified gym coaching team.</p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn-glow btn-outline-glass" onClick={() => handleExportReport('pdf')}>Export PDF Report</button>
              <button className="btn-glow btn-outline-glass" onClick={() => handleExportReport('excel')}>Export Excel CSV</button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px' }} className="form-grid">
            {/* Active Training Routine Card */}
            <div className="glass-card">
              {workoutPlan ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--glass-border)', paddingBottom: '14px', marginBottom: '14px' }}>
                    <div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--accent-secondary)', fontWeight: 'bold' }}>ACTIVE PLAN</span>
                      <h3 style={{ fontSize: '1.5rem', marginTop: '2px' }}>{workoutPlan.name}</h3>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Trainer: <strong>{workoutPlan.trainer_name}</strong></p>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '20px', fontStyle: 'italic' }}>"{workoutPlan.description}"</p>

                  <h4 style={{ marginBottom: '12px', fontSize: '1.1rem' }}>Exercise Routines Schedule</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {exercises.map(ex => (
                      <div key={ex.id} className="glass-card" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.01)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '0.95rem' }}>{ex.exercise_name}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {ex.sets} Sets x {ex.reps} Reps | <span className="neon-text-cyan">{ex.weight_lbs} lbs</span>
                          </div>
                          {ex.notes && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', fontStyle: 'italic' }}>Note: {ex.notes}</div>}
                        </div>
                        <span className="status-pill active" style={{ fontSize: '0.7rem' }}>{ex.day_of_week}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ padding: '40px', textAlignment: 'center', color: 'var(--text-muted)' }}>
                  <Dumbbell size={40} style={{ opacity: 0.3, marginBottom: '14px' }} />
                  <h4>No active plan assigned by trainer.</h4>
                  <p style={{ fontSize: '0.85rem', marginTop: '6px' }}>Ask your assigned trainer to create a customized workout programme for you.</p>
                </div>
              )}
            </div>

            {/* Quick Set Logger */}
            <div className="glass-card" style={{ height: 'fit-content' }}>
              <h3 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Record Workout Milestone</h3>
              <form onSubmit={handleQuickLogWorkout} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Exercise Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Incline Dumbbell Press" 
                    className="glass-input"
                    value={quickExName}
                    onChange={e => setQuickExName(e.target.value)}
                  />
                </div>
                <div className="form-grid">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Sets Logged</label>
                    <input 
                      type="number" 
                      placeholder="e.g. 4" 
                      className="glass-input" 
                      value={quickSets}
                      onChange={e => setQuickSets(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Reps Completed</label>
                    <input 
                      type="number" 
                      placeholder="e.g. 10" 
                      className="glass-input" 
                      value={quickReps}
                      onChange={e => setQuickReps(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Weight Lifted (lbs)</label>
                  <input 
                    type="number" 
                    placeholder="e.g. 50" 
                    className="glass-input" 
                    value={quickWeight}
                    onChange={e => setQuickWeight(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-glow btn-primary-neon" style={{ width: '100%', marginTop: '10px' }}>
                  Save Completed Set
                </button>
              </form>
            </div>
          </div>

          {/* Workout Logs List */}
          <div className="glass-card" style={{ marginTop: '30px' }}>
            <h3 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Exercise Completed History</h3>
            
            {/* Searching Filters */}
            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }} className="form-grid">
              <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  placeholder="Search exercise..." 
                  className="glass-input" 
                  value={workoutSearch}
                  onChange={e => setWorkoutSearch(e.target.value)}
                  style={{ paddingLeft: '38px', width: '100%' }} 
                />
              </div>
              <input 
                type="date" 
                className="glass-input"
                value={workoutDateFilter}
                onChange={e => setWorkoutDateFilter(e.target.value)} 
              />
            </div>

            {filteredWorkouts.length === 0 ? (
              <div style={{ padding: '20px', textAlignment: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No exercise logs match criteria. Keep pushing!</div>
            ) : (
              <div className="table-wrapper">
                <table className="glass-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Exercise Name</th>
                      <th>Sets Completed</th>
                      <th>Reps Completed</th>
                      <th>Weight Lifted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkouts.map(w => (
                      <tr key={w.id}>
                        <td>{w.date_logged}</td>
                        <td style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>{w.exercise_name}</td>
                        <td>{w.sets_completed} Sets</td>
                        <td>{w.reps_completed} Reps</td>
                        <td><span className="neon-text-cyan">{w.weight_lifted} lbs</span></td>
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
         MEMBER VIEW - SMART WORKOUT SESSION
      ---------------------------------------------------- */}
      {activeTab === 'smart-session' && (
        <div className="smart-page">
          <div className="smart-page-header">
            <div><span className="smart-eyebrow"><Zap size={14}/> LIVE TRAINING MODE</span><h2>Smart Workout Session</h2><p>Follow your trainer plan exercise-by-exercise, log performance, and sync the completed session into analytics automatically.</p></div>
            <div className="smart-live-chip"><span className={smartSession ? 'live-dot' : 'idle-dot'}></span>{smartSession ? 'Session Live' : 'Ready to Train'}</div>
          </div>

          {!smartSession ? (
            <div className="smart-session-launch glass-card">
              <div className="launch-orb"><Play size={34}/></div>
              <span className="smart-eyebrow">TODAY'S PROGRAM</span>
              <h3>{workoutPlan?.name || 'No active program assigned'}</h3>
              <p>{workoutPlan ? `${exercises.length} exercises • Coach ${workoutPlan.trainer_name}` : 'Ask your trainer to assign a workout programme before starting a smart session.'}</p>
              <div className="launch-metrics">
                <div><Dumbbell size={18}/><strong>{exercises.length}</strong><span>Exercises</span></div>
                <div><TimerReset size={18}/><strong>Live</strong><span>Session timer</span></div>
                <div><LineChart size={18}/><strong>Auto</strong><span>Progress sync</span></div>
              </div>
              <button className="btn-glow btn-primary-neon smart-start-btn" onClick={handleStartSmartSession} disabled={!workoutPlan || sessionBusy}><Play size={18}/>{sessionBusy ? 'Starting...' : 'Start Workout Session'}</button>
            </div>
          ) : (
            <>
              <div className="session-command glass-card">
                <div><span className="smart-eyebrow">ACTIVE SESSION</span><h3>{smartSession.plan_name || workoutPlan?.name || 'Training Session'}</h3></div>
                <div className="session-timer"><TimerReset size={20}/><strong>{formatSessionTime(sessionElapsed)}</strong><span>Elapsed</span></div>
                <div className="session-ring" style={{'--progress': `${smartSession.completion_percent || 0}%`}}><strong>{smartSession.completion_percent || 0}%</strong><span>Complete</span></div>
                <button className="btn-glow btn-outline-glass" onClick={handleFinishSmartSession} disabled={sessionBusy}><CircleStop size={17}/> Finish Session</button>
              </div>

              <div className="session-exercise-list">
                {sessionEntries.map((entry, index) => {
                  const done = Number(entry.completed) === 1;
                  return <div className={`session-exercise-card glass-card ${done ? 'done' : ''}`} key={entry.id}>
                    <div className="exercise-index">{done ? <CheckCircle size={18}/> : String(index + 1).padStart(2,'0')}</div>
                    <div className="exercise-main"><span className="smart-eyebrow">EXERCISE {index + 1}</span><h3>{entry.exercise_name}</h3><p>Target: {entry.target_sets} sets × {entry.target_reps} reps</p></div>
                    <label><span>Sets</span><input className="glass-input mini-input" type="number" min="0" value={entry.completed_sets || ''} placeholder={entry.target_sets} disabled={done} onChange={e=>updateSessionEntryLocal(entry.id,'completed_sets',e.target.value)}/></label>
                    <label><span>Reps</span><input className="glass-input mini-input" type="number" min="0" value={entry.completed_reps || ''} placeholder={entry.target_reps} disabled={done} onChange={e=>updateSessionEntryLocal(entry.id,'completed_reps',e.target.value)}/></label>
                    <label><span>Weight (lbs)</span><input className="glass-input mini-input" type="number" min="0" value={entry.weight_lifted ?? ''} disabled={done} onChange={e=>updateSessionEntryLocal(entry.id,'weight_lifted',e.target.value)}/></label>
                    <button className={`session-complete-btn ${done ? 'done' : ''}`} onClick={()=>handleSaveSessionEntry(entry,!done)}>{done ? <><CheckCircle size={17}/> Completed</> : <>Complete <ChevronRight size={17}/></>}</button>
                  </div>
                })}
              </div>
              <div className="session-bottom-bar glass-panel"><div><Activity size={18}/><span>Total volume</span><strong>{Math.round(Number(smartSession.total_volume || 0)).toLocaleString()} lbs</strong></div><div><CheckCircle size={18}/><span>Completed</span><strong>{sessionEntries.filter(x=>Number(x.completed)===1).length}/{sessionEntries.length}</strong></div><button className="btn-glow btn-primary-neon" onClick={handleFinishSmartSession} disabled={sessionBusy}>Finish & Sync Progress</button></div>
            </>
          )}
        </div>
      )}

      {/* ----------------------------------------------------
         MEMBER VIEW - AI ASSISTED TRAINER RECOMMENDATION
      ---------------------------------------------------- */}
      {activeTab === 'coach-match' && (
        <div className="smart-page">
          <div className="smart-page-header"><div><span className="smart-eyebrow"><BrainCircuit size={14}/> PULSE INTELLIGENCE</span><h2>AI-assisted Trainer Match</h2><p>Fine-tune your fitness profile and get explainable trainer recommendations based on goals, specialties, experience and coach availability.</p></div><div className="ai-engine-pill"><Sparkles size={16}/>{recommendationEngine}</div></div>
          <div className="coach-match-layout">
            <form className="glass-card fitness-profile-panel" onSubmit={handleSaveFitnessProfile}>
              <div className="section-title-row"><div><h3>Your Fitness DNA</h3><p>Used only to personalize coach matching.</p></div><BrainCircuit size={22}/></div>
              <label className="field-stack"><span>Primary Goal</span><select className="glass-input" value={fitnessProfile.primary_goal} onChange={e=>setFitnessProfile({...fitnessProfile,primary_goal:e.target.value})}><option value="general_fitness">General Fitness</option><option value="fat_loss">Fat Loss</option><option value="muscle_gain">Muscle Gain</option><option value="strength">Strength</option><option value="endurance">Endurance</option><option value="mobility">Mobility</option></select></label>
              <label className="field-stack"><span>Fitness Level</span><select className="glass-input" value={fitnessProfile.fitness_level} onChange={e=>setFitnessProfile({...fitnessProfile,fitness_level:e.target.value})}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
              <div className="profile-duo"><label className="field-stack"><span>Training Days / Week</span><input className="glass-input" type="number" min="1" max="7" value={fitnessProfile.preferred_days} onChange={e=>setFitnessProfile({...fitnessProfile,preferred_days:e.target.value})}/></label><label className="field-stack"><span>Experience (months)</span><input className="glass-input" type="number" min="0" value={fitnessProfile.experience_months} onChange={e=>setFitnessProfile({...fitnessProfile,experience_months:e.target.value})}/></label></div>
              <label className="field-stack"><span>Preferred Focus</span><input className="glass-input" value={fitnessProfile.preferred_focus || ''} placeholder="e.g. Full body, lower body, conditioning" onChange={e=>setFitnessProfile({...fitnessProfile,preferred_focus:e.target.value})}/></label>
              <button className="btn-glow btn-primary-neon"><Sparkles size={17}/> Recalculate My Matches</button>
            </form>
            <div className="coach-results">
              <div className="coach-results-head"><div><h3>Best Matches</h3><p>Ranked for your current profile.</p></div><span>{trainerRecommendations.length} coaches found</span></div>
              {trainerRecommendations.length ? trainerRecommendations.map((coach,index)=><div className={`coach-match-card glass-card ${index===0?'top-match':''}`} key={coach.id}>
                {index===0 && <div className="best-match-ribbon"><Trophy size={13}/> BEST MATCH</div>}
                <img src={coach.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(coach.name)}`} alt={coach.name}/>
                <div className="coach-info"><div className="coach-title"><div><h3>{coach.name}</h3><span>{coach.experience_years} years coaching experience</span></div><div className="match-score"><strong>{coach.match_score}%</strong><span>match</span></div></div><div className="coach-tags">{(coach.specialties||[]).slice(0,4).map(tag=><span key={tag}>{tag}</span>)}</div><p className="match-reason"><BrainCircuit size={15}/>{coach.match_reason}</p><div className="coach-meta"><span><Star size={15}/> {Number(coach.rating).toFixed(1)} rating</span><span><Users size={15}/> {coach.workload}/{coach.max_clients} clients</span><span><Gauge size={15}/> {Math.max(0,coach.max_clients-coach.workload)} spots open</span></div></div>
              </div>) : <div className="glass-card muted-empty">No active trainers are currently available for matching.</div>}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         MEMBER VIEW - SMART PROGRESS ANALYTICS
      ---------------------------------------------------- */}
      {activeTab === 'analytics' && (
        <div className="smart-page">
          <div className="smart-page-header"><div><span className="smart-eyebrow"><LineChart size={14}/> PERFORMANCE INTELLIGENCE</span><h2>Progress Analytics</h2><p>A clearer view of consistency, workout quality, strength progression and goal momentum.</p></div><button className="btn-glow btn-outline-glass" onClick={fetchDashboardData}><RefreshCw size={16}/> Refresh Insights</button></div>
          {smartAnalytics ? <>
            <div className="analytics-hero glass-card"><div className="performance-score"><div className="score-orb"><strong>{smartAnalytics.summary.performance_score}</strong><span>/100</span></div><div><span className="smart-eyebrow">PULSE PERFORMANCE SCORE</span><h3>{smartAnalytics.summary.performance_score >= 80 ? 'Excellent momentum' : smartAnalytics.summary.performance_score >= 60 ? 'Strong foundation' : 'Building consistency'}</h3><p>{smartAnalytics.insight}</p></div></div><div className="analytics-hero-stats"><div><strong>{smartAnalytics.summary.consistency_score}%</strong><span>Consistency</span></div><div><strong>{smartAnalytics.summary.avg_session_completion}%</strong><span>Avg completion</span></div><div><strong>{smartAnalytics.summary.gym_visits_30d}</strong><span>Visits / 30d</span></div></div></div>
            <div className="analytics-kpi-grid"><div className="analytics-kpi glass-card"><Activity size={20}/><span>Training Volume</span><strong>{Number(smartAnalytics.summary.total_session_volume||0).toLocaleString()}</strong><small>lbs tracked in smart sessions</small></div><div className="analytics-kpi glass-card"><Calendar size={20}/><span>Workout Days</span><strong>{smartAnalytics.summary.workout_days_30d}</strong><small>active days in last 30 days</small></div><div className="analytics-kpi glass-card"><TrendingDown size={20}/><span>Weight Change</span><strong>{smartAnalytics.summary.weight_change > 0 ? '+' : ''}{smartAnalytics.summary.weight_change} lbs</strong><small>tracked trend</small></div><div className="analytics-kpi glass-card"><Target size={20}/><span>Goal Completion</span><strong>{smartAnalytics.summary.goal_completion}%</strong><small>fitness goals achieved</small></div></div>
            <div className="analytics-detail-grid">
              <div className="glass-card analytics-panel"><div className="section-title-row"><div><h3>Strength Progression</h3><p>Change from your first to latest logged working weight.</p></div><Trophy size={20}/></div>{smartAnalytics.strength?.length ? smartAnalytics.strength.map(item=><div className="strength-row" key={item.exercise}><div><strong>{item.exercise}</strong><span>{item.first_weight} → {item.latest_weight} lbs</span></div><div className="strength-progress-track"><span style={{width:`${Math.max(4,Math.min(100,50+item.improvement_percent))}%`}}></span></div><b className={item.improvement_percent>=0?'positive':'negative'}>{item.improvement_percent>=0?'+':''}{item.improvement_percent}%</b></div>) : <p className="muted-empty">Complete workouts to unlock strength progression.</p>}</div>
              <div className="glass-card analytics-panel"><div className="section-title-row"><div><h3>Recent Smart Sessions</h3><p>Completion and training volume history.</p></div><HeartPulse size={20}/></div>{smartAnalytics.sessions?.length ? smartAnalytics.sessions.map(session=><div className="recent-session-row" key={session.id}><div className="session-mini-icon"><Dumbbell size={16}/></div><div><strong>{new Date(session.completed_at).toLocaleDateString()}</strong><span>{Math.round((session.duration_seconds||0)/60)} min • {Number(session.total_volume||0).toLocaleString()} lbs</span></div><div className="mini-completion"><strong>{session.completion_percent}%</strong><span>complete</span></div></div>) : <p className="muted-empty">Your completed smart sessions will appear here.</p>}</div>
            </div>
          </> : <div className="glass-card smart-loading"><RefreshCw size={24}/><h3>Analytics is getting ready</h3><p>Complete a smart workout session or refresh this page to generate your performance insights.</p></div>}
        </div>
      )}

      {/* ----------------------------------------------------
         MEMBER VIEW - TAB 3: FITNESS METRICS (ANALYTICS GRAPHS)
      ---------------------------------------------------- */}
      {activeTab === 'metrics' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Personal Progress Tracker</h2>
            <p style={{ color: 'var(--text-secondary)' }}>View real-time high-fidelity progressive graphs of weight fluctuations and calorie expenditures.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }} className="form-grid">
            {/* Weight Progression Card */}
            <div className="glass-card">
              <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Body Weight Trend (lbs)</h3>
              <div className="canvas-holder">
                <canvas ref={canvasRef1} width="300" height="200" style={{ maxWidth: '100%' }}></canvas>
              </div>
            </div>

            {/* Calorie Consumed/Burned Comparison Card */}
            <div className="glass-card">
              <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Daily Calories (Consumed vs Burned)</h3>
              <div className="canvas-holder">
                <canvas ref={canvasRef2} width="300" height="200" style={{ maxWidth: '100%' }}></canvas>
              </div>
              <div style={{ display: 'flex', justify: 'center', gap: '20px', marginTop: '10px', fontSize: '0.8rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><span style={{ width: '12px', height: '12px', background: '#0f766e', borderRadius: '2px' }}></span> Consumed (Eaten)</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><span style={{ width: '12px', height: '12px', background: '#06b6d4', borderRadius: '2px' }}></span> Burned (Active)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         MEMBER VIEW - TAB 4: GYM CARD QR CODE SCANNERS
      ---------------------------------------------------- */}
      {activeTab === 'qr' && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', padding: '40px' }}>
            <div style={{ textAlign: 'center', marginBottom: '30px' }}>
              <h2 style={{ fontSize: '1.8rem', marginBottom: '6px' }}>Your Gate Pass</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Scan this QR code at the gym gates to check-in/out automatically.</p>
            </div>

            <div className="scanner-container">
              <div className="member-qr-card">
                <div ref={memberQrRef} className="member-qr-code">
                  {!qrDetails.qrSignature && <QrCode size={120} style={{ color: '#111827', opacity: 0.45 }} />}
                </div>
                <span className="member-card-signature">{qrDetails.qrSignature || 'No Signature'}</span>
              </div>

              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="glass-card" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--glass-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                    <span>Membership Status:</span>
                    <span className={`status-pill ${qrDetails.activeMembership ? 'active' : 'expired'}`}>
                      {qrDetails.activeMembership ? 'ACTIVE' : 'EXPIRED / NO PLAN'}
                    </span>
                  </div>
                  {qrDetails.activeMembership && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '8px', textAlign: 'left' }}>
                      Plan: <strong>{qrDetails.activeMembership.plan_name}</strong> | Expires: <strong>{qrDetails.activeMembership.end_date}</strong>
                    </div>
                  )}
                </div>

                {qrDetails.activeMembership ? (
                  <>
                    <button onClick={handleCopyMemberCode} className="btn-glow btn-primary-neon" style={{ width: '100%' }}>
                      <Copy size={17} /> Copy Member Card Code
                    </button>
                    <p style={{ margin: 0, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      Show this QR to the Admin Attendance Scanner camera for check-in / check-out.
                    </p>
                  </>
                ) : (
                  <button onClick={() => setTab('payments')} className="btn-glow btn-secondary-neon" style={{ width: '100%' }}>
                    Activate Plan to Enable Gate Card
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         MEMBER VIEW - TAB 5: MEMBERSHIP PURCHASES / PAYMENTS
      ---------------------------------------------------- */}
      {activeTab === 'payments' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Premium Packages Catalog</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Select from our premium plans. Fast simulated checkouts require no real financial info.</p>
          </div>

          <div className="landing-plan-grid" style={{ padding: 0 }}>
            {plans.map((p, idx) => (
              <div key={p.id} className="glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ color: 'var(--accent-secondary)', fontWeight: 'bold', fontSize: '0.8rem' }}>PLAN PACKAGE</span>
                  <h3 style={{ fontSize: '1.5rem', margin: '4px 0 10px 0' }}>{p.name}</h3>
                  <div style={{ fontSize: '2rem', fontWeight: '800', fontFamily: 'var(--font-display)' }}>LKR {Number(p.price).toLocaleString('en-LK')}</div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Valid for {p.duration_months} Months</span>

                  <div style={{ height: '1px', background: 'var(--glass-border)', margin: '16px 0' }} />
                  <ul className="feature-list">
                    {p.features && p.features.map((f, i) => (
                      <li key={i}><CheckCircle size={14} className="neon-text-purple" /> {f}</li>
                    ))}
                  </ul>
                </div>

                <button 
                  className="btn-glow btn-primary-neon" 
                  style={{ width: '100%', marginTop: '20px' }} 
                  onClick={() => {
                    setSelectedPlan(p);
                    setPayModalOpen(true);
                  }}
                >
                  Purchase Access
                </button>
              </div>
            ))}
          </div>

          {/* Interactive Simulated Payment Modal Overlay */}
          {payModalOpen && selectedPlan && (
            <div style={{
              position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', 
              background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', zIndex: 1000,
              display: 'flex', justifyContent: 'center', alignItems: 'center'
            }}>
              <div className="glass-panel" style={{ width: '90%', maxWidth: '1000px', padding: '40px', position: 'relative' }}>
                <button 
                  onClick={() => setPayModalOpen(false)} 
                  style={{ position: 'absolute', top: '50px', right: '20px', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>

                <div style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '14px', marginBottom: '24px' }}>
                  <h3 style={{ fontSize: '1.5rem' }}>Secure Checkout Simulator</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Review plan details and enter billing inputs to verify access.</p>
                </div>

                <div className="checkout-modal-container">
                  {/* Visual Credit Card Preview */}
                  <div className="credit-card-wireframe">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: "20px"
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: "1.1rem",
                            fontWeight: "900",
                            color: "#ffffff",
                            letterSpacing: "3px",
                            lineHeight: "1"
                          }}
                        >
                          PULSE
                        </div>

                        <div
                          style={{
                            fontSize: "0.7rem",
                            color: "#B266FF",
                            fontWeight: "700",
                            letterSpacing: "2px",
                            marginTop: "6px"
                          }}
                        >
                          VIP MEMBER
                        </div>
                      </div>

                      <div
                        style={{
                          width: "30px",
                          height: "30px",
                          borderRadius: "50%",
                          background:
                            "linear-gradient(135deg,#8A2BE2,#C056FF,#7C3AED)",
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          boxShadow: "0 0 25px rgba(168,85,247,.6)"
                        }}
                      >
                        <Dumbbell size={26} color="#fff" />
                      </div>
                    </div>
                    <div
                      style={{
                        marginTop: "8px",
                        marginBottom: "8px",
                        fontSize: "1.25rem",
                        letterSpacing: "4px",
                        fontWeight: "700",
                        color: "#ffffff",
                        fontFamily: "monospace"
                      }}
                    >
                      {ccNumber
                        ? ccNumber.replace(/(\d{4})/g, "$1 ").trim()
                        : "•••• •••• •••• ••••"}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-end"
                      }}
                    >
                      <div>
                        <div
                          style={{
                            color: "#9CA3AF",
                            fontSize: "10px",
                            letterSpacing: "2px"
                          }}
                        >
                          CARD HOLDER
                        </div>

                        <div
                          style={{
                            color: 'var(--text-primary)',
                            fontWeight: "700",
                            marginTop: "4px"
                          }}
                        >
                          {user.name.toUpperCase()}
                        </div>
                      </div>

                      <div>
                        <div
                          style={{
                            color: "#9CA3AF",
                            fontSize: "10px",
                            letterSpacing: "2px"
                          }}
                        >
                          VALID THRU
                        </div>

                        <div
                          style={{
                            color: 'var(--text-primary)',
                            fontWeight: "700",
                            marginTop: "4px"
                          }}
                        >
                          {ccExpiry || "MM/YY"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Payment form */}
                  <form onSubmit={handlePurchaseMembership} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span>Selected Plan:</span>
                      <strong>{selectedPlan.name}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '10px' }}>
                      <span>Total Amount:</span>
                      <strong className="neon-text-purple">LKR {Number(selectedPlan.price).toLocaleString('en-LK')}</strong>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Credit Card Number</label>
                      <input 
                        type="text" 
                        maxLength="16" 
                        placeholder="4111 2222 3333 4444" 
                        className="glass-input" 
                        value={ccNumber}
                        onChange={e => setCcNumber(e.target.value.replace(/\D/g, ''))}
                      />
                    </div>

                    <div className="form-grid">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Expiry</label>
                        <input 
                          type="text" 
                          maxLength="5" 
                          placeholder="MM/YY" 
                          className="glass-input" 
                          value={ccExpiry}
                          onChange={e => setCcExpiry(e.target.value)}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>CVV</label>
                        <input 
                          type="password" 
                          maxLength="3" 
                          placeholder="123" 
                          className="glass-input" 
                          value={ccCvv}
                          onChange={e => setCcCvv(e.target.value.replace(/\D/g, ''))}
                        />
                      </div>
                    </div>

                    <button type="submit" className="btn-glow btn-primary-neon" disabled={paying} style={{ width: '100%', marginTop: '10px' }}>
                      {paying ? 'Processing Simulator...' : `Authorize Mock Payment of LKR ${Number(selectedPlan.price).toLocaleString('en-LK')}`}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      )}


      {activeTab === 'profile' && (
        <div>
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Profile Management</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Manage your personal details, profile image, contact information, account security and membership identity.</p>
          </div>

          <div className="profile-hero glass-panel">
            <div className="profile-avatar-large">
              <img src={profileForm.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profileForm.name || 'Member')}`} alt="Member profile" />
            </div>
            <div style={{ flex: 1 }}>
              <div className="profile-kicker">MEMBER ACCOUNT</div>
              <h3 style={{ fontSize: '1.7rem', marginBottom: '5px' }}>{profileForm.name || 'Gym Member'}</h3>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>{profileForm.email || profileForm.phone || 'Add your contact information'}</p>
              <div className="profile-badges">
                <span className="status-pill active"><ShieldCheck size={13}/> {user.status || 'active'}</span>
                <span className="status-pill"><CreditCard size={13}/> Member ID #{String(user.id).padStart(5, '0')}</span>
                {qrDetails.activeMembership?.plan_name && <span className="status-pill"><Award size={13}/> {qrDetails.activeMembership.plan_name}</span>}
              </div>
            </div>
          </div>

          <div className="profile-management-grid">
            <form className="glass-card profile-form-card" onSubmit={handleProfileSave}>
              <div className="section-title-row"><div><h3>Personal Information</h3><p>Keep your gym account details up to date.</p></div><User size={22} className="neon-text-cyan"/></div>
              <div className="form-grid">
                <label className="field-stack"><span>Full Name</span><input className="glass-input" value={profileForm.name} onChange={e => setProfileForm({...profileForm, name:e.target.value})} /></label>
                <label className="field-stack"><span>Email Address</span><input type="email" className="glass-input" value={profileForm.email} onChange={e => setProfileForm({...profileForm, email:e.target.value})} /></label>
                <label className="field-stack"><span>Phone Number</span><input className="glass-input" value={profileForm.phone} onChange={e => setProfileForm({...profileForm, phone:e.target.value})} /></label>
                <div className="field-stack profile-photo-field">
                  <span>Profile Picture</span>
                  <div className="profile-upload-row">
                    <label className="btn-glow btn-outline-glass profile-upload-button">
                      <Camera size={16}/> Choose Photo
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleMemberPhotoSelect} hidden />
                    </label>
                    {profileForm.avatar_url && <button type="button" className="btn-glow btn-outline-glass" onClick={() => setProfileForm({...profileForm, avatar_url:''})}><Trash size={15}/> Remove</button>}
                  </div>
                  <small>JPG, PNG or WebP. The image is resized automatically before saving.</small>
                </div>
              </div>
              <button className="btn-glow btn-primary-neon" disabled={profileSaving}><Save size={16}/> {profileSaving ? 'Saving...' : 'Save Profile Changes'}</button>
            </form>

            <form className="glass-card profile-form-card" onSubmit={handlePasswordChange}>
              <div className="section-title-row"><div><h3>Account Security</h3><p>Update your login password securely.</p></div><Lock size={22} className="neon-text-purple"/></div>
              <label className="field-stack"><span>Current Password</span><input type="password" className="glass-input" value={passwordForm.currentPassword} onChange={e => setPasswordForm({...passwordForm,currentPassword:e.target.value})} /></label>
              <label className="field-stack"><span>New Password</span><input type="password" className="glass-input" value={passwordForm.newPassword} onChange={e => setPasswordForm({...passwordForm,newPassword:e.target.value})} /></label>
              <label className="field-stack"><span>Confirm New Password</span><input type="password" className="glass-input" value={passwordForm.confirmPassword} onChange={e => setPasswordForm({...passwordForm,confirmPassword:e.target.value})} /></label>
              <button className="btn-glow btn-outline-glass"><Lock size={16}/> Change Password</button>
            </form>
          </div>

          <div className="glass-card profile-account-summary">
            <div><span>Account Status</span><strong>{user.status || 'active'}</strong></div>
            <div><span>Membership Plan</span><strong>{qrDetails.activeMembership?.plan_name || 'No active plan'}</strong></div>
            <div><span>Valid Until</span><strong>{qrDetails.activeMembership?.end_date || '—'}</strong></div>
            <div><span>QR Identity</span><strong>{qrDetails.qrSignature ? 'Ready to scan' : 'Unavailable'}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TRAINER DASHBOARD VIEW
// ============================================================================
