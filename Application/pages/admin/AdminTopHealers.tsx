import React, { useEffect, useRef, useState } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_URL ?? "";

interface TopHealer {
  _id: string;
  title: string;
  healerName: string;
  photoUrl?: string;
  duration: string;
  price: string;
  isVerified: boolean;
  ctaLink: string;
  isActive: boolean;
  order: number;
}

const blank = (): Omit<TopHealer, "_id"> => ({
  title: "", healerName: "", photoUrl: "", duration: "45 Minutes",
  price: "0", isVerified: true, ctaLink: "/(tabs)/consultation",
  isActive: true, order: 0,
});

export default function AdminTopHealers() {
  const [healers, setHealers]   = useState<TopHealer[]>([]);
  const [form, setForm]         = useState<Omit<TopHealer,"_id">>(blank());
  const [editId, setEditId]     = useState<string | null>(null);
  const [saving, setSaving]     = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg]           = useState("");
  const fileRef                 = useRef<HTMLInputElement>(null);
  const uploadForId             = useRef<string | null>(null);

  const load = async () => {
    try {
      const r = await axios.get(`${API}/api/top-healers/admin`, { withCredentials: true });
      setHealers(r.data.healers ?? []);
    } catch { setMsg("Failed to load healers"); }
  };

  useEffect(() => { load(); }, []);

  const compressImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const isPng = file.type === "image/png";
      const img = new Image();
      img.onload = () => {
        const MAX = 900;
        let { width, height } = img;
        if (width > MAX || height > MAX) {
          if (width > height) { height = Math.round((height / width) * MAX); width = MAX; }
          else                { width  = Math.round((width / height) * MAX); height = MAX; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d")!;
        if (isPng) ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(isPng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = URL.createObjectURL(file);
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id   = uploadForId.current;
    if (!file || !id) return;
    e.target.value = "";
    setUploading(true);
    try {
      const imageBase64 = await compressImage(file);
      await axios.post(`${API}/api/top-healers/${id}/photo`, { imageBase64 }, { withCredentials: true });
      setMsg("Photo uploaded!");
      load();
    } catch { setMsg("Photo upload failed"); }
    finally { setUploading(false); }
  };

  const triggerUpload = (id: string) => {
    uploadForId.current = id;
    fileRef.current?.click();
  };

  const save = async () => {
    if (!form.title.trim() || !form.healerName.trim()) {
      setMsg("Title and healer name are required"); return;
    }
    setSaving(true);
    try {
      if (editId) {
        await axios.put(`${API}/api/top-healers/${editId}`, form, { withCredentials: true });
        setMsg("Updated!");
      } else {
        await axios.post(`${API}/api/top-healers`, form, { withCredentials: true });
        setMsg("Created!");
      }
      setForm(blank()); setEditId(null);
      load();
    } catch (e: any) { setMsg(e.response?.data?.message ?? "Save failed"); }
    finally { setSaving(false); }
  };

  const startEdit = (h: TopHealer) => {
    setEditId(h._id);
    setForm({ title: h.title, healerName: h.healerName, photoUrl: h.photoUrl ?? "",
              duration: h.duration, price: h.price, isVerified: h.isVerified,
              ctaLink: h.ctaLink, isActive: h.isActive, order: h.order });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggle = async (id: string) => {
    try { await axios.patch(`${API}/api/top-healers/${id}/toggle`, {}, { withCredentials: true }); load(); }
    catch { setMsg("Toggle failed"); }
  };

  const del = async (id: string) => {
    if (!confirm("Delete this healer card?")) return;
    try { await axios.delete(`${API}/api/top-healers/${id}`, { withCredentials: true }); load(); }
    catch { setMsg("Delete failed"); }
  };

  const inp = (field: keyof typeof form, value: any) =>
    setForm(f => ({ ...f, [field]: value }));

  return (
    <div style={{ padding: "24px", maxWidth: 820, margin: "0 auto", fontFamily: "sans-serif" }}>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20, color: "#4b2e24" }}>
        Our Top Healers
      </h2>

      {msg && (
        <div style={{ padding: "10px 16px", marginBottom: 16, borderRadius: 8,
          background: msg.includes("fail") || msg.includes("Failed") ? "#fee2e2" : "#dcfce7",
          color: msg.includes("fail") || msg.includes("Failed") ? "#991b1b" : "#166534", fontSize: 14 }}>
          {msg} <button onClick={() => setMsg("")} style={{ marginLeft: 12, cursor:"pointer", background:"none", border:"none" }}>✕</button>
        </div>
      )}

      {/* ── Form ── */}
      <div style={{ background: "#fff8f4", border: "1px solid #e8c9b0", borderRadius: 12, padding: 24, marginBottom: 28 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: "#3d1a08" }}>
          {editId ? "Edit Healer Card" : "Add New Healer Card"}
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {[
            { label: "Specialty / Title *", key: "title", placeholder: "e.g. TAROT READING" },
            { label: "Healer Name *",        key: "healerName", placeholder: "e.g. Shilpi Vashney" },
            { label: "Duration",             key: "duration",   placeholder: "e.g. 45 Minutes" },
            { label: "Price (Rs.)",          key: "price",      placeholder: "e.g. 1000" },
            { label: "Order (sort)",         key: "order",      placeholder: "0" },
            { label: "CTA Link",             key: "ctaLink",    placeholder: "/(tabs)/consultation" },
          ].map(({ label, key, placeholder }) => (
            <label key={key} style={{ display:"flex", flexDirection:"column", gap:4 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "#6b4c3b" }}>{label}</span>
              <input value={(form as any)[key] ?? ""}
                onChange={e => inp(key as any, e.target.value)}
                placeholder={placeholder}
                style={{ padding:"9px 12px", borderRadius:8, border:"1px solid #d4a680",
                  fontSize:14, outline:"none", background:"#fff" }} />
            </label>
          ))}
        </div>
        <div style={{ display:"flex", gap:20, marginTop:14, alignItems:"center" }}>
          <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer" }}>
            <input type="checkbox" checked={form.isVerified}
              onChange={e => inp("isVerified", e.target.checked)}
              style={{ width:16, height:16 }} />
            <span style={{ fontSize:13, color:"#4b2e24", fontWeight:600 }}>Verified Badge</span>
          </label>
          <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer" }}>
            <input type="checkbox" checked={form.isActive}
              onChange={e => inp("isActive", e.target.checked)}
              style={{ width:16, height:16 }} />
            <span style={{ fontSize:13, color:"#4b2e24", fontWeight:600 }}>Active (show on mobile)</span>
          </label>
        </div>
        <div style={{ display:"flex", gap:10, marginTop:18 }}>
          <button onClick={save} disabled={saving}
            style={{ padding:"10px 28px", borderRadius:8, background:"#4b2e24", color:"#fff",
              fontWeight:700, fontSize:14, border:"none", cursor:"pointer", opacity:saving?0.6:1 }}>
            {saving ? "Saving…" : editId ? "Update" : "Create"}
          </button>
          {editId && (
            <button onClick={() => { setEditId(null); setForm(blank()); }}
              style={{ padding:"10px 20px", borderRadius:8, background:"#f3e8e0", color:"#4b2e24",
                fontWeight:600, fontSize:14, border:"1px solid #d4a680", cursor:"pointer" }}>
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Hidden file input for photo upload */}
      <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }}
        onChange={handleFileChange} />

      {/* ── List ── */}
      <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: "#3d1a08" }}>
        All Healers ({healers.length})
      </h3>
      {healers.length === 0 && (
        <p style={{ color:"#9e7a6a", fontStyle:"italic" }}>No healer cards yet. Add one above.</p>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {healers.map(h => (
          <div key={h._id} style={{
            display:"flex", alignItems:"center", gap:16,
            background:"#fff", border:"1px solid #e8c9b0", borderRadius:12, padding:14,
            opacity: h.isActive ? 1 : 0.6,
          }}>
            {/* Photo */}
            <div style={{ width:70, height:70, borderRadius:10, overflow:"hidden",
              background:"#2d1206", flexShrink:0, position:"relative" }}>
              {h.photoUrl
                ? <img src={h.photoUrl} alt={h.healerName}
                    style={{ width:"100%", height:"100%", objectFit:"cover" }} />
                : <div style={{ width:"100%", height:"100%", display:"flex", alignItems:"center",
                    justifyContent:"center", color:"rgba(255,255,255,0.3)", fontSize:28, fontWeight:900 }}>
                    {h.healerName.charAt(0).toUpperCase()}
                  </div>
              }
            </div>

            {/* Info */}
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:800, fontSize:15, color:"#1a0a04", letterSpacing:0.5 }}>{h.title}</div>
              <div style={{ fontSize:13, color:"#4b2e24", marginTop:2 }}>
                {h.healerName} {h.isVerified ? "✓" : ""}
              </div>
              <div style={{ fontSize:12, color:"#9e7a6a", marginTop:2 }}>
                {h.duration} · Rs. {h.price} · Order #{h.order}
              </div>
              <span style={{
                display:"inline-block", marginTop:4, padding:"2px 10px", borderRadius:12, fontSize:11, fontWeight:700,
                background: h.isActive ? "#dcfce7" : "#fee2e2",
                color: h.isActive ? "#166534" : "#991b1b",
              }}>
                {h.isActive ? "ACTIVE" : "INACTIVE"}
              </span>
            </div>

            {/* Actions */}
            <div style={{ display:"flex", flexDirection:"column", gap:6, flexShrink:0 }}>
              <button onClick={() => triggerUpload(h._id)} disabled={uploading}
                style={{ padding:"6px 14px", borderRadius:7, background:"#f3e8e0", border:"1px solid #d4a680",
                  color:"#4b2e24", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                {uploading ? "…" : "Upload Photo"}
              </button>
              <button onClick={() => startEdit(h)}
                style={{ padding:"6px 14px", borderRadius:7, background:"#4b2e24", border:"none",
                  color:"#fff", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                Edit
              </button>
              <button onClick={() => toggle(h._id)}
                style={{ padding:"6px 14px", borderRadius:7, background:"#fff", border:"1px solid #d4a680",
                  color:"#4b2e24", fontSize:12, fontWeight:600, cursor:"pointer" }}>
                {h.isActive ? "Deactivate" : "Activate"}
              </button>
              <button onClick={() => del(h._id)}
                style={{ padding:"6px 14px", borderRadius:7, background:"#fee2e2", border:"none",
                  color:"#991b1b", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
