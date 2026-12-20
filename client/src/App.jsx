import React, { useState, useEffect, useCallback } from 'react';
import { CalendarDays, Dumbbell, CreditCard, QrCode, TrendingDown, Bell, LogOut, Shield, Award, User, Users, CheckCircle, ShieldAlert, FileText, BarChart3, Settings, Play, BrainCircuit, LineChart } from 'lucide-react';
import { API_BASE } from './config/api';
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import AdminLoginPage from './pages/public/AdminLoginPage';
import RegisterPage from './pages/public/RegisterPage';
import MemberDashboardView from './pages/member/MemberDashboardPage';
import TrainerDashboardView from './pages/trainer/TrainerDashboardPage';
import AdminDashboardView from './pages/admin/AdminDashboardPage';

const SYSTEM_VERSION = 'fresh-2026-12-v1';

if (typeof window !== 'undefined' && localStorage.getItem('pulse_system_version') !== SYSTEM_VERSION) {
  ['member', 'trainer', 'admin'].forEach(role => localStorage.removeItem(`pulse_jwt_${role}`));
  localStorage.removeItem('pulse_active_role');
  localStorage.setItem('pulse_system_version', SYSTEM_VERSION);
}

export default function App() {
  const [theme] = useState('light');
  const [user, setUser] = useState(null);

  // Keep a separate login session for Member, Trainer, and Admin.
  // This allows the user to switch dashboards without logging out of another role.
  const [sessions, setSessions] = useState(() => ({
    member: localStorage.getItem('pulse_jwt_member') || null,
    trainer: localStorage.getItem('pulse_jwt_trainer') || null,
    admin: localStorage.getItem('pulse_jwt_admin') || null
  }));

  const [activeRole, setActiveRole] = useState(() => {
    const savedRole = localStorage.getItem('pulse_active_role');
    if (savedRole && localStorage.getItem(`pulse_jwt_${savedRole}`)) return savedRole;
    if (localStorage.getItem('pulse_jwt_member')) return 'member';
    if (localStorage.getItem('pulse_jwt_trainer')) return 'trainer';
    if (localStorage.getItem('pulse_jwt_admin')) return 'admin';
    return null;
  });

  const token = activeRole ? sessions[activeRole] : null;
  const [activeTab, setActiveTab] = useState(token ? 'dashboard' : 'landing'); // 'landing', 'login', 'register', 'dashboard'
  
  // Role sub-tabs
  const [memberTab, setMemberTab] = useState('overview'); // overview, workouts, metrics, qr, payments, profile
  const [trainerTab, setTrainerTab] = useState('roster'); // 'roster', 'assigner', 'progress'
  const [adminTab, setAdminTab] = useState('overview'); // 'overview', 'members', 'reports', 'gate', 'plans'
  
  // Notification states
  const [notifications, setNotifications] = useState([]);
  const [notiOpen, setNotiOpen] = useState(false);
  const [unreadNotiCount, setUnreadNotiCount] = useState(0);

  // Global Toast Alert
  const [toast, setToast] = useState(null);

  const triggerToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // The interface uses a fixed elegant light theme.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  }, []);

  // Persist every role session independently.
  useEffect(() => {
    ['member', 'trainer', 'admin'].forEach(role => {
      const roleToken = sessions[role];
      if (roleToken) localStorage.setItem(`pulse_jwt_${role}`, roleToken);
      else localStorage.removeItem(`pulse_jwt_${role}`);
    });

    if (activeRole) localStorage.setItem('pulse_active_role', activeRole);
    else localStorage.removeItem('pulse_active_role');
  }, [sessions, activeRole]);

  // Load the profile whenever the active role/session changes.
  useEffect(() => {
    setNotiOpen(false);
    setNotifications([]);
    setUnreadNotiCount(0);

    if (token) {
      setUser(null);
      fetchProfile();
    } else {
      setUser(null);
      if (activeTab === 'dashboard') setActiveTab('landing');
    }
  }, [token, activeRole]);

  // Regular notifications poller
  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 10000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const apiRequest = useCallback(async (endpoint, method = 'GET', body = null) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const config = { method, headers };
      if (body) config.body = JSON.stringify(body);
      
      const res = await fetch(`${API_BASE}${endpoint}`, config);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Something went wrong');
      return data;
    } catch (err) {
      console.warn(`API error on ${endpoint}:`, err.message);
      // Generate standard user notifications or return mock structures if backend is booting
      throw err;
    }
  }, [token]);

  const handleSessionLogin = (newToken, loggedInUser) => {
    const role = loggedInUser?.role;
    if (!['member', 'trainer', 'admin'].includes(role)) {
      triggerToast('Unknown account role.', 'error');
      return;
    }

    setSessions(previous => ({ ...previous, [role]: newToken }));
    setActiveRole(role);
    setUser(loggedInUser);
    setActiveTab('dashboard');
  };

  const handleRoleSwitch = role => {
    if (!sessions[role]) {
      setActiveTab(role === 'admin' ? 'admin-login' : 'login');
      return;
    }

    setActiveRole(role);
    setActiveTab('dashboard');
  };

  const removeActiveSession = (showMessage = true) => {
    if (!activeRole) return;

    const remainingSessions = {
      ...sessions,
      [activeRole]: null
    };

    const nextRole = ['member', 'trainer', 'admin'].find(
      role => role !== activeRole && remainingSessions[role]
    ) || null;

    setSessions(remainingSessions);
    setUser(null);
    setActiveRole(nextRole);
    setActiveTab(nextRole ? 'dashboard' : 'landing');

    if (showMessage) {
      triggerToast(`${activeRole.charAt(0).toUpperCase() + activeRole.slice(1)} session logged out.`);
    }
  };

  const fetchProfile = async () => {
    try {
      const data = await apiRequest('/auth/me');
      if (data.success) {
        setUser(data.user);
        // If they had an active dashboard tab, ensure it stays
        if (activeTab === 'landing' || activeTab === 'login' || activeTab === 'register') {
          setActiveTab('dashboard');
        }
      }
    } catch (err) {
      triggerToast('Session expired. Please log in again.', 'error');
      removeActiveSession(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const countData = await apiRequest('/notifications/unread-count');
      setUnreadNotiCount(countData.count);
      
      const listData = await apiRequest('/notifications');
      setNotifications(listData.notifications);
    } catch (err) {
      // Mock fallbacks if server offline
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await apiRequest('/notifications/read-all', 'PUT');
      setUnreadNotiCount(0);
      fetchNotifications();
      triggerToast('All notifications marked as read');
    } catch (err) {}
  };

  const handleNotificationClick = async (id) => {
    try {
      await apiRequest(`/notifications/${id}/read`, 'PUT');
      fetchNotifications();
    } catch (err) {}
  };

  const handleLogout = () => {
    removeActiveSession(true);
  };

  // ----------------------------------------------------
  // SUBCOMPONENT VIEWS
  // ----------------------------------------------------
  
  return (
    <div className="app-container">
      {/* Toast Alert */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9999,
          pointerEvents: 'none'
        }}>
          <div className={`custom-alert ${toast.type === 'error' ? 'error' : 'success'} glass-panel`} style={{ boxShadow: '0 10px 30px rgba(0,0,0,0.3)', minWidth: '300px' }}>
            {toast.type === 'error' ? <ShieldAlert size={20} /> : <CheckCircle size={20} />}
            <div>{toast.message}</div>
          </div>
        </div>
      )}

      {/* 1. Header Navbar */}
      <nav className="navbar">
        <div className="nav-brand" onClick={() => setActiveTab(user ? 'dashboard' : 'landing')}>
          <Dumbbell className="neon-text-purple" size={28} />
          <span>PULSE<span className="neon-text-cyan">GYM</span></span>
        </div>
        
        <div className="nav-actions">
          {user ? (
            <>
              {/* Switch between independently logged-in role sessions */}
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }} className="responsive-hide">
                {['member', 'trainer', 'admin'].map(role => (
                  <button
                    key={role}
                    type="button"
                    className={`btn-glow ${activeRole === role ? 'btn-primary-neon' : 'btn-outline-glass'}`}
                    onClick={() => handleRoleSwitch(role)}
                    title={sessions[role] ? `Open ${role} dashboard` : `Login as ${role}`}
                    style={{ padding: '7px 10px', fontSize: '0.72rem', textTransform: 'capitalize', opacity: sessions[role] ? 1 : 0.6 }}
                  >
                    {role}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn-glow btn-outline-glass"
                onClick={() => setActiveTab('login')}
                style={{ padding: '8px 10px', fontSize: '0.75rem' }}
                title="Add another role login"
              >
                + Login
              </button>

              {/* Notification feed */}
              <div className="noti-badge-container" onClick={() => setNotiOpen(!notiOpen)}>
                <button className="btn-glow btn-outline-glass" style={{ padding: '8px 12px' }}>
                  <Bell size={18} />
                  {unreadNotiCount > 0 && <span className="badge">{unreadNotiCount}</span>}
                </button>
                
                {notiOpen && (
                  <div className="notifications-dropdown glass-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--glass-border)', paddingBottom: '8px', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '0.9rem' }}>Notifications</span>
                      <button onClick={handleMarkAllNotificationsRead} style={{ background: 'none', border: 'none', color: 'var(--accent-secondary)', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 'bold' }}>
                        Mark all read
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No notifications yet</div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className={`noti-item ${!n.is_read ? 'unread' : ''}`} onClick={() => handleNotificationClick(n.id)}>
                          <div style={{ fontWeight: '600', display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                            <span>{n.title}</span>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div>{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Avatar user info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img 
                  src={user.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${user.name}`} 
                  alt="avatar" 
                  style={{ width: '38px', height: '38px', borderRadius: '50%', border: '2px solid var(--accent-primary)', objectFit: 'cover' }} 
                />
                <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }} className="responsive-hide">
                  <span style={{ fontSize: '0.9rem', fontWeight: '600' }}>{user.name}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                    {user.role} <span className="status-pill active" style={{ padding: '1px 5px', fontSize: '0.55rem' }}>{user.status}</span>
                  </span>
                </div>
              </div>

              <button className="btn-glow btn-outline-glass" onClick={handleLogout} style={{ padding: '8px 12px' }}>
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <>
              <button className="btn-glow btn-outline-glass" onClick={() => setActiveTab('admin-login')}>Admin Login</button>
              <button className="btn-glow btn-outline-glass" onClick={() => setActiveTab('login')}>Sign In</button>
              <button className="btn-glow btn-primary-neon" onClick={() => setActiveTab('register')}>Join Now</button>
            </>
          )}
        </div>
      </nav>

      {/* 2. Page Router Switch */}
      {activeTab === 'landing' && <LandingPage setTab={setActiveTab} />}
      {activeTab === 'login' && <LoginPage setTab={setActiveTab} onLogin={handleSessionLogin} triggerToast={triggerToast} sessions={sessions} />}
      {activeTab === 'admin-login' && <AdminLoginPage setTab={setActiveTab} onLogin={handleSessionLogin} triggerToast={triggerToast} />}
      {activeTab === 'register' && <RegisterPage setTab={setActiveTab} triggerToast={triggerToast} />}
      
      {activeTab === 'dashboard' && user && (
        <div className="dashboard-grid">
          {/* Dashboard Sidebar */}
          <div className="sidebar">
            {user.role === 'member' && (
              <>
                <div className={`sidebar-link ${memberTab === 'overview' ? 'active' : ''}`} onClick={() => setMemberTab('overview')}>
                  <Award size={18} /> <span>Overview</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'workouts' ? 'active' : ''}`} onClick={() => setMemberTab('workouts')}>
                  <Dumbbell size={18} /> <span>My Workouts</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'appointments' ? 'active' : ''}`} onClick={() => setMemberTab('appointments')}>
                  <CalendarDays size={18} /> <span>My Appointments</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'smart-session' ? 'active' : ''}`} onClick={() => setMemberTab('smart-session')}>
                  <Play size={18} /> <span>Smart Session</span><span className="sidebar-new-badge">NEW</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'coach-match' ? 'active' : ''}`} onClick={() => setMemberTab('coach-match')}>
                  <BrainCircuit size={18} /> <span>AI Coach Match</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'analytics' ? 'active' : ''}`} onClick={() => setMemberTab('analytics')}>
                  <LineChart size={18} /> <span>Progress Analytics</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'metrics' ? 'active' : ''}`} onClick={() => setMemberTab('metrics')}>
                  <TrendingDown size={18} /> <span>Fitness Metrics</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'qr' ? 'active' : ''}`} onClick={() => setMemberTab('qr')}>
                  <QrCode size={18} /> <span>Gym Card (QR)</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'payments' ? 'active' : ''}`} onClick={() => setMemberTab('payments')}>
                  <CreditCard size={18} /> <span>Membership Plans</span>
                </div>
                <div className={`sidebar-link ${memberTab === 'profile' ? 'active' : ''}`} onClick={() => setMemberTab('profile')}>
                  <Settings size={18} /> <span>Profile Management</span>
                </div>
              </>
            )}

            {user.role === 'trainer' && (
              <>
                <div className={`sidebar-link ${trainerTab === 'roster' ? 'active' : ''}`} onClick={() => setTrainerTab('roster')}>
                  <Users size={18} /> <span>My Members</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'assigner' ? 'active' : ''}`} onClick={() => setTrainerTab('assigner')}>
                  <Dumbbell size={18} /> <span>Workout Assigner</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'progress' ? 'active' : ''}`} onClick={() => setTrainerTab('progress')}>
                  <BarChart3 size={18} /> <span>Monitor Member Progress</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'exercise-library' ? 'active' : ''}`} onClick={() => setTrainerTab('exercise-library')}>
                  <FileText size={18} /> <span>Exercise Library</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'body-measurements' ? 'active' : ''}`} onClick={() => setTrainerTab('body-measurements')}>
                  <TrendingDown size={18} /> <span>Body Measurements</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'appointments' ? 'active' : ''}`} onClick={() => setTrainerTab('appointments')}>
                  <Bell size={18} /> <span>Appointments</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'performance' ? 'active' : ''}`} onClick={() => setTrainerTab('performance')}>
                  <LineChart size={18} /> <span>Performance Analytics</span>
                </div>
                <div className={`sidebar-link ${trainerTab === 'profile' ? 'active' : ''}`} onClick={() => setTrainerTab('profile')}>
                  <Settings size={18} /> <span>Trainer Profile</span>
                </div>
              </>
            )}

            {user.role === 'admin' && (
              <>
                <div className={`sidebar-link ${adminTab === 'overview' ? 'active' : ''}`} onClick={() => setAdminTab('overview')}>
                  <Award size={18} /> <span>Admin Console</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'members' ? 'active' : ''}`} onClick={() => setAdminTab('members')}>
                  <Users size={18} /> <span>Manage Members</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'reports' ? 'active' : ''}`} onClick={() => setAdminTab('reports')}>
                  <FileText size={18} /> <span>Manage Reports</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'gate' ? 'active' : ''}`} onClick={() => setAdminTab('gate')}>
                  <QrCode size={18} /> <span>Attendance Scanner</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'plans' ? 'active' : ''}`} onClick={() => setAdminTab('plans')}>
                  <CreditCard size={18} /> <span>Plan Configurator</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'trainer-management' ? 'active' : ''}`} onClick={() => setAdminTab('trainer-management')}>
                  <Users size={18} /> <span>Trainer Management</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'attendance-analytics' ? 'active' : ''}`} onClick={() => setAdminTab('attendance-analytics')}>
                  <BarChart3 size={18} /> <span>Attendance Analytics</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'membership-expiry' ? 'active' : ''}`} onClick={() => setAdminTab('membership-expiry')}>
                  <Bell size={18} /> <span>Membership Expiry</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'finance-analytics' ? 'active' : ''}`} onClick={() => setAdminTab('finance-analytics')}>
                  <LineChart size={18} /> <span>Finance Analytics</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'equipment' ? 'active' : ''}`} onClick={() => setAdminTab('equipment')}>
                  <Dumbbell size={18} /> <span>Equipment Management</span>
                </div>
                <div className={`sidebar-link ${adminTab === 'audit-logs' ? 'active' : ''}`} onClick={() => setAdminTab('audit-logs')}>
                  <FileText size={18} /> <span>Audit Logs</span>
                </div>
              </>
            )}
          </div>

          {/* Dashboard Main Area */}
          <div className="main-content">
            {user.role === 'member' && (
              <MemberDashboardView 
                activeTab={memberTab} 
                setTab={setMemberTab} 
                user={user} 
                apiRequest={apiRequest} 
                triggerToast={triggerToast}
                onProfileUpdated={fetchProfile}
              />
            )}
            
            {user.role === 'trainer' && (
              <TrainerDashboardView 
                activeTab={trainerTab} 
                setTab={setTrainerTab} 
                user={user}
                apiRequest={apiRequest} 
                triggerToast={triggerToast}
                onProfileUpdated={fetchProfile}
              />
            )}

            {user.role === 'admin' && (
              <AdminDashboardView 
                activeTab={adminTab}
                user={user} 
                setTab={setAdminTab} 
                apiRequest={apiRequest} 
                triggerToast={triggerToast} 
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PUBLIC LANDING VIEW
// ============================================================================
