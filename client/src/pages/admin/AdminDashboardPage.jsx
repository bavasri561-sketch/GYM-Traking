import React, { useState, useEffect, useRef } from 'react';
import { QrCode, Shield, User, Clock, Users, DollarSign, Search, CheckCircle, X, ShieldCheck, Plus, FileText, Download, BarChart3, Camera, Square } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import TrainerManagementPage from './modules/TrainerManagementPage';
import AttendanceAnalyticsPage from './modules/AttendanceAnalyticsPage';
import MembershipExpiryPage from './modules/MembershipExpiryPage';
import FinanceAnalyticsPage from './modules/FinanceAnalyticsPage';
import EquipmentManagementPage from './modules/EquipmentManagementPage';
import AuditLogsPage from './modules/AuditLogsPage';


export default function AdminDashboardView({ activeTab, setTab, user, apiRequest, triggerToast }) {
  const [stats, setStats] = useState({ totalMembers: 0, activeMembers: 0, totalTrainers: 0, totalRevenue: 0, checkinsToday: 0 });
  const [recentPayments, setRecentPayments] = useState([]);
  const [users, setUsers] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [plans, setPlans] = useState([]);

  // Attendance gate scanner state
  const [scanTarget, setScanTarget] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMessage, setCameraMessage] = useState('Camera is off');
  const [lastScanResult, setLastScanResult] = useState(null);
  const html5QrRef = useRef(null);
  const scanLockRef = useRef(false);

  // Search/Filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Plan editor states
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editorId, setEditorId] = useState(null);
  const [planName, setPlanName] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planMonths, setPlanMonths] = useState('');
  const [planPrice, setPlanPrice] = useState('');
  const [planFeatures, setPlanFeatures] = useState(''); // comma-separated strings

  useEffect(() => {
    fetchAdminData();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'gate' && html5QrRef.current) {
      stopAttendanceCamera();
    }
    return () => {
      if (html5QrRef.current) stopAttendanceCamera();
    };
  }, [activeTab]);

  const fetchAdminData = async () => {
    try {
      const statData = await apiRequest('/memberships/admin/dashboard-stats');
      setStats(statData.stats);
      setRecentPayments(statData.recentPayments);

      const usersList = await apiRequest('/memberships/admin/users');
      setUsers(usersList.users);

      const gates = await apiRequest('/attendance/history');
      setAttendanceLogs(gates.logs);

      const plansCatalog = await apiRequest('/memberships/plans');
      setPlans(plansCatalog.plans);
    } catch (err) {
      setStats({ totalMembers: 0, activeMembers: 0, totalTrainers: 0, totalRevenue: 0, checkinsToday: 0 });
      setRecentPayments([]);
      setUsers([]);
      setAttendanceLogs([]);
      triggerToast('Unable to load admin dashboard data. Please confirm the backend is running.', 'error');
    }
  };

  const handleUpdateStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    try {
      const res = await apiRequest(`/memberships/admin/users/${id}/status`, 'PUT', { status: nextStatus });
      if (res.success) {
        triggerToast(res.message);
        fetchAdminData();
      }
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const processAttendanceScan = async (code, source = 'manual') => {
    const normalizedCode = String(code || '').trim();
    if (!normalizedCode || scanLockRef.current) return;

    scanLockRef.current = true;
    setScanning(true);
    try {
      const res = await apiRequest('/attendance/scan', 'POST', { qrCode: normalizedCode });
      if (res.success) {
        setLastScanResult({ ...res, source });
        triggerToast(res.message);
        setScanTarget('');
        await fetchAdminData();
        if (source === 'camera') await stopAttendanceCamera();
      }
    } catch (err) {
      triggerToast(err.message, 'error');
      setCameraMessage(source === 'camera' ? `Scan rejected: ${err.message}` : cameraMessage);
    } finally {
      setScanning(false);
      setTimeout(() => { scanLockRef.current = false; }, 900);
    }
  };

  const handleProcessScanSubmit = async (e) => {
    e.preventDefault();
    await processAttendanceScan(scanTarget, 'manual');
  };

  const startAttendanceCamera = async () => {
    try {
      if (html5QrRef.current) await stopAttendanceCamera();

      // Browsers only expose camera access on HTTPS or localhost.
      if (!window.isSecureContext && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
        throw new Error('Camera access is blocked on this HTTP address. Open the app with http://localhost:5173 on this computer, or use HTTPS on another device.');
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('This browser does not support camera access. Use Chrome/Edge and allow Camera permission.');
      }

      setCameraMessage('Requesting camera permission...');

      // Permission pre-flight gives clearer errors and unlocks camera labels.
      let permissionStream = null;
      try {
        permissionStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
      } finally {
        permissionStream?.getTracks().forEach(track => track.stop());
      }

      const scanner = new Html5Qrcode('admin-camera-reader', { verbose: false });
      html5QrRef.current = scanner;

      const scannerConfig = {
        fps: 12,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const edge = Math.max(180, Math.min(260, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72)));
          return { width: edge, height: edge };
        },
        aspectRatio: 1,
        disableFlip: false
      };

      const onScanSuccess = async (decodedText) => {
        setCameraMessage(`QR detected: ${decodedText}`);
        await processAttendanceScan(decodedText, 'camera');
      };

      const onScanFailure = () => {};

      // Prefer the rear/environment camera. If facingMode is not supported,
      // fall back to an enumerated physical camera id.
      try {
        await scanner.start(
          { facingMode: 'environment' },
          scannerConfig,
          onScanSuccess,
          onScanFailure
        );
      } catch (facingModeError) {
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras?.length) throw new Error('No camera was found on this device.');

        const preferred =
          cameras.find(camera => /back|rear|environment/i.test(camera.label || '')) ||
          cameras[0];

        await scanner.start(
          preferred.id,
          scannerConfig,
          onScanSuccess,
          onScanFailure
        );
      }

      setCameraActive(true);
      setCameraMessage('Camera active — place the member QR inside the frame.');
    } catch (err) {
      const rawMessage = String(err?.message || err || 'Unable to start camera scanner.');
      let friendlyMessage = rawMessage;

      if (/NotAllowedError|Permission denied|PermissionDismissed/i.test(rawMessage)) {
        friendlyMessage = 'Camera permission was denied. Click the camera icon in the browser address bar, choose Allow, then try again.';
      } else if (/NotFoundError|Requested device not found|No camera/i.test(rawMessage)) {
        friendlyMessage = 'No available camera was found. Connect/enable a webcam, or use Scan QR from Photo.';
      } else if (/NotReadableError|Could not start video source|TrackStartError/i.test(rawMessage)) {
        friendlyMessage = 'The camera is already being used by another app. Close Camera/Zoom/Teams and try again.';
      } else if (/secure|HTTPS|HTTP address/i.test(rawMessage)) {
        friendlyMessage = rawMessage;
      }

      try {
        if (html5QrRef.current) {
          await html5QrRef.current.clear();
        }
      } catch (_) {}

      html5QrRef.current = null;
      setCameraActive(false);
      setCameraMessage(friendlyMessage);
      triggerToast(friendlyMessage, 'error');
    }
  };

  const stopAttendanceCamera = async () => {
    const scanner = html5QrRef.current;
    if (!scanner) {
      setCameraActive(false);
      return;
    }
    html5QrRef.current = null;
    try {
      if (scanner.isScanning) await scanner.stop();
      await scanner.clear();
    } catch (err) {
      // Scanner may already be stopped; clearing UI is sufficient.
    } finally {
      setCameraActive(false);
      setCameraMessage('Camera is off');
    }
  };

  const handleQrPhotoScan = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (cameraActive || html5QrRef.current) await stopAttendanceCamera();
      setCameraMessage('Reading QR from photo...');
      const scanner = new Html5Qrcode('admin-camera-reader', { verbose: false });
      const decodedText = await scanner.scanFile(file, true);
      try { await scanner.clear(); } catch (err) {}
      setCameraMessage(`QR detected from photo: ${decodedText}`);
      await processAttendanceScan(decodedText, 'photo');
    } catch (err) {
      setCameraMessage(err.message || 'No valid QR code was found in that photo.');
      triggerToast('Could not read a member QR from that photo.', 'error');
    }
  };

  const handleSavePlanSubmit = async (e) => {
    e.preventDefault();
    if (!planName || !planMonths || !planPrice) return triggerToast('Please complete plan definitions.', 'error');

    try {
      const res = await apiRequest('/memberships/admin/plans', 'POST', {
        id: editorId,
        name: planName,
        description: planDesc,
        durationMonths: parseInt(planMonths),
        price: parseFloat(planPrice),
        features: planFeatures.split(',').map(f => f.trim()).filter(f => f.length > 0)
      });
      if (res.success) {
        triggerToast(res.message);
        setPlanModalOpen(false);
        fetchAdminData();
      }
    } catch (err) {
      triggerToast(err.message, 'error');
    }
  };

  const handleOpenPlanEditor = (p = null) => {
    if (p) {
      setEditorId(p.id);
      setPlanName(p.name);
      setPlanDesc(p.description || '');
      setPlanMonths(p.duration_months);
      setPlanPrice(p.price);
      setPlanFeatures(p.features ? p.features.join(', ') : '');
    } else {
      setEditorId(null);
      setPlanName('');
      setPlanDesc('');
      setPlanMonths('');
      setPlanPrice('');
      setPlanFeatures('');
    }
    setPlanModalOpen(true);
  };

  const memberUsers = users.filter(u => u.role === 'member');

  const filteredUsers = memberUsers.filter(u => {
    const matchSearch = u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
                        (u.email && u.email.toLowerCase().includes(userSearch.toLowerCase())) ||
                        (u.phone && String(u.phone).includes(userSearch));
    const matchStatus = roleFilter === 'all' ? true : u.status === roleFilter;
    return matchSearch && matchStatus;
  });

  const activeMemberCount = memberUsers.filter(u => u.status === 'active').length;
  const suspendedMemberCount = memberUsers.filter(u => u.status === 'suspended').length;
  const membersWithPlans = memberUsers.filter(u => u.membership).length;

  const downloadAdminReport = () => {
    const rows = [
      ['Pulse Gym Admin Report'],
      ['Generated At', new Date().toLocaleString()],
      [],
      ['Summary'],
      ['Total Members', stats.totalMembers || memberUsers.length],
      ['Active Members', stats.activeMembers || activeMemberCount],
      ['Suspended Members', suspendedMemberCount],
      ['Members With Plans', membersWithPlans],
      ['Total Trainers', stats.totalTrainers || 0],
      ['Revenue (LKR)', stats.totalRevenue || 0],
      ['Check-ins Today', stats.checkinsToday || 0],
      [],
      ['Recent Payments'],
      ['Member', 'Plan', 'Amount (LKR)', 'Method', 'Status', 'Date'],
      ...recentPayments.map(p => [p.user_name, p.plan_name, p.amount, p.payment_method, p.status, p.created_at]),
      [],
      ['Members'],
      ['Name', 'Email', 'Phone', 'Status', 'Membership Plan', 'Expiry Date'],
      ...memberUsers.map(m => [m.name, m.email || '', m.phone || '', m.status, m.membership?.plan_name || 'No Plan', m.membership?.end_date || ''])
    ];

    const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pulse-gym-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast('Admin report downloaded successfully.');
  };

  return (
    <div>
      {activeTab === 'trainer-management' && <TrainerManagementPage apiRequest={apiRequest} triggerToast={triggerToast} />}
      {activeTab === 'attendance-analytics' && <AttendanceAnalyticsPage apiRequest={apiRequest} triggerToast={triggerToast} />}
      {activeTab === 'membership-expiry' && <MembershipExpiryPage apiRequest={apiRequest} triggerToast={triggerToast} />}
      {activeTab === 'finance-analytics' && <FinanceAnalyticsPage apiRequest={apiRequest} triggerToast={triggerToast} />}
      {activeTab === 'equipment' && <EquipmentManagementPage apiRequest={apiRequest} triggerToast={triggerToast} />}
      {activeTab === 'audit-logs' && <AuditLogsPage apiRequest={apiRequest} triggerToast={triggerToast} />}
      {/* ----------------------------------------------------
         ADMIN VIEW - TAB 1: OVERVIEW METRICS
      ---------------------------------------------------- */}
      {activeTab === 'overview' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Gym Analytics Console</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Review recent payment ledgers, active check-in volumes, and system-level stats.</p>
          </div>

          <div className="analytics-cards-row">
            <div className="glass-card metric-card">
              <div className="icon-box icon-box-purple">
                <Users size={22} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Total Registered</span>
                <h4 style={{ fontSize: '1.5rem' }}>{stats.totalMembers} Members</h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>From digital registrations</span>
              </div>
            </div>

            <div className="glass-card metric-card">
              <div className="icon-box icon-box-cyan">
                <ShieldCheck size={22} className="neon-text-cyan" />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Active Subscriptions</span>
                <h4 style={{ fontSize: '1.5rem' }}>{stats.activeMembers} Members</h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--success)' }}>Holding verified gate access</span>
              </div>
            </div>

            <div className="glass-card metric-card">
              <div className="icon-box icon-box-purple">
                <DollarSign size={22} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Ledger Revenue</span>
                <h4 style={{ fontSize: '1.5rem' }}>LKR {Number(stats.totalRevenue || 0).toLocaleString('en-LK')}</h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Aggregate successful checkouts</span>
              </div>
            </div>

            <div className="glass-card metric-card">
              <div className="icon-box icon-box-cyan">
                <Clock size={22} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Scans Today</span>
                <h4 style={{ fontSize: '1.5rem' }}>{stats.checkinsToday} Entries</h4>
                <span style={{ fontSize: '0.7rem', color: 'var(--success)' }}>Check-in / out registered</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }} className="form-grid">
            {/* Recent Payments Ledger */}
            <div className="glass-card">
              <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Recent Payments Ledger</h3>
              {recentPayments.length === 0 ? (
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No transactions yet.</span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {recentPayments.map(p => (
                    <div key={p.id} className="glass-card" style={{ padding: '12px', background: 'rgba(255,255,255,0.01)', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <div>
                        <strong>{p.user_name}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Purchased Plan: {p.plan_name} via {p.payment_method}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="neon-text-cyan" style={{ fontWeight: 'bold' }}>+LKR {Number(p.amount || 0).toLocaleString('en-LK')}</span>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>{new Date(p.created_at).toLocaleDateString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Scanners Today */}
            <div className="glass-card">
              <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Gate Check-ins History</h3>
              {attendanceLogs.length === 0 ? (
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No gates scans recorded today.</span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' }}>
                  {attendanceLogs.map(log => (
                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', borderBottom: '1px solid var(--glass-border)', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <span className={`status-pill ${log.direction === 'in' ? 'active' : 'expired'}`} style={{ fontSize: '0.65rem' }}>{log.direction.toUpperCase()}</span>
                        <strong>{log.member_name}</strong>
                      </div>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        {new Date(log.scan_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         ADMIN VIEW - TAB 2: SYSTEM USER ROSTER
      ---------------------------------------------------- */}
      {activeTab === 'members' && (
        <div>
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ fontSize: '2.1rem' }}>Manage Members</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Search members, review membership details, and activate or suspend member accounts.</p>
          </div>

          <div className="glass-card">
            {/* Filters */}
            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }} className="form-grid">
              <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  placeholder="Search member name, email, or phone..." 
                  className="glass-input" 
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                  style={{ paddingLeft: '38px', width: '100%' }} 
                />
              </div>
              <select className="glass-input" value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={{ background: 'var(--bg-secondary)' }}>
                <option value="all">All Member Statuses</option>
                <option value="active">Active Members</option>
                <option value="pending_otp">Pending Verification</option>
                <option value="suspended">Suspended Members</option>
              </select>
            </div>

            <div className="table-wrapper">
              <table className="glass-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email/Phone</th>
                    <th>Account Status</th>
                    <th>Membership Details</th>
                    <th>Manage Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 && (
                    <tr><td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '28px' }}>No members match the selected filters.</td></tr>
                  )}
                  {filteredUsers.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <img src={u.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${u.name}`} alt="avatar" style={{ width: '32px', height: '32px', borderRadius: '50%' }} />
                          <div>
                            <strong>{u.name}</strong>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Registered: {new Date(u.created_at).toLocaleDateString()}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.85rem' }}>{u.email || 'No Email'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{u.phone || 'No Phone'}</div>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>
                        <span className={`status-pill ${u.status === 'active' ? 'active' : u.status === 'pending_otp' ? 'pending' : 'expired'}`} style={{ fontSize: '0.7rem' }}>{u.status.replace('_', ' ')}</span>
                      </td>
                      <td>
                        {u.role === 'member' ? (
                          u.membership ? (
                            <div>
                              <strong style={{ fontSize: '0.8rem', color: 'var(--accent-secondary)' }}>{u.membership.plan_name}</strong>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Expiry: {u.membership.end_date}</div>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No Active Plan</span>
                          )
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>N/A</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span className={`status-pill ${u.status === 'active' ? 'active' : 'expired'}`} style={{ fontSize: '0.75rem' }}>{u.status.toUpperCase()}</span>
                          {u.id !== user.id && (
                            <button 
                              className={`btn-glow btn-outline-glass`} 
                              style={{ padding: '4px 8px', fontSize: '0.75rem' }} 
                              onClick={() => handleUpdateStatus(u.id, u.status)}
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         ADMIN VIEW - TAB 3: REPORT MANAGEMENT
      ---------------------------------------------------- */}
      {activeTab === 'reports' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }} className="form-grid">
            <div>
              <h2 style={{ fontSize: '2.1rem' }}>Manage Reports</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Review membership, revenue, payment, and attendance information from one page.</p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn-glow btn-outline-glass" onClick={() => window.print()}>
                <FileText size={17} /> Print Report
              </button>
              <button className="btn-glow btn-primary-neon" onClick={downloadAdminReport}>
                <Download size={17} /> Download CSV
              </button>
            </div>
          </div>

          <div className="analytics-cards-row">
            <div className="glass-card metric-card"><div className="icon-box icon-box-purple"><Users size={22} /></div><div><span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Total Members</span><h4 style={{ fontSize: '1.5rem' }}>{stats.totalMembers || memberUsers.length}</h4><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{activeMemberCount} active accounts</span></div></div>
            <div className="glass-card metric-card"><div className="icon-box icon-box-cyan"><ShieldCheck size={22} /></div><div><span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Members With Plans</span><h4 style={{ fontSize: '1.5rem' }}>{membersWithPlans}</h4><span style={{ fontSize: '0.7rem', color: 'var(--success)' }}>Membership assigned</span></div></div>
            <div className="glass-card metric-card"><div className="icon-box icon-box-purple"><DollarSign size={22} /></div><div><span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Total Revenue</span><h4 style={{ fontSize: '1.5rem' }}>LKR {Number(stats.totalRevenue || 0).toLocaleString('en-LK')}</h4><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Successful payments</span></div></div>
            <div className="glass-card metric-card"><div className="icon-box icon-box-cyan"><BarChart3 size={22} /></div><div><span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Check-ins Today</span><h4 style={{ fontSize: '1.5rem' }}>{stats.checkinsToday || 0}</h4><span style={{ fontSize: '0.7rem', color: 'var(--success)' }}>Attendance activity</span></div></div>
          </div>

          <div className="glass-card" style={{ marginBottom: '26px' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Payment Report</h3>
            <div className="table-wrapper">
              <table className="glass-table">
                <thead><tr><th>Member</th><th>Plan</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {recentPayments.length === 0 && <tr><td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>No payment records available.</td></tr>}
                  {recentPayments.map(p => (
                    <tr key={p.id}><td>{p.user_name}</td><td>{p.plan_name}</td><td className="neon-text-cyan">LKR {Number(p.amount || 0).toLocaleString('en-LK')}</td><td>{p.payment_method}</td><td><span className={`status-pill ${p.status === 'success' ? 'active' : 'expired'}`}>{p.status}</span></td><td>{new Date(p.created_at).toLocaleDateString()}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-card">
            <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Attendance Report</h3>
            <div className="table-wrapper">
              <table className="glass-table">
                <thead><tr><th>Member</th><th>Direction</th><th>Scan Date</th><th>Scan Time</th></tr></thead>
                <tbody>
                  {attendanceLogs.length === 0 && <tr><td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>No attendance records available.</td></tr>}
                  {attendanceLogs.map(log => (
                    <tr key={log.id}><td>{log.member_name}</td><td><span className={`status-pill ${log.direction === 'in' ? 'active' : 'expired'}`}>{log.direction.toUpperCase()}</span></td><td>{new Date(log.scan_time).toLocaleDateString()}</td><td>{new Date(log.scan_time).toLocaleTimeString()}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         ADMIN VIEW - TAB 4: LIVE ATTENDANCE CAMERA SCANNER
      ---------------------------------------------------- */}
      {activeTab === 'gate' && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '620px', padding: '34px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <Camera className="neon-text-cyan" size={42} style={{ marginBottom: '10px' }} />
              <h2 style={{ fontSize: '1.8rem', marginBottom: '6px' }}>Attendance Camera Scanner</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Scan the QR shown in a member's Gym Card. A successful scan automatically records check-in or check-out.</p>
            </div>

            <div className="admin-camera-shell">
              <div id="admin-camera-reader" className="admin-camera-reader"></div>
              {!cameraActive && (
                <div className="admin-camera-placeholder">
                  <QrCode size={88} style={{ opacity: 0.28 }} />
                  <span>Camera preview will appear here</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
              {!cameraActive ? (
                <button type="button" onClick={startAttendanceCamera} className="btn-glow btn-primary-neon" style={{ flex: 1 }}>
                  <Camera size={17} /> Start Camera Scanner
                </button>
              ) : (
                <button type="button" onClick={stopAttendanceCamera} className="btn-glow btn-outline-glass" style={{ flex: 1 }}>
                  <Square size={16} /> Stop Camera
                </button>
              )}
            </div>
            <label className="btn-glow btn-outline-glass" style={{ width: '100%', marginTop: '10px', cursor: 'pointer' }}>
              <QrCode size={17} /> Scan QR from Camera Photo / Gallery
              <input type="file" accept="image/*" capture="environment" onChange={handleQrPhotoScan} style={{ display: 'none' }} />
            </label>
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '8px' }}>Useful on phones where live camera permission is blocked on a LAN HTTP address.</p>
            <p style={{ textAlign: 'center', color: cameraActive ? 'var(--success)' : 'var(--text-muted)', fontSize: '0.78rem', margin: '10px 0 20px' }}>{cameraMessage}</p>

            {lastScanResult && (
              <div className="glass-card" style={{ padding: '14px 16px', marginBottom: '18px', border: '1px solid rgba(16,185,129,0.35)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
                  <div>
                    <strong>{lastScanResult.memberName}</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '3px' }}>Last successful {lastScanResult.source} scan</div>
                  </div>
                  <span className={`status-pill ${lastScanResult.direction === 'in' ? 'active' : 'expired'}`}>CHECK-{lastScanResult.direction.toUpperCase()}</span>
                </div>
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '18px' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '10px' }}>Manual fallback — use this if the device camera is unavailable.</p>
              <form onSubmit={handleProcessScanSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <input
                  type="text"
                  placeholder="e.g. PULSE_MEMBER_3"
                  className="glass-input"
                  value={scanTarget}
                  onChange={e => setScanTarget(e.target.value)}
                  style={{ textAlign: 'center', fontSize: '1.05rem', fontFamily: 'monospace', letterSpacing: '1px' }}
                />
                <button type="submit" className="btn-glow btn-secondary-neon" disabled={scanning || !scanTarget.trim()} style={{ width: '100%' }}>
                  {scanning ? 'Recording Attendance...' : 'Process Member Card Code'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         ADMIN VIEW - TAB 5: PLAN CONFIGURATIONS
      ---------------------------------------------------- */}
      {activeTab === 'plans' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }} className="form-grid">
            <div>
              <h2 style={{ fontSize: '2.1rem' }}>Plan Configurator Console</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Modify pricing matrices, structure membership terms, and update visual lists.</p>
            </div>
            <button className="btn-glow btn-primary-neon" onClick={() => handleOpenPlanEditor()}>
              <Plus size={18} /> Add Plan Package
            </button>
          </div>

          <div className="landing-plan-grid" style={{ padding: 0 }}>
            {plans.map(p => (
              <div key={p.id} className="glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ fontSize: '1.5rem', marginBottom: '10px' }}>{p.name}</h3>
                  <div style={{ fontSize: '2rem', fontWeight: '800' }}>LKR {Number(p.price).toLocaleString('en-LK')}</div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Billing Cycle: {p.duration_months} Months</span>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '14px 0', fontStyle: 'italic' }}>"{p.description || 'No description'}"</p>

                  <div style={{ height: '1px', background: 'var(--glass-border)', margin: '14px 0' }} />
                  <ul className="feature-list">
                    {p.features && p.features.map((f, i) => (
                      <li key={i}><CheckCircle size={14} className="neon-text-cyan" /> {f}</li>
                    ))}
                  </ul>
                </div>

                <button 
                  className="btn-glow btn-outline-glass" 
                  style={{ width: '100%', marginTop: '20px' }} 
                  onClick={() => handleOpenPlanEditor(p)}
                >
                  Edit Configuration
                </button>
              </div>
            ))}
          </div>

          {/* Add/Edit Plan Modal overlay */}
          {planModalOpen && (
            <div style={{
              position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', 
              background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', zIndex: 1000,
              display: 'flex', justifyContent: 'center', alignItems: 'center'
            }}>
              <div className="glass-panel" style={{ width: '90%', maxWidth: '500px', padding: '40px', position: 'relative' }}>
                <button onClick={() => setPlanModalOpen(false)} style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}>
                  <X size={20} />
                </button>

                <h3 style={{ fontSize: '1.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '10px', marginBottom: '20px' }}>
                  {editorId ? 'Configure Plan Package' : 'Create Plan Package'}
                </h3>

                <form onSubmit={handleSavePlanSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Package Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Annual Elite VIP" 
                      className="glass-input" 
                      value={planName}
                      onChange={e => setPlanName(e.target.value)}
                    />
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Short Description</label>
                    <input 
                      type="text" 
                      placeholder="Our most complete premium tier" 
                      className="glass-input" 
                      value={planDesc}
                      onChange={e => setPlanDesc(e.target.value)}
                    />
                  </div>

                  <div className="form-grid">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Duration (Months)</label>
                      <input 
                        type="number" 
                        placeholder="12" 
                        className="glass-input" 
                        value={planMonths}
                        onChange={e => setPlanMonths(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Price (LKR)</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        placeholder="24000" 
                        className="glass-input" 
                        value={planPrice}
                        onChange={e => setPlanPrice(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Package Features (Comma-separated)</label>
                    <textarea 
                      placeholder="Gym access, Personal training sessions, Free smoothies" 
                      className="glass-input" 
                      rows="3"
                      value={planFeatures}
                      onChange={e => setPlanFeatures(e.target.value)}
                      style={{ resize: 'none' }}
                    />
                  </div>

                  <button type="submit" className="btn-glow btn-primary-neon" style={{ width: '100%', marginTop: '10px' }}>
                    Save Plan Configurations
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
