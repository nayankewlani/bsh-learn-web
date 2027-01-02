import React, { useEffect, useState, useCallback } from 'react';
import {
  adminGetSubAdmins, adminCreateSubAdmin, adminUpdateSubAdminPerms,
  adminToggleSubAdmin, adminDeleteSubAdmin, type SubAdminPermission,
} from '../../api/admin';

const ALL_PERMISSIONS: { key: SubAdminPermission; label: string; desc: string }[] = [
  { key: 'courses',       label: 'Courses',        desc: 'Add / edit / delete courses, chapters, lessons' },
  { key: 'live_classes',  label: 'Live Classes',   desc: 'Schedule and manage live sessions' },
  { key: 'affiliations',  label: 'Affiliations',   desc: 'MOU, educator applications, memberships' },
  { key: 'support',       label: 'Support',        desc: 'View users, resolve bookings and complaints' },
  { key: 'finance',       label: 'Finance',        desc: 'View earnings and payout reports (read-only)' },
  { key: 'notifications', label: 'Notifications',  desc: 'Send push and broadcast notifications' },
  { key: 'store',         label: 'Store',          desc: 'Manage store products and inventory' },
  { key: 'users',         label: 'Users',          desc: 'View and manage student / educator accounts' },
  { key: 'content',       label: 'Content',        desc: 'Hero banners, home classes, media library' },
];

interface SubAdmin {
  _id: string; name: string; email: string; avatar?: string;
  isActive: boolean; subAdminPermissions: SubAdminPermission[]; createdAt: string;
}

const AdminSubAdmins: React.FC = () => {
  const [subAdmins, setSubAdmins]   = useState<SubAdmin[]>([]);
  const [loading, setLoading]       = useState(true);
  const [showForm, setShowForm]     = useState(false);
  const [editTarget, setEditTarget] = useState<SubAdmin | null>(null);
  const [deleting, setDeleting]     = useState('');

  // Form state
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<Set<SubAdminPermission>>(new Set());
  const [saving, setSaving]     = useState(false);
  const [err, setErr]           = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await adminGetSubAdmins(); setSubAdmins(r.data.subAdmins ?? []); } catch { /* */ }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const togglePerm = (p: SubAdminPermission) =>
    setSelectedPerms(prev => { const n = new Set(prev); n.has(p) ? n.delete(p) : n.add(p); return n; });

  const openCreate = () => {
    setEditTarget(null); setName(''); setEmail(''); setPassword('');
    setSelectedPerms(new Set()); setErr(''); setShowForm(true);
  };

  const openEdit = (sa: SubAdmin) => {
    setEditTarget(sa); setName(sa.name); setEmail(sa.email); setPassword('');
    setSelectedPerms(new Set(sa.subAdminPermissions)); setErr(''); setShowForm(true);
  };

  const handleSave = async () => {
    setErr('');
    if (!name.trim() || !email.trim() || (!editTarget && !password.trim())) {
      setErr('Name, email and password are required'); return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        await adminUpdateSubAdminPerms(editTarget._id, [...selectedPerms]);
      } else {
        await adminCreateSubAdmin({ name, email, password, permissions: [...selectedPerms] });
      }
      setShowForm(false); load();
    } catch (e: any) {
      setErr(e?.response?.data?.message ?? 'Failed to save');
    }
    setSaving(false);
  };

  const handleToggle = async (sa: SubAdmin) => {
    try { await adminToggleSubAdmin(sa._id); load(); } catch { /* */ }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remove this sub-admin?')) return;
    setDeleting(id);
    try { await adminDeleteSubAdmin(id); load(); } catch { /* */ }
    setDeleting('');
  };

  return (
    <div style={{ padding: '24px', maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Sub-Admin Management</h2>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>
            Create team members with restricted access to specific sections
          </p>
        </div>
        <button onClick={openCreate} style={styles.btnPrimary}>+ Add Sub-Admin</button>
      </div>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading...</p>
      ) : subAdmins.length === 0 ? (
        <div style={styles.emptyBox}>
          <div style={{ fontSize: 40 }}>🔐</div>
          <p style={{ margin: '8px 0 0', color: '#64748b' }}>No sub-admins yet. Create one to delegate access.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {subAdmins.map(sa => (
            <div key={sa._id} style={{ ...styles.card, opacity: sa.isActive ? 1 : 0.6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1 }}>
                <div style={styles.avatar}>{sa.name.charAt(0).toUpperCase()}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{sa.name}</span>
                    <span style={{ ...styles.pill, background: sa.isActive ? '#dcfce7' : '#fee2e2', color: sa.isActive ? '#16a34a' : '#dc2626' }}>
                      {sa.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>{sa.email}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {sa.subAdminPermissions.length === 0
                      ? <span style={{ fontSize: 12, color: '#94a3b8' }}>No permissions assigned</span>
                      : sa.subAdminPermissions.map(p => (
                          <span key={p} style={styles.permPill}>
                            {ALL_PERMISSIONS.find(x => x.key === p)?.label ?? p}
                          </span>
                        ))
                    }
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button onClick={() => openEdit(sa)} style={styles.btnSecondary}>Edit Permissions</button>
                <button onClick={() => handleToggle(sa)} style={{ ...styles.btnSecondary, background: sa.isActive ? '#fef9c3' : '#f0fdf4' }}>
                  {sa.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button onClick={() => handleDelete(sa._id)} disabled={deleting === sa._id} style={{ ...styles.btnSecondary, color: '#dc2626', borderColor: '#fca5a5' }}>
                  {deleting === sa._id ? '...' : 'Remove'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div style={styles.overlay} onClick={() => setShowForm(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 20px', fontSize: 18 }}>
              {editTarget ? `Edit: ${editTarget.name}` : 'Create Sub-Admin'}
            </h3>

            {!editTarget && (
              <>
                <label style={styles.label}>Full Name</label>
                <input style={styles.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Priya Sharma" />
                <label style={styles.label}>Email</label>
                <input style={styles.input} value={email} onChange={e => setEmail(e.target.value)} placeholder="priya@bshhealers.com" type="email" />
                <label style={styles.label}>Password</label>
                <input style={styles.input} value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 6 characters" type="password" />
              </>
            )}

            <label style={{ ...styles.label, marginTop: editTarget ? 0 : 16 }}>Assign Permissions</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
              {ALL_PERMISSIONS.map(p => (
                <label key={p.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', padding: '10px 12px', borderRadius: 8, border: `1.5px solid ${selectedPerms.has(p.key) ? '#7c3aed' : '#e2e8f0'}`, background: selectedPerms.has(p.key) ? '#f5f3ff' : '#fff' }}>
                  <input type="checkbox" checked={selectedPerms.has(p.key)} onChange={() => togglePerm(p.key)} style={{ marginTop: 2 }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{p.label}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{p.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {err && <p style={{ color: '#dc2626', fontSize: 13, marginTop: 12 }}>{err}</p>}

            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button onClick={handleSave} disabled={saving} style={{ ...styles.btnPrimary, flex: 1 }}>
                {saving ? 'Saving...' : editTarget ? 'Update Permissions' : 'Create Sub-Admin'}
              </button>
              <button onClick={() => setShowForm(false)} style={{ ...styles.btnSecondary, flex: 1 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  btnPrimary:  { padding: '9px 18px', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: 14 },
  btnSecondary:{ padding: '7px 14px', background: '#f8fafc', color: '#374151', border: '1px solid #e2e8f0', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: 13 },
  card:        { background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  emptyBox:    { textAlign: 'center', padding: '60px 24px', background: '#f8fafc', borderRadius: 12, border: '1px dashed #e2e8f0' },
  avatar:      { width: 44, height: 44, borderRadius: '50%', background: '#7c3aed', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 18, flexShrink: 0 },
  pill:        { fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 },
  permPill:    { fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 20, background: '#ede9fe', color: '#6d28d9' },
  overlay:     { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 },
  modal:       { background: '#fff', borderRadius: 16, padding: 28, width: '100%', maxWidth: 500, maxHeight: '90vh', overflowY: 'auto' },
  label:       { display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6, marginTop: 14 },
  input:       { width: '100%', padding: '9px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' },
};

export default AdminSubAdmins;
