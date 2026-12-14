import React, { useEffect, useRef, useState } from 'react';
import client from '../../api/client';

const API_BASE = (client.defaults.baseURL ?? '').replace('/api', '');

interface HealingTool {
  _id: string;
  toolId: number;
  category: string;
  title: string;
  desc: string;
  duration: string;
  type: string;
  free: boolean;
  g1: string;
  g2: string;
  interactive?: string;
  scripts: string[];
  thumbnail?: string;
  isActive: boolean;
  order: number;
}

const CATEGORIES = ['Breathing', 'Focus', 'Sleep', 'Healing', 'Student'];
const TYPES = ['INTERACTIVE', 'GUIDED', 'TIMER', 'AUDIO', 'HYPNOSIS'];

const EMPTY: Omit<HealingTool, '_id'> = {
  toolId: 0, category: 'Healing', title: '', desc: '', duration: '10 min',
  type: 'GUIDED', free: false, g1: '#4facfe', g2: '#00f2fe',
  interactive: '', scripts: [], thumbnail: '', isActive: true, order: 0,
};

const FEATURED_TILES = [
  { name: 'Healing Exercises', key: 'healing-exercises' },
  { name: 'Sound Healing',     key: 'sound-healing' },
  { name: 'Angel Guidance',    key: 'angel-guidance' },
  { name: 'Candle Healing',    key: 'candle-healing' },
];

const AdminHealingTools: React.FC = () => {
  const [tools, setTools]       = useState<HealingTool[]>([]);
  const [loading, setLoading]   = useState(true);
  const [filterCat, setFilterCat] = useState('All');
  const [search, setSearch]     = useState('');
  const [editing, setEditing]   = useState<HealingTool | null>(null);
  const [form, setForm]         = useState({ ...EMPTY });
  const [scriptsText, setScriptsText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving]     = useState(false);
  const [seeding, setSeeding]   = useState(false);
  const [err, setErr]           = useState('');
  const [tab, setTab]           = useState<'info'|'scripts'>('info');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/healing-tools/admin/all');
      setTools(data.tools ?? []);
    } catch { setTools([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const categories = ['All', ...CATEGORIES];
  const visible = tools
    .filter(t => filterCat === 'All' || t.category === filterCat)
    .filter(t => !search || t.title.toLowerCase().includes(search.toLowerCase()));

  const openEdit = (tool: HealingTool) => {
    setEditing(tool);
    setForm({ ...tool });
    setScriptsText(tool.scripts.join('\n'));
    setTab('info');
    setErr('');
    setModalOpen(true);
  };

  const openCreate = () => {
    const nextId = tools.length > 0 ? Math.max(...tools.map(t => t.toolId)) + 1 : 1;
    setEditing(null);
    setForm({ ...EMPTY, toolId: nextId, order: nextId });
    setScriptsText('');
    setTab('info');
    setErr('');
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); };

  const handleSave = async () => {
    if (!form.title.trim()) return setErr('Title is required');
    if (!form.toolId) return setErr('Tool ID is required');
    setSaving(true); setErr('');
    try {
      const payload = {
        ...form,
        scripts: scriptsText.split('\n').map(s => s.trim()).filter(Boolean),
      };
      if (editing) {
        await client.put(`/healing-tools/admin/${editing._id}`, payload);
      } else {
        await client.post('/healing-tools/admin', payload);
      }
      await load();
      closeModal();
    } catch (e: any) {
      setErr(e?.response?.data?.message ?? 'Save failed');
    }
    setSaving(false);
  };

  const handleDelete = async (tool: HealingTool) => {
    if (!confirm(`Delete "${tool.title}"?`)) return;
    try {
      await client.delete(`/healing-tools/admin/${tool._id}`);
      setTools(prev => prev.filter(t => t._id !== tool._id));
    } catch { alert('Delete failed'); }
  };

  const handleToggleActive = async (tool: HealingTool) => {
    try {
      const { data } = await client.put(`/healing-tools/admin/${tool._id}`, { isActive: !tool.isActive });
      setTools(prev => prev.map(t => t._id === tool._id ? data.tool : t));
    } catch { alert('Update failed'); }
  };

  const handleSeed = async () => {
    if (!confirm('Seed 20 default healing tools from the app? Only works if DB is empty.')) return;
    setSeeding(true);
    try {
      const { data } = await client.post('/healing-tools/admin/seed');
      alert(data.message);
      await load();
    } catch (e: any) {
      alert(e?.response?.data?.message ?? 'Seed failed');
    }
    setSeeding(false);
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await client.post('/healing-tools/admin/upload-thumbnail', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm(f => ({ ...f, thumbnail: `${API_BASE}${data.url}` }));
    } catch { setErr('Image upload failed'); }
    setUploading(false);
  };

  const thumbUrl = (tool: HealingTool) =>
    tool.thumbnail ? tool.thumbnail : '';

  const typeColor: Record<string, string> = {
    INTERACTIVE: '#3b82f6', GUIDED: '#10b981', TIMER: '#f59e0b',
    AUDIO: '#8b5cf6', HYPNOSIS: '#ec4899',
  };

  return (
    <div style={{ padding: '0 0 40px' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12, marginBottom:20 }}>
        <div>
          <h2 style={{ margin:0, fontSize:20, fontWeight:700 }}>Healing Tools Manager</h2>
          <p style={{ margin:'4px 0 0', color:'#64748b', fontSize:13 }}>
            {tools.length} tools · Edit scripts, descriptions, categories and more
          </p>
        </div>
        <div style={{ display:'flex', gap:10 }}>
          {tools.length === 0 && (
            <button onClick={handleSeed} disabled={seeding}
              style={{ padding:'9px 18px', borderRadius:8, border:'1.5px solid #f59e0b', background:'#fef3c7', color:'#92400e', fontWeight:600, cursor:'pointer', fontSize:13 }}>
              {seeding ? 'Seeding…' : '🌱 Seed Defaults'}
            </button>
          )}
          <button onClick={openCreate}
            style={{ padding:'9px 18px', borderRadius:8, border:'none', background:'#4b2e24', color:'#fff', fontWeight:600, cursor:'pointer', fontSize:13 }}>
            + Add Tool
          </button>
        </div>
      </div>

      {/* Featured Home Tiles */}
      <div style={{ marginBottom:24 }}>
        <h3 style={{ margin:'0 0 12px', fontSize:15, fontWeight:700, color:'#374151' }}>📱 Home Screen Tiles</h3>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(180px, 1fr))', gap:14 }}>
          {FEATURED_TILES.map(tile => {
            const tool = tools.find(t => t.title.toLowerCase() === tile.name.toLowerCase());
            return (
              <div key={tile.key} style={{ borderRadius:12, border:'1.5px solid #e2e8f0', overflow:'hidden', background:'#fff', boxShadow:'0 1px 4px rgba(0,0,0,0.06)' }}>
                {/* Thumbnail */}
                <div style={{ height:110, background: tool ? `linear-gradient(135deg, ${tool.g1}, ${tool.g2})` : '#f1f5f9', position:'relative', overflow:'hidden' }}>
                  {tool?.thumbnail && (
                    <img src={tool.thumbnail} alt={tile.name}
                      style={{ width:'100%', height:'100%', objectFit:'cover', position:'absolute', inset:0 }} />
                  )}
                  <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.25)', display:'flex', alignItems:'flex-end', padding:8 }}>
                    <span style={{ color:'#fff', fontSize:12, fontWeight:700 }}>{tile.name}</span>
                  </div>
                </div>
                {/* Actions */}
                <div style={{ padding:'10px 12px', display:'flex', gap:8, alignItems:'center' }}>
                  {tool ? (
                    <>
                      <button onClick={() => openEdit(tool)}
                        style={{ flex:1, padding:'6px 10px', borderRadius:7, border:'1px solid #e2e8f0', background:'#fff', color:'#374151', cursor:'pointer', fontSize:12, fontWeight:600 }}>
                        Edit
                      </button>
                      <label style={{ flex:1, padding:'6px 10px', borderRadius:7, border:'1px solid #4b2e24', background:'#4b2e24', color:'#fff', cursor:'pointer', fontSize:12, fontWeight:600, textAlign:'center' }}>
                        📷 Upload
                        <input type="file" accept="image/*" style={{ display:'none' }}
                          onChange={async e => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const fd = new FormData();
                            fd.append('image', file);
                            try {
                              const { data } = await client.post('/healing-tools/admin/upload-thumbnail', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                              const url = `${API_BASE}${data.url}`;
                              await client.put(`/healing-tools/admin/${tool._id}`, { thumbnail: url });
                              await load();
                            } catch { alert('Upload failed'); }
                          }} />
                      </label>
                    </>
                  ) : (
                    <button onClick={openCreate}
                      style={{ flex:1, padding:'6px 10px', borderRadius:7, border:'1.5px dashed #cbd5e1', background:'#f8fafc', color:'#64748b', cursor:'pointer', fontSize:12 }}>
                      + Create "{tile.name}"
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:16 }}>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search tools…"
          style={{ padding:'8px 14px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13, minWidth:200 }} />
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
          {categories.map(c => (
            <button key={c} onClick={() => setFilterCat(c)}
              style={{ padding:'7px 14px', borderRadius:20, border:'1.5px solid', fontSize:12, fontWeight:600, cursor:'pointer',
                borderColor: filterCat === c ? '#4b2e24' : '#e2e8f0',
                background: filterCat === c ? '#4b2e24' : '#fff',
                color: filterCat === c ? '#fff' : '#475569' }}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ textAlign:'center', padding:40, color:'#64748b' }}>Loading…</div>
      ) : visible.length === 0 ? (
        <div style={{ textAlign:'center', padding:40, color:'#64748b' }}>
          {tools.length === 0
            ? <div><p>No healing tools in DB yet.</p><p>Click <strong>🌱 Seed Defaults</strong> to populate from the app's built-in 20 tools.</p></div>
            : 'No tools match the filter.'}
        </div>
      ) : (
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
            <thead>
              <tr style={{ background:'#f8fafc', borderBottom:'2px solid #e2e8f0' }}>
                {['ID','Title','Category','Type','Duration','Free','Active',''].map(h => (
                  <th key={h} style={{ padding:'10px 14px', textAlign:'left', fontWeight:700, color:'#374151', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map(tool => (
                <tr key={tool._id} style={{ borderBottom:'1px solid #f1f5f9' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#fafaf9')}
                  onMouseLeave={e => (e.currentTarget.style.background = '')}>
                  <td style={{ padding:'10px 14px', color:'#9ca3af', fontWeight:600 }}>#{tool.toolId}</td>
                  <td style={{ padding:'10px 14px' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:28, height:28, borderRadius:6, background:`linear-gradient(135deg, ${tool.g1}, ${tool.g2})`, flexShrink:0 }} />
                      <div>
                        <div style={{ fontWeight:700, color:'#1e293b' }}>{tool.title}</div>
                        <div style={{ color:'#64748b', fontSize:11, maxWidth:220, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{tool.desc}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding:'10px 14px' }}>
                    <span style={{ padding:'3px 10px', borderRadius:20, background:'#f1f5f9', color:'#475569', fontSize:11, fontWeight:600 }}>{tool.category}</span>
                  </td>
                  <td style={{ padding:'10px 14px' }}>
                    <span style={{ padding:'3px 10px', borderRadius:20, background:(typeColor[tool.type]??'#64748b')+'22', color:typeColor[tool.type]??'#64748b', fontSize:11, fontWeight:700 }}>{tool.type}</span>
                  </td>
                  <td style={{ padding:'10px 14px', color:'#475569' }}>{tool.duration}</td>
                  <td style={{ padding:'10px 14px' }}>
                    {tool.free
                      ? <span style={{ color:'#16a34a', fontWeight:700, fontSize:12 }}>✓ FREE</span>
                      : <span style={{ color:'#9ca3af', fontSize:12 }}>Paid</span>}
                  </td>
                  <td style={{ padding:'10px 14px' }}>
                    <button onClick={() => handleToggleActive(tool)}
                      style={{ padding:'4px 10px', borderRadius:6, border:'none', cursor:'pointer', fontSize:11, fontWeight:600,
                        background: tool.isActive ? '#dcfce7' : '#fee2e2',
                        color: tool.isActive ? '#16a34a' : '#dc2626' }}>
                      {tool.isActive ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td style={{ padding:'10px 14px', whiteSpace:'nowrap' }}>
                    <button onClick={() => openEdit(tool)}
                      style={{ padding:'5px 12px', borderRadius:6, border:'1px solid #e2e8f0', background:'#fff', color:'#374151', cursor:'pointer', fontSize:12, fontWeight:600, marginRight:6 }}>
                      Edit
                    </button>
                    <button onClick={() => handleDelete(tool)}
                      style={{ padding:'5px 10px', borderRadius:6, border:'1px solid #fecaca', background:'#fff', color:'#dc2626', cursor:'pointer', fontSize:12 }}>
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}
          onClick={e => e.target === e.currentTarget && closeModal()}>
          <div style={{ background:'#fff', borderRadius:16, width:'100%', maxWidth:620, maxHeight:'90vh', overflow:'hidden', display:'flex', flexDirection:'column' }}>
            {/* Modal header */}
            <div style={{ padding:'20px 24px 0', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:700 }}>{editing ? `Edit: ${editing.title}` : 'New Healing Tool'}</h3>
              <button onClick={closeModal} style={{ background:'none', border:'none', fontSize:20, cursor:'pointer', color:'#9ca3af' }}>✕</button>
            </div>

            {/* Tabs */}
            <div style={{ display:'flex', gap:0, padding:'12px 24px 0', borderBottom:'1px solid #f1f5f9' }}>
              {(['info','scripts'] as const).map(t => (
                <button key={t} onClick={() => setTab(t)}
                  style={{ padding:'8px 20px', border:'none', borderBottom: tab===t ? '2.5px solid #4b2e24' : '2.5px solid transparent',
                    background:'none', cursor:'pointer', fontWeight: tab===t ? 700 : 500,
                    color: tab===t ? '#4b2e24' : '#64748b', fontSize:13, textTransform:'capitalize' }}>
                  {t === 'info' ? 'Tool Info' : `Scripts (${scriptsText.split('\n').filter(s=>s.trim()).length} lines)`}
                </button>
              ))}
            </div>

            {/* Modal body */}
            <div style={{ padding:'20px 24px', overflowY:'auto', flex:1 }}>
              {err && <div style={{ background:'#fee2e2', color:'#dc2626', borderRadius:8, padding:'10px 14px', marginBottom:16, fontSize:13 }}>{err}</div>}

              {tab === 'info' ? (
                <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                    <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Tool ID *</span>
                      <input type="number" value={form.toolId}
                        onChange={e => setForm(f => ({ ...f, toolId: Number(e.target.value) }))}
                        style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                    </label>
                    <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Category *</span>
                      <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                        style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }}>
                        {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                      </select>
                    </label>
                  </div>

                  <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                    <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Title *</span>
                    <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                      style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                  </label>

                  <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                    <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Short Description</span>
                    <input value={form.desc} onChange={e => setForm(f => ({ ...f, desc: e.target.value }))}
                      style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                  </label>

                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                    <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Type</span>
                      <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                        style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }}>
                        {TYPES.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </label>
                    <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Duration</span>
                      <input value={form.duration} onChange={e => setForm(f => ({ ...f, duration: e.target.value }))}
                        placeholder="e.g. 10 min"
                        style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                    </label>
                  </div>

                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                    <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Gradient Color 1</span>
                      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                        <input type="color" value={form.g1} onChange={e => setForm(f => ({ ...f, g1: e.target.value }))}
                          style={{ width:40, height:34, borderRadius:6, border:'1px solid #e2e8f0', cursor:'pointer', padding:2 }} />
                        <input value={form.g1} onChange={e => setForm(f => ({ ...f, g1: e.target.value }))}
                          style={{ flex:1, padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                      </div>
                    </label>
                    <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Gradient Color 2</span>
                      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                        <input type="color" value={form.g2} onChange={e => setForm(f => ({ ...f, g2: e.target.value }))}
                          style={{ width:40, height:34, borderRadius:6, border:'1px solid #e2e8f0', cursor:'pointer', padding:2 }} />
                        <input value={form.g2} onChange={e => setForm(f => ({ ...f, g2: e.target.value }))}
                          style={{ flex:1, padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                      </div>
                    </label>
                  </div>

                  {/* Preview */}
                  <div style={{ borderRadius:10, padding:14, background:`linear-gradient(135deg, ${form.g1}, ${form.g2})`, color:'#fff', fontSize:14, fontWeight:700, textAlign:'center' }}>
                    {form.title || 'Preview'} · {form.duration}
                  </div>

                  {/* Thumbnail upload */}
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Thumbnail Image</span>
                    <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                      {form.thumbnail ? (
                        <img src={form.thumbnail} alt="thumb"
                          style={{ width:72, height:72, objectFit:'cover', borderRadius:8, border:'1px solid #e2e8f0', flexShrink:0 }} />
                      ) : (
                        <div style={{ width:72, height:72, borderRadius:8, border:'1.5px dashed #cbd5e1', display:'flex', alignItems:'center', justifyContent:'center', color:'#9ca3af', fontSize:11, flexShrink:0 }}>
                          No image
                        </div>
                      )}
                      <div style={{ flex:1, display:'flex', flexDirection:'column', gap:6 }}>
                        <label style={{ display:'inline-block', padding:'8px 14px', borderRadius:8, border:'1.5px solid #4b2e24', background:'#4b2e24', color:'#fff', cursor:'pointer', fontSize:12, fontWeight:600, textAlign:'center' }}>
                          {uploading ? 'Uploading…' : '📷 Upload Image'}
                          <input ref={fileInputRef} type="file" accept="image/*" style={{ display:'none' }}
                            onChange={e => { const f = e.target.files?.[0]; if (f) handleUploadImage(f); }} />
                        </label>
                        <input value={form.thumbnail ?? ''} onChange={e => setForm(f => ({ ...f, thumbnail: e.target.value }))}
                          placeholder="or paste URL…"
                          style={{ padding:'7px 10px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:12, color:'#64748b' }} />
                      </div>
                    </div>
                    {form.thumbnail && (
                      <button onClick={() => setForm(f => ({ ...f, thumbnail: '' }))}
                        style={{ alignSelf:'flex-start', padding:'4px 10px', borderRadius:6, border:'1px solid #fecaca', background:'#fff', color:'#dc2626', cursor:'pointer', fontSize:11 }}>
                        Remove image
                      </button>
                    )}
                  </div>

                  <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                    <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Interactive Type (if INTERACTIVE/TIMER)</span>
                    <input value={form.interactive ?? ''} onChange={e => setForm(f => ({ ...f, interactive: e.target.value }))}
                      placeholder="breathing | pomodoro"
                      style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13 }} />
                  </label>

                  <div style={{ display:'flex', gap:16 }}>
                    <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
                      <input type="checkbox" checked={form.free} onChange={e => setForm(f => ({ ...f, free: e.target.checked }))}
                        style={{ width:16, height:16, accentColor:'#4b2e24' }} />
                      <span style={{ fontSize:13, fontWeight:600, color:'#374151' }}>Free for all users</span>
                    </label>
                    <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
                      <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                        style={{ width:16, height:16, accentColor:'#4b2e24' }} />
                      <span style={{ fontSize:13, fontWeight:600, color:'#374151' }}>Active (visible in app)</span>
                    </label>
                  </div>

                  <label style={{ display:'flex', flexDirection:'column', gap:5 }}>
                    <span style={{ fontSize:12, fontWeight:600, color:'#374151' }}>Sort Order</span>
                    <input type="number" value={form.order}
                      onChange={e => setForm(f => ({ ...f, order: Number(e.target.value) }))}
                      style={{ padding:'8px 12px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13, width:120 }} />
                  </label>
                </div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                  <div style={{ fontSize:13, color:'#64748b', background:'#f8fafc', borderRadius:8, padding:'10px 14px' }}>
                    <strong>One script line per row.</strong> Each line is read aloud as a separate step during the guided session.
                    The app displays these one by one with a "Next" button.
                  </div>
                  <textarea
                    value={scriptsText}
                    onChange={e => setScriptsText(e.target.value)}
                    rows={18}
                    placeholder="Close your eyes and settle in…&#10;Take a deep breath…&#10;Feel your body relax…"
                    style={{ padding:'12px 14px', borderRadius:8, border:'1px solid #e2e8f0', fontSize:13, lineHeight:1.7, fontFamily:'inherit', resize:'vertical' }}
                  />
                  <div style={{ fontSize:12, color:'#9ca3af' }}>
                    {scriptsText.split('\n').filter(s => s.trim()).length} script lines
                  </div>
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div style={{ padding:'16px 24px', borderTop:'1px solid #f1f5f9', display:'flex', justifyContent:'flex-end', gap:10 }}>
              <button onClick={closeModal}
                style={{ padding:'9px 20px', borderRadius:8, border:'1px solid #e2e8f0', background:'#fff', color:'#374151', cursor:'pointer', fontWeight:600 }}>
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving}
                style={{ padding:'9px 24px', borderRadius:8, border:'none', background:'#4b2e24', color:'#fff', cursor:'pointer', fontWeight:700, opacity: saving ? 0.7 : 1 }}>
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Tool'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminHealingTools;
