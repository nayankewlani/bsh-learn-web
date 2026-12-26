import React, { useEffect, useRef, useState } from 'react';
import client from '../../api/client';

interface TopHealer {
  _id: string;
  title: string;
  healerName: string;
  photoUrl?: string;
  bgImageUrl?: string;
  duration: string;
  price: string;
  isVerified: boolean;
  ctaLink: string;
  isActive: boolean;
  order: number;
}

const blank = (): Omit<TopHealer, '_id'> => ({
  title: '', healerName: '', photoUrl: '', duration: '45 Minutes',
  price: '0', isVerified: true, ctaLink: '/(tabs)/consultation',
  isActive: true, order: 0,
});

export default function AdminTopHealers() {
  const [healers, setHealers]     = useState<TopHealer[]>([]);
  const [form, setForm]           = useState<Omit<TopHealer,'_id'>>(blank());
  const [editId, setEditId]       = useState<string | null>(null);
  const [saving, setSaving]       = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg]             = useState('');
  const fileRef                   = useRef<HTMLInputElement>(null);
  const uploadForId               = useRef<string | null>(null);
  const bgFileRef    = useRef<HTMLInputElement>(null);
  const bgUploadForId = useRef<string | null>(null);

  const load = async () => {
    try {
      const { data } = await client.get('/top-healers/admin');
      setHealers(data.healers ?? []);
    } catch (e: any) {
      setMsg(e?.response?.data?.message ?? 'Failed to load healers');
    }
  };
  const handleBgFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  const id   = bgUploadForId.current;
  if (!file || !id) return;
  e.target.value = '';
  setUploading(true);
  try {
    const imageBase64 = await compressImage(file);
    await client.post(`/top-healers/${id}/bg-image`, { imageBase64 });
    setMsg('Background uploaded!');
    load();
  } catch (e: any) { setMsg(e?.response?.data?.message ?? 'Background upload failed'); }
  finally { setUploading(false); }
};

const triggerBgUpload = (id: string) => {
  bgUploadForId.current = id;
  bgFileRef.current?.click();
};

  useEffect(() => { load(); }, []);

  const compressImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const isPng = file.type === 'image/png';
      const img = new Image();
      img.onload = () => {
        const MAX = 900;
        let { width, height } = img;
        if (width > MAX || height > MAX) {
          if (width > height) { height = Math.round((height / width) * MAX); width = MAX; }
          else                { width  = Math.round((width / height) * MAX); height = MAX; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        if (isPng) ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id   = uploadForId.current;
    if (!file || !id) return;
    e.target.value = '';
    setUploading(true);
    try {
      const imageBase64 = await compressImage(file);
      await client.post(`/top-healers/${id}/photo`, { imageBase64 });
      setMsg('Photo uploaded!');
      load();
    } catch { setMsg('Photo upload failed'); }
    finally { setUploading(false); }
  };

  const triggerUpload = (id: string) => {
    uploadForId.current = id;
    fileRef.current?.click();
  };

  const save = async () => {
    if (!form.title.trim() || !form.healerName.trim()) {
      setMsg('Title and healer name are required'); return;
    }
    setSaving(true);
    try {
      if (editId) {
        await client.put(`/top-healers/${editId}`, form);
        setMsg('Updated successfully!');
      } else {
        await client.post('/top-healers', form);
        setMsg('Trending card created!');
      }
      setForm(blank()); setEditId(null);
      load();
    } catch (e: any) { setMsg(e?.response?.data?.message ?? 'Save failed'); }
    finally { setSaving(false); }
  };

  const startEdit = (h: TopHealer) => {
    setEditId(h._id);
    setForm({ title: h.title, healerName: h.healerName, photoUrl: h.photoUrl ?? '',
              duration: h.duration, price: h.price, isVerified: h.isVerified,
              ctaLink: h.ctaLink, isActive: h.isActive, order: h.order });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggle = async (id: string) => {
    try { await client.patch(`/top-healers/${id}/toggle`); load(); }
    catch { setMsg('Toggle failed'); }
  };

  const del = async (id: string) => {
    if (!confirm('Delete this healer card?')) return;
    try { await client.delete(`/top-healers/${id}`); load(); }
    catch { setMsg('Delete failed'); }
  };

  const inp = (field: keyof typeof form, value: any) =>
    setForm(f => ({ ...f, [field]: value }));

  const isErr = msg.toLowerCase().includes('fail') || msg.toLowerCase().includes('error');

  return (
    <div style={{ padding: '24px', maxWidth: 860, margin: '0 auto', color: '#e2d9d0' }}>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20, color: '#f5e6d8' }}>
        Trending
      </h2>

      {msg && (
        <div style={{ padding: '10px 16px', marginBottom: 16, borderRadius: 8,
          background: isErr ? '#3b1a1a' : '#1a3b2a', border: `1px solid ${isErr ? '#7f1d1d' : '#14532d'}`,
          color: isErr ? '#fca5a5' : '#86efac', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>{msg}</span>
          <button onClick={() => setMsg('')} style={{ cursor: 'pointer', background: 'none', border: 'none', color: 'inherit', fontSize: 16, padding: '0 4px' }}>✕</button>
        </div>
      )}

      {/* ── Form ── */}
      <div style={{ background: '#1e1118', border: '1px solid #4b2e24', borderRadius: 12, padding: 24, marginBottom: 28 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: '#f5e6d8' }}>
          {editId ? '✏️ Edit Trending Card' : '+ Add New Trending Card'}
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          {[
            { label: 'Specialty / Title *', key: 'title',      placeholder: 'e.g. TAROT READING' },
            { label: 'Healer Name *',       key: 'healerName', placeholder: 'e.g. Shilpi Vashney' },
            { label: 'Duration',            key: 'duration',   placeholder: 'e.g. 45 Minutes' },
            { label: 'Price (Rs.)',         key: 'price',      placeholder: 'e.g. 1000' },
            { label: 'Order (sort)',        key: 'order',      placeholder: '0' },
            { label: 'CTA Link',           key: 'ctaLink',    placeholder: '/(tabs)/consultation' },
          ].map(({ label, key, placeholder }) => (
            <label key={key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#c9a98a' }}>{label}</span>
              <input value={(form as any)[key] ?? ''}
                onChange={e => inp(key as any, e.target.value)}
                placeholder={placeholder}
                style={{ padding: '9px 12px', borderRadius: 8,
                  border: '1px solid #4b2e24', fontSize: 14, outline: 'none',
                  background: '#2a1520', color: '#f5e6d8' }} />
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 24, marginTop: 16, alignItems: 'center' }}>
          {[
            { label: 'Verified Badge',      key: 'isVerified' },
            { label: 'Active (show on mobile)', key: 'isActive' },
          ].map(({ label, key }) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={(form as any)[key]}
                onChange={e => inp(key as any, e.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#c87a44' }} />
              <span style={{ fontSize: 13, color: '#c9a98a', fontWeight: 600 }}>{label}</span>
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button onClick={save} disabled={saving}
            style={{ padding: '10px 28px', borderRadius: 8, background: '#c87a44', color: '#fff',
              fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Saving…' : editId ? 'Update' : 'Create'}
          </button>
          {editId && (
            <button onClick={() => { setEditId(null); setForm(blank()); }}
              style={{ padding: '10px 20px', borderRadius: 8, background: '#2a1520',
                color: '#c9a98a', fontWeight: 600, fontSize: 14, border: '1px solid #4b2e24', cursor: 'pointer' }}>
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Hidden file input */}
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={handleFileChange} />
      <input ref={bgFileRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={handleBgFileChange} />

      {/* ── List ── */}
      <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: '#f5e6d8' }}>
        All Trending Cards ({healers.length})
      </h3>
      {healers.length === 0 && (
        <p style={{ color: '#8a6a5a', fontStyle: 'italic' }}>No trending cards yet. Add one above.</p>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {healers.map(h => (
          <div key={h._id} style={{
            display: 'flex', alignItems: 'center', gap: 16,
            background: '#1e1118', border: '1px solid #4b2e24', borderRadius: 12, padding: 14,
            opacity: h.isActive ? 1 : 0.55,
          }}>
            {/* Photo */}
            <div style={{ width: 72, height: 72, borderRadius: 10, overflow: 'hidden',
              background: '#2d1206', flexShrink: 0 }}>
              {h.photoUrl
                ? <img src={h.photoUrl} alt={h.healerName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 28, fontWeight: 900 }}>
                    {h.healerName.charAt(0).toUpperCase()}
                  </div>
              }
            </div>

            {/* Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#f5e6d8', letterSpacing: 0.5 }}>{h.title}</div>
              <div style={{ fontSize: 13, color: '#c9a98a', marginTop: 2 }}>
                {h.healerName} {h.isVerified ? '✓' : ''}
              </div>
              <div style={{ fontSize: 12, color: '#8a6a5a', marginTop: 2 }}>
                {h.duration} · Rs. {h.price} · Order #{h.order}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                <span style={{
                  display: 'inline-block', padding: '2px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700,
                  background: h.isActive ? '#14532d' : '#3b1a1a',
                  color: h.isActive ? '#86efac' : '#fca5a5',
                }}>
                  {h.isActive ? 'ACTIVE' : 'INACTIVE'}
                </span>
                {h.bgImageUrl
                  ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: '#1e1b4b', color: '#a78bfa' }}>
                      🖼️ BG SET
                    </span>
                  : <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: '#2a1520', color: '#8a6a5a' }}>
                      No BG
                    </span>
                }
              </div>
              {/* BG thumbnail preview */}
              {h.bgImageUrl && (
                <div style={{ marginTop: 8, width: 120, height: 56, borderRadius: 8, overflow: 'hidden', border: '1px solid #6b48c8' }}>
                  <img src={h.bgImageUrl} alt="BG"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
              <button onClick={() => triggerUpload(h._id)} disabled={uploading}
                style={{ padding: '6px 14px', borderRadius: 7, background: '#2a1520',
                  border: '1px solid #c87a44', color: '#c87a44', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                {uploading ? '…' : '📷 Photo'}
              </button>
              <button onClick={() => triggerBgUpload(h._id)} disabled={uploading}
                style={{ padding: '6px 14px', borderRadius: 7, background: '#2a1520',
                  border: '1px solid #6b48c8', color: '#a78bfa', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                {uploading ? '…' : '🖼️ BG'}
              </button>
              <button onClick={() => startEdit(h)}
                style={{ padding: '6px 14px', borderRadius: 7, background: '#c87a44',
                  border: 'none', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                Edit
              </button>
              <button onClick={() => toggle(h._id)}
                style={{ padding: '6px 14px', borderRadius: 7, background: '#2a1520',
                  border: '1px solid #4b2e24', color: '#c9a98a', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                {h.isActive ? 'Deactivate' : 'Activate'}
              </button>
              <button onClick={() => del(h._id)}
                style={{ padding: '6px 14px', borderRadius: 7, background: '#3b1a1a',
                  border: 'none', color: '#fca5a5', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
