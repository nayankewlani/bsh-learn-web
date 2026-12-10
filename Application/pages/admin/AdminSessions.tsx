import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import type { AdminSession, AdminSessionApplication } from '../../api/admin';
import { adminGetSessions, adminUpdateSession, adminGetSessionApplications, adminUpdateSessionApplication } from '../../api/admin';
import client from '../../api/client';

const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const S_COLOR: Record<string, string> = {
  pending: 'pill-yellow', contacted: 'pill-blue', scheduled: 'pill-purple',
  completed: 'pill-green', cancelled: 'pill-red',
};

const AdminSessions: React.FC = () => {
  const [sessions, setSessions]       = useState<AdminSession[]>([]);
  const [loading, setLoading]         = useState(true);
  const [filter, setFilter]           = useState('all');
  const [search, setSearch]           = useState('');
  const [sel, setSel]                 = useState<AdminSession | null>(null);
  const [form, setForm]               = useState({ status: '', adminNotes: '', scheduledAt: '' });
  const [saving, setSaving]           = useState(false);
  const [mainTab, setMainTab]         = useState<'consultations' | 'bookings' | 'permissions' | 'applications' | 'discounts' | 'backoffice'>('consultations');
  const [bookings, setBookings]       = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [bookingFilter, setBookingFilter] = useState('all');
  const [applications, setApplications]   = useState<AdminSessionApplication[]>([]);
  const [appFilter, setAppFilter]         = useState<string>('all');
  const [appActionId, setAppActionId]     = useState<string | null>(null);
  const [appNote, setAppNote]             = useState<Record<string, string>>({});

  // Back office state
  const [boEntries, setBoEntries]           = useState<any[]>([]);
  const [boTrainerQ, setBoTrainerQ]         = useState('');
  const [boTrainerId, setBoTrainerId]       = useState('');
  const [boTrainerResults, setBoTrainerResults] = useState<any[]>([]);
  const [boClientName, setBoClientName]     = useState('');
  const [boDescription, setBoDescription]  = useState('');
  const [boAmount, setBoAmount]             = useState('');
  const [boShare, setBoShare]               = useState('');
  const [boSource, setBoSource]             = useState<'cash'|'bank_transfer'|'upi'|'other'>('cash');
  const [boDate, setBoDate]                 = useState('');
  const [boNote, setBoNote]                 = useState('');
  const [boStatus, setBoStatus]             = useState<'paid'|'pending'>('paid');
  const [boSaving, setBoSaving]             = useState(false);
  const [completingBookingId, setCompletingBookingId] = useState<string | null>(null);
  const [editEntry, setEditEntry]           = useState<any | null>(null);
  const [editSaving, setEditSaving]         = useState(false);

  // Discounts state
  const [discounts, setDiscounts]       = useState<any[]>([]);
  const [discTrainer, setDiscTrainer]   = useState('');
  const [discUser, setDiscUser]         = useState('');
  const [discTrainerQ, setDiscTrainerQ] = useState('');
  const [discUserQ, setDiscUserQ]       = useState('');
  const [discTrainerResults, setDiscTrainerResults] = useState<any[]>([]);
  const [discUserResults, setDiscUserResults]       = useState<any[]>([]);
  const [discType, setDiscType]   = useState<'percent' | 'flat'>('percent');
  const [discValue, setDiscValue] = useState('');
  const [discMaxUses, setDiscMaxUses] = useState('1');
  const [discExpiry, setDiscExpiry]   = useState('');
  const [discNote, setDiscNote]       = useState('');
  const [discSaving, setDiscSaving]   = useState(false);

  const load = () => {
    setLoading(true);
    adminGetSessions()
      .then(r => { const d = r.data as any; setSessions(d.sessions ?? d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const loadBookings = () => {
    client.get('/admin/session-bookings').then(r => setBookings(r.data.bookings || [])).catch(() => {});
  };

  const loadPermissions = () => {
    client.get('/admin/live-permissions').then(r => setPermissions(r.data.requests || [])).catch(() => {});
  };

  const loadApplications = () => {
    adminGetSessionApplications()
      .then(r => setApplications((r.data as any).applications || []))
      .catch(() => {});
  };

  const loadDiscounts = () => {
    client.get('/admin/session-discounts').then(r => setDiscounts(r.data.discounts || [])).catch(() => {});
  };

  const loadBoEntries = () => {
    client.get('/admin/back-office-entries').then(r => setBoEntries(r.data.entries || [])).catch(() => {});
  };

  const searchBoTrainer = async (q: string) => {
    if (q.length < 2) { setBoTrainerResults([]); return; }
    try {
      const r = await client.get(`/admin/user-search?q=${encodeURIComponent(q)}`);
      setBoTrainerResults(r.data.users || []);
    } catch {}
  };

  const createBoEntry = async () => {
    if (!boTrainerId || !boDescription || !boAmount || !boShare) {
      alert('Select trainer, enter description, amount and trainer share');
      return;
    }
    setBoSaving(true);
    try {
      await client.post('/admin/back-office-entries', {
        trainerId: boTrainerId,
        clientName: boClientName,
        description: boDescription,
        amountPaise: Math.round(Number(boAmount) * 100),
        trainerSharePaise: Math.round(Number(boShare) * 100),
        source: boSource,
        date: boDate || undefined,
        adminNote: boNote,
        status: boStatus,
      });
      setBoTrainerId(''); setBoTrainerQ(''); setBoClientName('');
      setBoDescription(''); setBoAmount(''); setBoShare('');
      setBoDate(''); setBoNote('');
      loadBoEntries();
      alert('Back office entry created!');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed');
    } finally {
      setBoSaving(false);
    }
  };

  const deleteBoEntry = async (id: string) => {
    if (!confirm('Delete this entry?')) return;
    try {
      await client.delete(`/admin/back-office-entries/${id}`);
      loadBoEntries();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed');
    }
  };

  const openEditEntry = (e: any) => {
    setEditEntry({
      _id: e._id,
      clientName: e.clientName || '',
      description: e.description || '',
      amountRs: String(Math.round(e.amountPaise / 100)),
      shareRs: String(Math.round(e.trainerSharePaise / 100)),
      source: e.source || 'cash',
      date: e.date ? new Date(e.date).toISOString().slice(0, 10) : '',
      adminNote: e.adminNote || '',
      status: e.status || 'paid',
    });
  };

  const saveEditEntry = async () => {
    if (!editEntry) return;
    setEditSaving(true);
    try {
      await client.put(`/admin/back-office-entries/${editEntry._id}`, {
        clientName: editEntry.clientName,
        description: editEntry.description,
        amountPaise: Math.round(Number(editEntry.amountRs) * 100),
        trainerSharePaise: Math.round(Number(editEntry.shareRs) * 100),
        source: editEntry.source,
        date: editEntry.date || undefined,
        adminNote: editEntry.adminNote,
        status: editEntry.status,
      });
      setEditEntry(null);
      loadBoEntries();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save');
    } finally {
      setEditSaving(false);
    }
  };

  const markBookingCompleted = async (id: string) => {
    if (!confirm('Mark this session as completed?')) return;
    setCompletingBookingId(id);
    try {
      await client.patch(`/admin/session-bookings/${id}/complete`);
      loadBookings();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed');
    } finally {
      setCompletingBookingId(null);
    }
  };

  const searchUsers = async (q: string, role: 'trainer' | 'user') => {
    if (q.length < 2) { role === 'trainer' ? setDiscTrainerResults([]) : setDiscUserResults([]); return; }
    try {
      const r = await client.get(`/admin/user-search?q=${encodeURIComponent(q)}`);
      if (role === 'trainer') setDiscTrainerResults(r.data.users || []);
      else setDiscUserResults(r.data.users || []);
    } catch {}
  };

  const createDiscount = async () => {
    if (!discTrainer || !discUser || !discValue) { alert('Select trainer, user and enter discount value'); return; }
    setDiscSaving(true);
    try {
      await client.post('/admin/session-discounts', {
        trainerId: discTrainer, userId: discUser,
        discountType: discType, discountValue: Number(discValue),
        maxUses: Number(discMaxUses) || 1,
        expiresAt: discExpiry || undefined, note: discNote || undefined,
      });
      setDiscTrainer(''); setDiscTrainerQ(''); setDiscUser(''); setDiscUserQ('');
      setDiscValue(''); setDiscMaxUses('1'); setDiscExpiry(''); setDiscNote('');
      loadDiscounts();
      alert('Discount created!');
    } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
    finally { setDiscSaving(false); }
  };

  const deleteDiscount = async (id: string) => {
    if (!confirm('Delete this discount?')) return;
    try { await client.delete(`/admin/session-discounts/${id}`); loadDiscounts(); }
    catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
  };

  useEffect(() => { load(); loadBookings(); loadPermissions(); loadApplications(); loadDiscounts(); loadBoEntries(); }, []);

  const openModal = (s: AdminSession) => {
    setSel(s);
    setForm({ status: s.status, adminNotes: s.adminNotes ?? '', scheduledAt: s.scheduledAt ? s.scheduledAt.slice(0, 16) : '' });
  };

  const save = async () => {
    if (!sel) return;
    setSaving(true);
    try {
      await adminUpdateSession(sel._id, { status: form.status, adminNotes: form.adminNotes || undefined, scheduledAt: form.scheduledAt || undefined });
      setSel(null);
      load();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const filtered = sessions.filter(s => {
    const mf = filter === 'all' ? true : s.status === filter;
    const ms = !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.email.toLowerCase().includes(search.toLowerCase()) || s.phone.includes(search);
    return mf && ms;
  });

  const pendingCount = sessions.filter(s => s.status === 'pending').length;

  const approveBooking = async (id: string) => {
    try {
      await client.patch(`/admin/session-bookings/${id}/approve`);
      loadBookings();
      alert('Session approved! Live class created and parties notified.');
    } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
  };

  const rejectBooking = async (id: string) => {
    const note = prompt('Reason for rejection (optional):');
    try {
      await client.patch(`/admin/session-bookings/${id}/reject`, { adminNote: note });
      loadBookings();
    } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
  };

  const approvePermission = async (id: string) => {
    try {
      await client.patch(`/admin/live-permissions/${id}/approve`);
      loadPermissions();
    } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
  };

  const rejectPermission = async (id: string) => {
    try {
      await client.patch(`/admin/live-permissions/${id}/reject`);
      loadPermissions();
    } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
  };

  const statusColor: Record<string, string> = {
    pending_payment: '#6b7280', paid: '#3b82f6', trainer_proposed: '#f59e0b',
    admin_approved: '#FF1E56', live: '#ef4444', completed: '#16a34a', cancelled: '#dc2626',
  };

  const pendingBookings      = bookings.filter(b => b.status === 'trainer_proposed').length;
  const pendingPermissions   = permissions.filter(p => p.status === 'pending').length;
  const pendingApplications  = applications.filter(a => a.status === 'trainer_proposed').length;

  const actApp = async (id: string, action: 'approve' | 'reject') => {
    setAppActionId(id);
    try {
      await adminUpdateSessionApplication(id, { action, adminNote: appNote[id] || '' });
      loadApplications();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed');
    } finally { setAppActionId(null); }
  };

  return (
    <>
      <div className="adm-sh">
        <h2>Sessions & Calls</h2>
        {(pendingBookings + pendingPermissions) > 0 && <span className="pill pill-yellow">⚡ {pendingBookings + pendingPermissions} Need Action</span>}
      </div>

      {/* Main tab selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {([
          { key: 'consultations', label: `Consultations (${sessions.length})` },
          { key: 'applications',  label: `✋ 1:1 Applications${pendingApplications > 0 ? ` (${pendingApplications} pending)` : ` (${applications.length})`}` },
          { key: 'bookings',      label: `1:1 Bookings${pendingBookings > 0 ? ` (${pendingBookings} pending)` : ` (${bookings.length})`}` },
          { key: 'permissions',   label: `Live Permissions${pendingPermissions > 0 ? ` (${pendingPermissions} pending)` : ''}` },
          { key: 'discounts',     label: `🏷️ Session Discounts (${discounts.length})` },
          { key: 'backoffice',    label: `📋 Back Office (${boEntries.length})` },
        ] as const).map(tab => (
          <button key={tab.key} onClick={() => setMainTab(tab.key)}
            style={{ padding: '8px 18px', borderRadius: 20, border: `1.5px solid ${mainTab === tab.key ? '#FF1E56' : '#e5e7eb'}`, background: mainTab === tab.key ? 'rgba(255,30,86,0.1)' : 'transparent', color: mainTab === tab.key ? '#FF1E56' : '#6b7280', fontWeight: mainTab === tab.key ? 700 : 500, fontSize: 13, cursor: 'pointer' }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── 1:1 SESSION APPLICATIONS TAB ── */}
      {mainTab === 'applications' && (
        <div>
          <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 16 }}>
            Customers who applied for a 1:1 session. When the trainer proposes a schedule it appears here for admin approval.
          </p>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            {['all', 'pending', 'trainer_proposed', 'approved', 'rejected', 'completed'].map(s => (
              <button key={s} onClick={() => setAppFilter(s)}
                style={{ padding: '5px 12px', borderRadius: 14, border: `1px solid ${appFilter === s ? '#FF1E56' : '#e5e7eb'}`, background: appFilter === s ? 'rgba(255,30,86,0.1)' : 'transparent', color: appFilter === s ? '#FF1E56' : '#6b7280', fontSize: 12, fontWeight: appFilter === s ? 700 : 400, cursor: 'pointer' }}>
                {s === 'all' ? 'All' : s.replace('_', ' ')}
              </button>
            ))}
            <button
              onClick={() => {
                const rows = applications.filter(a => appFilter === 'all' || a.status === appFilter);
                const headers = ['Client Name', 'Phone', 'Email', 'Trainer', 'Issue / Goal', 'Preferred Time', 'Message', 'Status', 'Proposed Schedule', 'Trainer Note', 'Admin Note', 'Date'];
                const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                const csv = [
                  headers.map(escape).join(','),
                  ...rows.map(a => [
                    a.clientName, a.clientPhone, a.clientEmail, a.trainerName,
                    a.issue, a.preferredTime ?? '', a.message ?? '',
                    a.status.replace(/_/g, ' '), a.proposedSchedule ?? '',
                    a.trainerNote ?? '', a.adminNote ?? '',
                    new Date(a.createdAt).toLocaleDateString('en-IN'),
                  ].map(escape).join(','))
                ].join('\r\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url; a.download = `1on1-applications-${appFilter}-${new Date().toISOString().slice(0,10)}.csv`;
                a.click(); URL.revokeObjectURL(url);
              }}
              style={{ marginLeft: 'auto', padding: '6px 16px', borderRadius: 14, border: '1.5px solid #16a34a', background: 'rgba(22,163,74,0.08)', color: '#16a34a', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              ⬇ Download Sheet
            </button>
          </div>
          {applications.filter(a => appFilter === 'all' || a.status === appFilter).length === 0 ? (
            <div style={{ color: '#6b7280', padding: '32px 0', textAlign: 'center', fontSize: 14 }}>No applications found</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {applications.filter(a => appFilter === 'all' || a.status === appFilter).map((a) => {
                const statusColor = a.status === 'approved' ? '#16a34a' : a.status === 'rejected' ? '#dc2626' : a.status === 'trainer_proposed' ? '#d97706' : a.status === 'completed' ? '#FF1E56' : '#6b7280';
                return (
                  <div key={a._id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: '18px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontWeight: 700, fontSize: 15, color: '#111' }}>{a.clientName}</span>
                          <span style={{ fontSize: 11 }}>→</span>
                          <span style={{ fontWeight: 700, color: '#FF1E56' }}>{a.trainerName}</span>
                          <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 700, background: `${statusColor}18`, color: statusColor }}>
                            {a.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: '#6b7280' }}>{a.clientPhone}{a.clientEmail ? ` · ${a.clientEmail}` : ''} · {new Date(a.createdAt).toLocaleDateString('en-IN')}</div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                      <div style={{ background: '#f8fafc', borderRadius: 8, padding: '10px 12px' }}>
                        <div style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>Issue / Goal</div>
                        <div style={{ fontSize: 13, color: '#374151' }}>{a.issue}</div>
                      </div>
                      {a.preferredTime && (
                        <div style={{ background: '#f8fafc', borderRadius: 8, padding: '10px 12px' }}>
                          <div style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>Preferred Time</div>
                          <div style={{ fontSize: 13, color: '#374151' }}>{a.preferredTime}</div>
                        </div>
                      )}
                      {a.message && (
                        <div style={{ background: '#f8fafc', borderRadius: 8, padding: '10px 12px', gridColumn: '1 / -1' }}>
                          <div style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>Additional Message</div>
                          <div style={{ fontSize: 13, color: '#374151' }}>{a.message}</div>
                        </div>
                      )}
                    </div>
                    {a.status === 'trainer_proposed' && a.proposedSchedule && (
                      <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 10, padding: '12px 14px', marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#d97706', marginBottom: 4 }}>Trainer Proposed Schedule</div>
                        <div style={{ fontSize: 13, color: '#92400e' }}>{a.proposedSchedule}</div>
                        {a.trainerNote && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>Note: {a.trainerNote}</div>}
                      </div>
                    )}
                    {a.status === 'approved' && a.agoraChannel && (
                      <div style={{ background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.25)', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', marginBottom: 2 }}>Agora Channel (Live Session)</div>
                        <code style={{ fontSize: 12, color: '#065f46' }}>{a.agoraChannel}</code>
                      </div>
                    )}
                    {a.status === 'trainer_proposed' && (
                      <div>
                        <textarea
                          value={appNote[a._id] || ''}
                          onChange={e => setAppNote(n => ({ ...n, [a._id]: e.target.value }))}
                          placeholder="Admin note (optional)…"
                          rows={2}
                          style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 8, padding: '8px 12px', fontSize: 13, resize: 'none', outline: 'none', marginBottom: 10, boxSizing: 'border-box' }}
                        />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={() => actApp(a._id, 'approve')} disabled={appActionId === a._id}
                            style={{ flex: 1, padding: '9px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                            {appActionId === a._id ? 'Processing…' : '✓ Approve & Generate Channel'}
                          </button>
                          <button onClick={() => actApp(a._id, 'reject')} disabled={appActionId === a._id}
                            style={{ padding: '9px 18px', background: 'rgba(239,68,68,0.08)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── 1:1 BOOKINGS TAB ── */}
      {mainTab === 'bookings' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            {['all','paid','trainer_proposed','admin_approved','completed','cancelled'].map(s => (
              <button key={s} onClick={() => setBookingFilter(s)}
                style={{ padding: '5px 12px', borderRadius: 14, border: `1px solid ${bookingFilter === s ? '#FF1E56' : '#e5e7eb'}`, background: bookingFilter === s ? 'rgba(255,30,86,0.1)' : 'transparent', color: bookingFilter === s ? '#FF1E56' : '#6b7280', fontSize: 12, fontWeight: bookingFilter === s ? 700 : 400, cursor: 'pointer' }}>
                {s === 'all' ? 'All' : s.replace('_', ' ')}
              </button>
            ))}
          </div>

          {bookings.filter(b => bookingFilter === 'all' || b.status === bookingFilter).length === 0 ? (
            <div style={{ color: '#6b7280', padding: '32px 0', textAlign: 'center', fontSize: 14 }}>No bookings found</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {bookings.filter(b => bookingFilter === 'all' || b.status === bookingFilter).map((b: any) => (
                <div key={b._id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: '18px 20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, fontSize: 15, color: '#111' }}>{b.client?.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 700 }}>→</span>
                        <span style={{ fontWeight: 700, fontSize: 15, color: '#FF1E56' }}>{b.trainer?.name}</span>
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 700, background: `${statusColor[b.status]}22`, color: statusColor[b.status] }}>{b.status.replace('_',' ')}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>{b.client?.email} · ₹{(b.amount/100).toLocaleString()}</div>
                      {b.clientNote && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>Note: {b.clientNote}</div>}
                    </div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>{fmtDate(b.createdAt)}</div>
                  </div>

                  {b.proposedSlots?.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#FF1E56', textTransform: 'uppercase', marginBottom: 8 }}>Proposed Time Slots</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {b.proposedSlots.map((slot: any, i: number) => (
                          <span key={i} style={{ background: '#f5f0ff', color: '#FF1E56', fontSize: 12, padding: '4px 12px', borderRadius: 8, fontWeight: 600 }}>
                            {new Date(slot.datetime).toLocaleString()} · {slot.duration}min
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {b.status === 'trainer_proposed' && (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button onClick={() => approveBooking(b._id)}
                        style={{ padding: '9px 20px', background: 'linear-gradient(135deg,#16a34a,#15803d)', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                        Approve & Create Live Session
                      </button>
                      <button onClick={() => rejectBooking(b._id)}
                        style={{ padding: '9px 18px', background: 'rgba(239,68,68,0.08)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                        Reject
                      </button>
                      <button onClick={() => markBookingCompleted(b._id)} disabled={completingBookingId === b._id}
                        style={{ padding: '9px 18px', background: 'rgba(22,163,74,0.08)', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                        {completingBookingId === b._id ? '…' : '✓ Mark Completed'}
                      </button>
                    </div>
                  )}
                  {(b.status === 'admin_approved' || b.status === 'live') && (
                    <div style={{ marginTop: 8 }}>
                      <button onClick={() => markBookingCompleted(b._id)} disabled={completingBookingId === b._id}
                        style={{ padding: '9px 20px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                        {completingBookingId === b._id ? 'Marking…' : '✓ Mark as Completed'}
                      </button>
                    </div>
                  )}
                  {b.confirmedSlot && (
                    <div style={{ fontSize: 13, color: '#16a34a', fontWeight: 600 }}>
                      Confirmed: {new Date(b.confirmedSlot.datetime).toLocaleString()} · {b.confirmedSlot.duration}min
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── LIVE PERMISSIONS TAB ── */}
      {mainTab === 'permissions' && (
        <div>
          <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 16 }}>Educators must get admin approval before going live for free each time.</p>
          {permissions.length === 0 ? (
            <div style={{ color: '#6b7280', padding: '32px 0', textAlign: 'center', fontSize: 14 }}>No permission requests</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {permissions.map((p: any) => (
                <div key={p._id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#111', marginBottom: 2 }}>{p.educator?.name}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>{p.educator?.email} · {fmtDate(p.createdAt)}</div>
                    {p.reason && <div style={{ fontSize: 13, color: '#374151', marginTop: 4 }}>Reason: {p.reason}</div>}
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 700, marginTop: 4, display: 'inline-block',
                      background: p.status === 'pending' ? 'rgba(245,158,11,0.12)' : p.status === 'approved' ? 'rgba(22,163,74,0.12)' : 'rgba(239,68,68,0.12)',
                      color: p.status === 'pending' ? '#d97706' : p.status === 'approved' ? '#16a34a' : '#dc2626' }}>
                      {p.status}
                    </span>
                    {p.status === 'approved' && p.expiresAt && (
                      <span style={{ fontSize: 11, color: '#6b7280', marginLeft: 8 }}>Expires: {new Date(p.expiresAt).toLocaleTimeString()}</span>
                    )}
                  </div>
                  {p.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => approvePermission(p._id)}
                        style={{ padding: '8px 16px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                        Approve
                      </button>
                      <button onClick={() => rejectPermission(p._id)}
                        style={{ padding: '8px 14px', background: 'rgba(239,68,68,0.08)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── SESSION DISCOUNTS TAB ── */}
      {mainTab === 'discounts' && (
        <div>
          <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 20 }}>
            Grant a specific user a custom discount on sessions with a specific trainer. The discount is applied server-side when they book.
          </p>

          {/* Create discount form */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20, marginBottom: 24 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 16 }}>Create Discount</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>

              {/* Trainer picker */}
              <div style={{ position: 'relative' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Trainer *</label>
                {discTrainerQ && discTrainer ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,30,86,0.07)', border: '1.5px solid #FF1E56', borderRadius: 8, padding: '8px 12px' }}>
                    <span style={{ fontSize: 13, color: '#111', fontWeight: 600, flex: 1 }}>{discTrainerQ}</span>
                    <button onClick={() => { setDiscTrainer(''); setDiscTrainerQ(''); }} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 16, padding: 0 }}>×</button>
                  </div>
                ) : (
                  <>
                    <input value={discTrainerQ} onChange={e => { setDiscTrainerQ(e.target.value); setDiscTrainer(''); searchUsers(e.target.value, 'trainer'); }}
                      placeholder="Search trainer name or email…"
                      style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
                    {discTrainerResults.length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.12)', marginTop: 2 }}>
                        {discTrainerResults.map((u: any) => (
                          <button key={u._id} onClick={() => { setDiscTrainer(u._id); setDiscTrainerQ(u.name + ' (' + u.email + ')'); setDiscTrainerResults([]); }}
                            style={{ width: '100%', padding: '10px 12px', background: 'none', border: 'none', borderBottom: '1px solid #f3f4f6', cursor: 'pointer', textAlign: 'left', fontSize: 13 }}>
                            <strong>{u.name}</strong> <span style={{ color: '#6b7280' }}>{u.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* User picker */}
              <div style={{ position: 'relative' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>User *</label>
                {discUserQ && discUser ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,30,86,0.07)', border: '1.5px solid #FF1E56', borderRadius: 8, padding: '8px 12px' }}>
                    <span style={{ fontSize: 13, color: '#111', fontWeight: 600, flex: 1 }}>{discUserQ}</span>
                    <button onClick={() => { setDiscUser(''); setDiscUserQ(''); }} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 16, padding: 0 }}>×</button>
                  </div>
                ) : (
                  <>
                    <input value={discUserQ} onChange={e => { setDiscUserQ(e.target.value); setDiscUser(''); searchUsers(e.target.value, 'user'); }}
                      placeholder="Search user name, email or phone…"
                      style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
                    {discUserResults.length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.12)', marginTop: 2 }}>
                        {discUserResults.map((u: any) => (
                          <button key={u._id} onClick={() => { setDiscUser(u._id); setDiscUserQ(u.name + ' (' + u.email + ')'); setDiscUserResults([]); }}
                            style={{ width: '100%', padding: '10px 12px', background: 'none', border: 'none', borderBottom: '1px solid #f3f4f6', cursor: 'pointer', textAlign: 'left', fontSize: 13 }}>
                            <strong>{u.name}</strong> <span style={{ color: '#6b7280' }}>{u.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Discount type */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Discount Type *</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['percent', 'flat'] as const).map(t => (
                    <button key={t} onClick={() => setDiscType(t)}
                      style={{ flex: 1, padding: '8px', borderRadius: 8, border: `1.5px solid ${discType === t ? '#FF1E56' : '#d1d5db'}`, background: discType === t ? 'rgba(255,30,86,0.08)' : '#fff', color: discType === t ? '#FF1E56' : '#374151', fontWeight: discType === t ? 700 : 500, fontSize: 13, cursor: 'pointer' }}>
                      {t === 'percent' ? '% Percent' : '₹ Flat (₹)'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Discount value */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                  {discType === 'percent' ? 'Percent Off (1–100)' : 'Flat Discount (₹)'} *
                </label>
                <input type="number" value={discValue} onChange={e => setDiscValue(e.target.value)}
                  placeholder={discType === 'percent' ? 'e.g. 20' : 'e.g. 500'}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
                {discType === 'flat' && discValue && (
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 3 }}>= ₹{Number(discValue).toLocaleString('en-IN')} off total</div>
                )}
              </div>

              {/* Max uses */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Max Uses</label>
                <input type="number" min="1" value={discMaxUses} onChange={e => setDiscMaxUses(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>

              {/* Expiry */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Expiry Date (optional)</label>
                <input type="date" value={discExpiry} onChange={e => setDiscExpiry(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>

              {/* Note */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Note (optional)</label>
                <input value={discNote} onChange={e => setDiscNote(e.target.value)} placeholder="e.g. First-time client, loyalty reward…"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>
            </div>

            <button onClick={createDiscount} disabled={discSaving}
              style={{ marginTop: 16, padding: '10px 28px', background: discSaving ? '#9ca3af' : '#FF1E56', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: discSaving ? 'not-allowed' : 'pointer' }}>
              {discSaving ? 'Creating…' : 'Create Discount'}
            </button>
          </div>

          {/* Existing discounts */}
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 12 }}>Active Discounts ({discounts.length})</div>
          {discounts.length === 0 ? (
            <div style={{ color: '#6b7280', textAlign: 'center', padding: '32px 0', fontSize: 14 }}>No discounts created yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {discounts.map((d: any) => {
                const used = d.usedCount >= d.maxUses;
                const expired = d.expiresAt && new Date(d.expiresAt) < new Date();
                return (
                  <div key={d._id} style={{ background: '#fff', border: `1px solid ${used || expired ? '#fecaca' : '#e5e7eb'}`, borderRadius: 12, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, fontSize: 15, color: '#FF1E56' }}>
                          {d.discountType === 'percent' ? `${d.discountValue}% OFF` : `₹${(d.discountValue / 100).toLocaleString('en-IN')} OFF`}
                        </span>
                        {(used || expired) && (
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', background: 'rgba(239,68,68,0.08)', padding: '2px 7px', borderRadius: 10 }}>
                            {used ? 'USED UP' : 'EXPIRED'}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 13, color: '#374151', marginBottom: 2 }}>
                        <strong>Trainer:</strong> {d.trainer?.name} <span style={{ color: '#6b7280' }}>({d.trainer?.email})</span>
                      </div>
                      <div style={{ fontSize: 13, color: '#374151', marginBottom: 2 }}>
                        <strong>User:</strong> {d.user?.name} <span style={{ color: '#6b7280' }}>({d.user?.email})</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>
                        Uses: {d.usedCount}/{d.maxUses}
                        {d.expiresAt ? ` · Expires: ${new Date(d.expiresAt).toLocaleDateString('en-IN')}` : ' · No expiry'}
                        {d.note ? ` · ${d.note}` : ''}
                      </div>
                    </div>
                    <button onClick={() => deleteDiscount(d._id)}
                      style={{ padding: '6px 14px', background: 'rgba(239,68,68,0.08)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>
                      Delete
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── BACK OFFICE ENTRIES TAB ── */}
      {mainTab === 'backoffice' && (
        <div>
          <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 20 }}>
            Record sessions or payments received outside the normal booking flow (e.g. cash, bank transfer). These entries appear in the trainer's dashboard earnings.
          </p>

          {/* Create form */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20, marginBottom: 24 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 16 }}>Add Back Office Entry</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>

              {/* Trainer picker */}
              <div style={{ position: 'relative' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Trainer *</label>
                {boTrainerQ && boTrainerId ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,30,86,0.07)', border: '1.5px solid #FF1E56', borderRadius: 8, padding: '8px 12px' }}>
                    <span style={{ fontSize: 13, color: '#111', fontWeight: 600, flex: 1 }}>{boTrainerQ}</span>
                    <button onClick={() => { setBoTrainerId(''); setBoTrainerQ(''); }} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 16, padding: 0 }}>×</button>
                  </div>
                ) : (
                  <>
                    <input value={boTrainerQ} onChange={e => { setBoTrainerQ(e.target.value); setBoTrainerId(''); searchBoTrainer(e.target.value); }}
                      placeholder="Search trainer name or email…"
                      style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
                    {boTrainerResults.length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.12)', marginTop: 2 }}>
                        {boTrainerResults.map((u: any) => (
                          <button key={u._id} onClick={() => { setBoTrainerId(u._id); setBoTrainerQ(u.name + ' (' + u.email + ')'); setBoTrainerResults([]); }}
                            style={{ width: '100%', padding: '10px 12px', background: 'none', border: 'none', borderBottom: '1px solid #f3f4f6', cursor: 'pointer', textAlign: 'left', fontSize: 13 }}>
                            <strong>{u.name}</strong> <span style={{ color: '#6b7280' }}>{u.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Client name */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Client Name</label>
                <input value={boClientName} onChange={e => setBoClientName(e.target.value)} placeholder="Who was the session with?"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>

              {/* Description */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Description / Session Title *</label>
                <input value={boDescription} onChange={e => setBoDescription(e.target.value)} placeholder="e.g. Kundli Reading — 60 min, Crystal Healing Session"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>

              {/* Total amount */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Total Amount Received (₹) *</label>
                <input type="number" value={boAmount} onChange={e => { setBoAmount(e.target.value); setBoShare(e.target.value); }}
                  placeholder="e.g. 2000"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>

              {/* Trainer share */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Trainer's Share (₹) *</label>
                <input type="number" value={boShare} onChange={e => setBoShare(e.target.value)} placeholder="e.g. 1000"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
                {boAmount && boShare && Number(boAmount) > 0 && (
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 3 }}>
                    BSH keeps: ₹{(Number(boAmount) - Number(boShare)).toLocaleString('en-IN')} · Trainer gets: ₹{Number(boShare).toLocaleString('en-IN')}
                  </div>
                )}
              </div>

              {/* Source */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Payment Source</label>
                <select value={boSource} onChange={e => setBoSource(e.target.value as any)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, background: '#fff', boxSizing: 'border-box' }}>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {/* Date */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Session / Payment Date</label>
                <input type="date" value={boDate} onChange={e => setBoDate(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>

              {/* Status */}
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Status</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['paid', 'pending'] as const).map(s => (
                    <button key={s} onClick={() => setBoStatus(s)}
                      style={{ flex: 1, padding: '8px', borderRadius: 8, border: `1.5px solid ${boStatus === s ? '#FF1E56' : '#d1d5db'}`, background: boStatus === s ? 'rgba(255,30,86,0.08)' : '#fff', color: boStatus === s ? '#FF1E56' : '#374151', fontWeight: boStatus === s ? 700 : 500, fontSize: 13, cursor: 'pointer' }}>
                      {s === 'paid' ? '✅ Paid' : '⏳ Pending'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Admin note */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Admin Note (optional)</label>
                <input value={boNote} onChange={e => setBoNote(e.target.value)} placeholder="Internal note…"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
              </div>
            </div>

            <button onClick={createBoEntry} disabled={boSaving}
              style={{ marginTop: 16, padding: '10px 28px', background: boSaving ? '#9ca3af' : '#FF1E56', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: boSaving ? 'not-allowed' : 'pointer' }}>
              {boSaving ? 'Saving…' : '+ Add Entry'}
            </button>
          </div>

          {/* Existing entries */}
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 12 }}>All Back Office Entries ({boEntries.length})</div>
          {boEntries.length === 0 ? (
            <div style={{ color: '#6b7280', textAlign: 'center', padding: '32px 0', fontSize: 14 }}>No entries yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {boEntries.map((e: any) => (
                <div key={e._id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, fontSize: 15, color: '#111' }}>{e.description}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
                        background: e.status === 'paid' ? 'rgba(22,163,74,0.1)' : 'rgba(245,158,11,0.1)',
                        color: e.status === 'paid' ? '#16a34a' : '#d97706' }}>
                        {e.status === 'paid' ? '✅ Paid' : '⏳ Pending'}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: '#374151', marginBottom: 2 }}>
                      <strong>Trainer:</strong> {e.trainer?.name} <span style={{ color: '#6b7280' }}>({e.trainer?.email})</span>
                      {e.clientName && <span> · <strong>Client:</strong> {e.clientName}</span>}
                    </div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                      Total: ₹{Math.round(e.amountPaise / 100).toLocaleString('en-IN')} · Trainer share: <strong style={{ color: '#FF1E56' }}>₹{Math.round(e.trainerSharePaise / 100).toLocaleString('en-IN')}</strong>
                      {' · '}{e.source?.replace('_', ' ')}
                      {e.date ? ` · ${new Date(e.date).toLocaleDateString('en-IN')}` : ''}
                    </div>
                    {e.adminNote && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 3 }}>Note: {e.adminNote}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={() => openEditEntry(e)}
                      style={{ padding: '6px 14px', background: 'rgba(59,130,246,0.08)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 8, fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>
                      Edit
                    </button>
                    <button onClick={() => deleteBoEntry(e._id)}
                      style={{ padding: '6px 14px', background: 'rgba(239,68,68,0.08)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── CONSULTATIONS TAB ── */}
      {mainTab === 'consultations' && (<>
      <div className="adm-sh">
        <h2 style={{fontSize:16, margin:0}}>Consultation Requests ({sessions.length})</h2>
        {pendingCount > 0 && <span className="pill pill-yellow">⚡ {pendingCount} Pending</span>}
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
        {[
          { l: 'Pending',   v: sessions.filter(s => s.status === 'pending').length,   c: '#eab308' },
          { l: 'Scheduled', v: sessions.filter(s => s.status === 'scheduled').length, c: '#FF6A00' },
          { l: 'Completed', v: sessions.filter(s => s.status === 'completed').length, c: '#22c55e' },
          { l: 'Free Calls',v: sessions.filter(s => s.type === 'free_call').length,   c: '#3b82f6' },
        ].map(s => (
          <div key={s.l} className="adm-card" style={{ flex: 1, minWidth: 110, padding: '12px 16px' }}>
            <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase' }}>{s.l}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: s.c, marginTop: 4 }}>{s.v}</div>
          </div>
        ))}
      </div>

      <div className="adm-toolbar">
        <div className="adm-search">
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input placeholder="Search name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {['all', 'pending', 'contacted', 'scheduled', 'completed', 'cancelled'].map(f => (
            <button key={f} className={`adm-btn adm-btn-sm ${filter === f ? 'adm-btn-primary' : 'adm-btn-ghost'}`} onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
          <button className="adm-btn adm-btn-sm adm-btn-ghost" onClick={() => {
            const BOM = '﻿';
            const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
            const rows = filtered.map(s => [s.name, s.email, s.phone, s.type || '', s.status, s.scheduledAt ? fmtDate(s.scheduledAt) : '', fmtDate(s.createdAt)].map(esc).join(','));
            const csv = BOM + ['Name,Email,Phone,Type,Status,Scheduled At,Submitted', ...rows].join('\r\n');
            const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
            Object.assign(document.createElement('a'), { href: url, download: `consultations_${new Date().toISOString().slice(0,10)}.csv` }).click();
            URL.revokeObjectURL(url);
          }}>⬇ CSV</button>
        </div>
      </div>

      <div className="adm-card" style={{ padding: 0 }}>
        {loading
          ? <div className="adm-loading"><div className="adm-spinner" /><span>Loading…</span></div>
          : filtered.length === 0 ? <div className="adm-empty">No sessions found</div>
          : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Name</th><th>Contact</th><th>Type</th><th>Issues</th><th>Status</th><th>Date</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(s => (
                    <tr key={s._id}>
                      <td style={{ fontWeight: 600, color: '#e2e8f0' }}>{s.name}</td>
                      <td>
                        <div style={{ color: '#94a3b8', fontSize: 12 }}>{s.email}</div>
                        <div style={{ color: '#64748b', fontSize: 12 }}>{s.phone}</div>
                      </td>
                      <td>
                        <span className={`pill ${s.type === 'free_call' ? 'pill-blue' : 'pill-purple'}`}>
                          {s.type === 'free_call' ? 'Free Call' : 'Private'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                          {s.issues.slice(0, 2).map(i => <span key={i} className="pill pill-gray" style={{ fontSize: 10 }}>{i}</span>)}
                          {s.issues.length > 2 && <span style={{ fontSize: 10, color: '#64748b' }}>+{s.issues.length - 2}</span>}
                        </div>
                      </td>
                      <td><span className={`pill ${S_COLOR[s.status] ?? 'pill-gray'}`}>{s.status}</span></td>
                      <td style={{ color: '#64748b', fontSize: 12 }}>{fmtDate(s.createdAt)}</td>
                      <td>
                        <button className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => openModal(s)}>Update</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>

      {sel && ReactDOM.createPortal(
        <div className="adm-overlay" onClick={e => e.target === e.currentTarget && setSel(null)}>
          <div className="adm-modal">
            <div className="adm-modal-hd">
              <h3>Update — {sel.name}</h3>
              <button className="adm-modal-x" onClick={() => setSel(null)}>×</button>
            </div>

            <div style={{ background: '#13102b', borderRadius: 10, padding: 12, marginBottom: 14, fontSize: 13 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[{ l: 'Email', v: sel.email }, { l: 'Phone', v: sel.phone }, { l: 'DOB', v: sel.dob ?? '—' }, { l: 'Type', v: sel.type === 'free_call' ? 'Free Call' : 'Private' }].map(r => (
                  <div key={r.l}>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{r.l}</div>
                    <div style={{ color: '#e2e8f0', fontWeight: 500 }}>{r.v}</div>
                  </div>
                ))}
              </div>
              {sel.issues.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 11, color: '#64748b', marginBottom: 5 }}>Issues</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {sel.issues.map(i => <span key={i} className="pill pill-purple" style={{ fontSize: 11 }}>{i}</span>)}
                  </div>
                </div>
              )}
              {sel.detail && <div style={{ marginTop: 10, fontSize: 12, color: '#94a3b8' }}>{sel.detail}</div>}
            </div>

            <div className="adm-fg">
              <label>Status</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                {['pending', 'contacted', 'scheduled', 'completed', 'cancelled'].map(s => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>

            <div className="adm-fg">
              <label>Schedule Date/Time</label>
              <input type="datetime-local" value={form.scheduledAt} onChange={e => setForm({ ...form, scheduledAt: e.target.value })} />
            </div>

            <div className="adm-fg">
              <label>Admin Notes</label>
              <textarea value={form.adminNotes} onChange={e => setForm({ ...form, adminNotes: e.target.value })} placeholder="Internal notes…" />
            </div>

            <div className="adm-modal-actions">
              <button className="adm-btn adm-btn-ghost" onClick={() => setSel(null)}>Cancel</button>
              <button className="adm-btn adm-btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
      </>)}

      {/* ── BACK OFFICE EDIT MODAL ── */}
      {editEntry && ReactDOM.createPortal(
        <div className="adm-overlay" onClick={e => e.target === e.currentTarget && setEditEntry(null)}>
          <div className="adm-modal" style={{ maxWidth: 520 }}>
            <div className="adm-modal-hd">
              <h3>Edit Back Office Entry</h3>
              <button className="adm-modal-x" onClick={() => setEditEntry(null)}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="adm-fg">
                  <label>Description / Session Title *</label>
                  <input value={editEntry.description} onChange={e => setEditEntry({ ...editEntry, description: e.target.value })} placeholder="e.g. Kundli Reading — 60 min" />
                </div>
              </div>
              <div className="adm-fg">
                <label>Client Name</label>
                <input value={editEntry.clientName} onChange={e => setEditEntry({ ...editEntry, clientName: e.target.value })} placeholder="Who was the session with?" />
              </div>
              <div className="adm-fg">
                <label>Payment Source</label>
                <select value={editEntry.source} onChange={e => setEditEntry({ ...editEntry, source: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="adm-fg">
                <label>Total Amount Received (₹) *</label>
                <input type="number" value={editEntry.amountRs} onChange={e => setEditEntry({ ...editEntry, amountRs: e.target.value })} placeholder="e.g. 2000" />
              </div>
              <div className="adm-fg">
                <label>Trainer's Share (₹) *</label>
                <input type="number" value={editEntry.shareRs} onChange={e => setEditEntry({ ...editEntry, shareRs: e.target.value })} placeholder="e.g. 1000" />
                {editEntry.amountRs && editEntry.shareRs && (
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 3 }}>
                    BSH keeps: ₹{(Number(editEntry.amountRs) - Number(editEntry.shareRs)).toLocaleString('en-IN')}
                  </div>
                )}
              </div>
              <div className="adm-fg">
                <label>Date</label>
                <input type="date" value={editEntry.date} onChange={e => setEditEntry({ ...editEntry, date: e.target.value })} />
              </div>
              <div className="adm-fg">
                <label>Status</label>
                <select value={editEntry.status} onChange={e => setEditEntry({ ...editEntry, status: e.target.value })}>
                  <option value="paid">✅ Paid (trainer received)</option>
                  <option value="pending">⏳ Pending (yet to pay trainer)</option>
                </select>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="adm-fg">
                  <label>Admin Note</label>
                  <textarea value={editEntry.adminNote} onChange={e => setEditEntry({ ...editEntry, adminNote: e.target.value })} placeholder="Internal note…" rows={2} />
                </div>
              </div>
            </div>

            <div className="adm-modal-actions">
              <button className="adm-btn adm-btn-ghost" onClick={() => setEditEntry(null)}>Cancel</button>
              <button className="adm-btn adm-btn-primary" onClick={saveEditEntry} disabled={editSaving}>{editSaving ? 'Saving…' : 'Save Changes'}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default AdminSessions;
