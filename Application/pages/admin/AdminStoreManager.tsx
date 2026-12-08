import React, { useEffect, useState } from 'react';
import client from '../../api/client';

interface StoreProduct {
  _id: string;
  title: string;
  description: string;
  price: number;
  discountPrice?: number;
  thumbnail: string;
  category: string;
  tags: string[];
  features: string[];
  slug?: string;
  externalLink?: string;
  isPublished: boolean;
  order: number;
  createdAt: string;
}

const BUILT_IN_CATS = ['Books', 'Crystals', '1:1 Sessions'];

const EMPTY: Omit<StoreProduct, '_id' | 'createdAt'> = {
  title: '', description: '', price: 0, thumbnail: '',
  category: 'Crystals', tags: [], features: [],
  slug: '', externalLink: '', isPublished: false, order: 0,
};

const fmt = (n: number) => `₹${(n / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

const AdminStoreManager: React.FC = () => {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading]   = useState(true);
  const [filterCat, setFilterCat] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing]     = useState<StoreProduct | null>(null);
  const [form, setForm]           = useState({ ...EMPTY });
  const [customCat, setCustomCat] = useState('');
  const [saving, setSaving]       = useState(false);
  const [err, setErr]             = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/store/admin/all');
      setProducts(data.products ?? []);
    } catch { setProducts([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const categories = ['All', ...Array.from(new Set([...BUILT_IN_CATS, ...products.map(p => p.category)])).sort()];

  const visible = filterCat === 'All' ? products : products.filter(p => p.category === filterCat);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY });
    setCustomCat('');
    setErr('');
    setModalOpen(true);
  };

  const openEdit = (p: StoreProduct) => {
    setEditing(p);
    setForm({
      title: p.title, description: p.description, price: p.price,
      discountPrice: p.discountPrice, thumbnail: p.thumbnail,
      category: p.category, tags: p.tags, features: p.features,
      slug: p.slug ?? '', externalLink: p.externalLink ?? '',
      isPublished: p.isPublished, order: p.order,
    } as any);
    setCustomCat(!BUILT_IN_CATS.includes(p.category) ? p.category : '');
    setErr('');
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.title.trim()) { setErr('Title is required'); return; }
    const cat = customCat.trim() || form.category;
    if (!cat) { setErr('Category is required'); return; }
    setSaving(true); setErr('');
    const payload = {
      ...form,
      category: cat,
      price: Number(form.price),
      discountPrice: form.discountPrice ? Number(form.discountPrice) : undefined,
      order: Number(form.order),
      tags: typeof form.tags === 'string' ? (form.tags as any).split(',').map((t: string) => t.trim()).filter(Boolean) : form.tags,
      features: typeof form.features === 'string' ? (form.features as any).split('\n').map((f: string) => f.trim()).filter(Boolean) : form.features,
    };
    try {
      if (editing) {
        await client.put(`/store/admin/${editing._id}`, payload);
      } else {
        await client.post('/store/admin', payload);
      }
      setModalOpen(false);
      load();
    } catch (e: any) {
      setErr(e?.response?.data?.message ?? 'Save failed');
    }
    setSaving(false);
  };

  const del = async (id: string) => {
    if (!window.confirm('Delete this product?')) return;
    await client.delete(`/store/admin/${id}`);
    load();
  };

  const togglePublish = async (p: StoreProduct) => {
    await client.put(`/store/admin/${p._id}`, { isPublished: !p.isPublished });
    setProducts(prev => prev.map(x => x._id === p._id ? { ...x, isPublished: !x.isPublished } : x));
  };

  const ifield = (key: keyof typeof form, label: string, type = 'text') => (
    <div style={{ marginBottom: 12 }}>
      <label style={LS.label}>{label}</label>
      <input
        type={type}
        value={(form as any)[key] ?? ''}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
        style={LS.input}
      />
    </div>
  );

  return (
    <div style={{ padding: '24px 32px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Store Manager</h2>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
            Manage Books, Crystals, 1:1 Sessions, and custom categories
          </p>
        </div>
        <button onClick={openCreate} style={LS.addBtn}>+ Add Product</button>
      </div>

      {/* Category filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {categories.map(c => (
          <button
            key={c}
            onClick={() => setFilterCat(c)}
            style={{
              padding: '6px 16px', borderRadius: 20, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
              background: filterCat === c ? '#20b2aa' : '#f1f5f9',
              color: filterCat === c ? '#fff' : '#475569',
            }}
          >{c} {c !== 'All' ? `(${products.filter(p => p.category === c).length})` : `(${products.length})`}</button>
        ))}
      </div>

      {/* Table */}
      {loading ? <p>Loading…</p> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                {['Thumbnail', 'Title', 'Category', 'Price', 'Status', 'Order', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map(p => (
                <tr key={p._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 12px' }}>
                    {p.thumbnail
                      ? <img src={p.thumbnail} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} />
                      : <div style={{ width: 48, height: 48, background: '#e2e8f0', borderRadius: 6 }} />}
                  </td>
                  <td style={{ padding: '8px 12px', fontWeight: 600, maxWidth: 220 }}>{p.title}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ background: '#eff6ff', color: '#1d4ed8', borderRadius: 6, padding: '3px 10px', fontWeight: 700, fontSize: 12 }}>{p.category}</span>
                  </td>
                  <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                    <span style={{ fontWeight: 800 }}>{fmt(p.price)}</span>
                    {p.discountPrice ? <span style={{ color: '#94a3b8', fontSize: 11, marginLeft: 4, textDecoration: 'line-through' }}>{fmt(p.discountPrice)}</span> : null}
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <button
                      onClick={() => togglePublish(p)}
                      style={{
                        padding: '4px 12px', borderRadius: 20, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                        background: p.isPublished ? '#dcfce7' : '#fef2f2',
                        color: p.isPublished ? '#16a34a' : '#dc2626',
                      }}
                    >{p.isPublished ? '✓ Live' : '✗ Draft'}</button>
                  </td>
                  <td style={{ padding: '8px 12px', textAlign: 'center' }}>{p.order}</td>
                  <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                    <button onClick={() => openEdit(p)} style={LS.editBtn}>Edit</button>
                    <button onClick={() => del(p._id)} style={LS.delBtn}>Delete</button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={7} style={{ padding: 32, textAlign: 'center', color: '#94a3b8' }}>No products in this category yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div style={LS.overlay} onClick={() => setModalOpen(false)}>
          <div style={LS.modal} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 800 }}>
              {editing ? 'Edit Product' : 'New Product'}
            </h3>

            {ifield('title', 'Title *')}
            {ifield('price', 'Price (paise, e.g. 50000 = ₹500)', 'number')}
            {ifield('discountPrice', 'Original Price (paise, before discount)', 'number')}

            {/* Category selector */}
            <div style={{ marginBottom: 12 }}>
              <label style={LS.label}>Category *</label>
              <select
                value={customCat ? '__custom__' : form.category}
                onChange={e => {
                  if (e.target.value === '__custom__') { setCustomCat(''); setForm(f => ({ ...f, category: '' })); }
                  else { setCustomCat(''); setForm(f => ({ ...f, category: e.target.value })); }
                }}
                style={LS.input}
              >
                {[...BUILT_IN_CATS, ...Array.from(new Set(products.map(p => p.category))).filter(c => !BUILT_IN_CATS.includes(c))].map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__custom__">+ Add new category…</option>
              </select>
              {(customCat !== '' || (!BUILT_IN_CATS.includes(form.category) && !products.some(p => p.category === form.category))) && (
                <input
                  value={customCat}
                  onChange={e => setCustomCat(e.target.value)}
                  placeholder="New category name"
                  style={{ ...LS.input, marginTop: 6 }}
                />
              )}
            </div>

            {ifield('thumbnail', 'Thumbnail URL')}
            {ifield('externalLink', 'Buy Link (Razorpay / external URL)')}
            {ifield('slug', 'Slug (optional)')}

            <div style={{ marginBottom: 12 }}>
              <label style={LS.label}>Description</label>
              <textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
                style={{ ...LS.input, resize: 'vertical' }}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={LS.label}>Tags (comma-separated)</label>
              <input
                value={Array.isArray(form.tags) ? form.tags.join(', ') : form.tags}
                onChange={e => setForm(f => ({ ...f, tags: e.target.value as any }))}
                style={LS.input}
                placeholder="healing, natural, gemstone"
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={LS.label}>Features (one per line)</label>
              <textarea
                value={Array.isArray(form.features) ? form.features.join('\n') : form.features}
                onChange={e => setForm(f => ({ ...f, features: e.target.value as any }))}
                rows={3}
                style={{ ...LS.input, resize: 'vertical' }}
                placeholder="100% natural&#10;Charged with positive energy"
              />
            </div>

            {ifield('order', 'Sort Order (lower = first)', 'number')}

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
                <input type="checkbox" checked={form.isPublished} onChange={e => setForm(f => ({ ...f, isPublished: e.target.checked }))} />
                Published (visible in app)
              </label>
            </div>

            {err && <p style={{ color: '#dc2626', marginBottom: 12, fontSize: 13 }}>{err}</p>}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setModalOpen(false)} style={LS.cancelBtn}>Cancel</button>
              <button onClick={save} disabled={saving} style={LS.saveBtn}>
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const LS = {
  addBtn:    { background: '#20b2aa', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 22px', fontWeight: 800, fontSize: 14, cursor: 'pointer' },
  editBtn:   { background: '#eff6ff', color: '#1d4ed8', border: 'none', borderRadius: 6, padding: '5px 12px', fontWeight: 700, fontSize: 12, cursor: 'pointer', marginRight: 6 },
  delBtn:    { background: '#fef2f2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '5px 12px', fontWeight: 700, fontSize: 12, cursor: 'pointer' },
  saveBtn:   { background: '#20b2aa', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 24px', fontWeight: 800, fontSize: 14, cursor: 'pointer' },
  cancelBtn: { background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, fontSize: 14, cursor: 'pointer' },
  overlay:   { position: 'fixed' as const, inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modal:     { background: '#fff', borderRadius: 16, padding: 28, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto' as const },
  label:     { display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 5, textTransform: 'uppercase' as const, letterSpacing: '0.05em' },
  input:     { width: '100%', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '9px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' as const, fontFamily: 'inherit' },
};

export default AdminStoreManager;
