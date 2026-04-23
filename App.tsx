import React, { useState, useRef, useCallback } from "react";

// ─── Config ────────────────────────────────────────────────────────────────

const TAG_TYPES = [
  { id: "safety",  label: "Safety",        color: "#A32D2D", bg: "#FCEBEB", icon: "⚠" },
  { id: "quality", label: "Quality / NCR",  color: "#185FA5", bg: "#E6F1FB", icon: "◎" },
  { id: "defect",  label: "Defect / Snag",  color: "#854F0B", bg: "#FAEEDA", icon: "▲" },
  { id: "general", label: "General",        color: "#5F5E5A", bg: "#F1EFE8", icon: "●" },
];

const STATUSES = ["Open", "Action Required", "Pending Review", "Closed", "Rejected"];

const STATUS_COLORS = {
  "Open":            { bg: "#E6F1FB", text: "#185FA5", border: "#378ADD" },
  "Action Required": { bg: "#FAEEDA", text: "#854F0B", border: "#EF9F27" },
  "Pending Review":  { bg: "#EEEDFE", text: "#3C3489", border: "#7F77DD" },
  "Closed":          { bg: "#EAF3DE", text: "#3B6D11", border: "#639922" },
  "Rejected":        { bg: "#FCEBEB", text: "#A32D2D", border: "#E24B4A" },
};

const PRIORITY_COLORS = {
  "Low":      { bg: "#F1EFE8", text: "#5F5E5A" },
  "Medium":   { bg: "#FAEEDA", text: "#854F0B" },
  "High":     { bg: "#FAECE7", text: "#993C1D" },
  "Critical": { bg: "#FCEBEB", text: "#A32D2D" },
};

const CONTRACTORS = [
  "Main Contractor",
  "Façade Sub-Contractor",
  "MEP Sub-Contractor",
  "Civil Sub-Contractor",
];

// ─── Sample data ────────────────────────────────────────────────────────────

let nextId = 3;
const INIT_OBS = [
  {
    id: 1,
    title: "Exposed rebar – Level B1 slab edge",
    detail: "Rebar protruding ~300mm beyond formwork edge, no cap protection.",
    location: "Grid D4 – Car Park Zone",
    tagType: "safety",
    priority: "Critical",
    assignedTo: "Main Contractor",
    status: "Pending Review",
    photo: null,
    markup: null,
    comments: [
      { role: "Observer", text: "Immediate rectification required. Cap or cut rebar.", ts: "2025-04-20 08:15" },
      { role: "Contractor", text: "Caps installed and inspected.", ts: "2025-04-21 10:30" },
    ],
    closeoutPhoto: null,
    closeoutComment: "",
    createdAt: "2025-04-20 08:00",
  },
  {
    id: 2,
    title: "Façade panel misalignment – Elevation A",
    detail: "Panel joints exceeding 12mm tolerance per spec QC00912005.",
    location: "East Elevation – Zone A, Levels 3-4",
    tagType: "quality",
    priority: "High",
    assignedTo: "Façade Sub-Contractor",
    status: "Action Required",
    photo: null,
    markup: null,
    comments: [
      { role: "Observer", text: "Non-conformance with façade spec. Provide rectification plan.", ts: "2025-04-21 09:00" },
    ],
    closeoutPhoto: null,
    closeoutComment: "",
    createdAt: "2025-04-21 09:00",
  },
];

// ─── Small components ────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS["Open"];
  return (
    <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, whiteSpace: "nowrap" }}>
      {status}
    </span>
  );
}

function TagBadge({ tagId }) {
  const t = TAG_TYPES.find(x => x.id === tagId) || TAG_TYPES[3];
  return (
    <span style={{ background: t.bg, color: t.color, fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, whiteSpace: "nowrap" }}>
      {t.icon} {t.label}
    </span>
  );
}

function PriBadge({ p }) {
  const c = PRIORITY_COLORS[p] || PRIORITY_COLORS["Medium"];
  return (
    <span style={{ background: c.bg, color: c.text, fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20 }}>
      {p}
    </span>
  );
}

// ─── Photo markup canvas ────────────────────────────────────────────────────

function DrawCanvas({ src, existing, onSave }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#e53e3e");
  const imgRef = useRef(null);
  const lastPos = useRef(null);
  const [ready, setReady] = useState(false);

  useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      const maxW = window.innerWidth - 80;
      const maxH = 320;
      let w = img.width, h = img.height;
      if (w > maxW) { h = h * (maxW / w); w = maxW; }
      if (h > maxH) { w = w * (maxH / h); h = maxH; }
      canvas.width = w; canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      if (existing) {
        const ov = new Image();
        ov.onload = () => ctx.drawImage(ov, 0, 0, w, h);
        ov.src = existing;
      }
      imgRef.current = img;
      setReady(true);
    };
    img.src = src;
  }, [src, existing])();

  function getPos(e) {
    const r = canvasRef.current.getBoundingClientRect();
    const cl = e.touches ? e.touches[0] : e;
    return { x: cl.clientX - r.left, y: cl.clientY - r.top };
  }

  function startDraw(e) { e.preventDefault(); setDrawing(true); lastPos.current = getPos(e); }
  function endDraw() { setDrawing(false); lastPos.current = null; }

  function draw(e) {
    e.preventDefault();
    if (!drawing || !ready) return;
    const ctx = canvasRef.current.getContext("2d");
    const pos = getPos(e);
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    if (tool === "arrow") {
      const dx = pos.x - lastPos.current.x, dy = pos.y - lastPos.current.y;
      const angle = Math.atan2(dy, dx);
      const len = 14;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x - len * Math.cos(angle - 0.4), pos.y - len * Math.sin(angle - 0.4));
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x - len * Math.cos(angle + 0.4), pos.y - len * Math.sin(angle + 0.4));
      ctx.stroke();
    }
    lastPos.current = pos;
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(imgRef.current, 0, 0, canvas.width, canvas.height);
  }

  const colors = ["#e53e3e", "#f6ad55", "#38a169", "#3182ce", "#805ad5", "#ffffff"];

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap", alignItems: "center" }}>
        {["pen", "arrow"].map(t => (
          <button key={t} onClick={() => setTool(t)}
            style={{ fontSize: 12, padding: "5px 12px", borderRadius: 20, cursor: "pointer", background: tool === t ? "#185FA5" : "#f0f0f0", color: tool === t ? "#fff" : "#333", border: "none", fontWeight: 500 }}>
            {t === "pen" ? "✏ Pen" : "→ Arrow"}
          </button>
        ))}
        <div style={{ display: "flex", gap: 5 }}>
          {colors.map(c => (
            <div key={c} onClick={() => setColor(c)}
              style={{ width: 20, height: 20, borderRadius: "50%", background: c, cursor: "pointer", border: color === c ? "3px solid #333" : "2px solid #ccc" }} />
          ))}
        </div>
        <button onClick={clear} style={{ fontSize: 12, padding: "5px 10px", borderRadius: 20, cursor: "pointer", background: "#f0f0f0", border: "none" }}>Clear</button>
        <button onClick={() => onSave(canvasRef.current.toDataURL())}
          style={{ fontSize: 12, padding: "5px 12px", borderRadius: 20, cursor: "pointer", background: "#3B6D11", color: "#fff", border: "none", fontWeight: 600 }}>
          ✓ Save markup
        </button>
      </div>
      <canvas ref={canvasRef}
        style={{ borderRadius: 8, border: "1px solid #ddd", touchAction: "none", maxWidth: "100%", display: "block" }}
        onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
        onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw} />
    </div>
  );
}

// ─── Modal ──────────────────────────────────────────────────────────────────

function Modal({ children, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "1rem", overflowY: "auto" }}>
      <div style={{ background: "#fff", borderRadius: 14, width: "100%", maxWidth: 600, padding: "1.25rem", position: "relative", marginTop: "0.5rem", boxShadow: "0 4px 24px rgba(0,0,0,0.15)" }}>
        <button onClick={onClose}
          style={{ position: "absolute", top: 12, right: 14, background: "none", border: "none", fontSize: 22, cursor: "pointer", color: "#888", lineHeight: 1 }}>
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

// ─── Observation card ────────────────────────────────────────────────────────

function ObsCard({ o, onClick }) {
  return (
    <div onClick={onClick}
      style={{ background: "#fff", border: "1px solid #e8e8e8", borderRadius: 12, padding: "14px 16px", cursor: "pointer", marginBottom: 8, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {o.photo && (
            <img src={o.markup || o.photo} alt=""
              style={{ width: "100%", maxHeight: 140, objectFit: "cover", borderRadius: 8, marginBottom: 8 }} />
          )}
          <p style={{ margin: "0 0 4px", fontWeight: 600, fontSize: 14, color: "#1a1a1a" }}>{o.title}</p>
          <p style={{ margin: "0 0 8px", fontSize: 12, color: "#888" }}>📍 {o.location} · {o.createdAt}</p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <TagBadge tagId={o.tagType} />
            <PriBadge p={o.priority} />
            <span style={{ fontSize: 11, color: "#888", alignSelf: "center" }}>→ {o.assignedTo}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
          <StatusBadge status={o.status} />
          <span style={{ fontSize: 11, color: "#aaa" }}>{o.comments.length} comment{o.comments.length !== 1 ? "s" : ""}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────

export default function App() {
  const [role, setRole] = useState("Observer");
  const [obs, setObs] = useState(INIT_OBS);
  const [selected, setSelected] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [filterTag, setFilterTag] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");

  // new obs state
  const [nPhoto, setNPhoto] = useState(null);
  const [nMarkup, setNMarkup] = useState(null);
  const [nMarkupMode, setNMarkupMode] = useState(false);
  const [nTitle, setNTitle] = useState("");
  const [nDetail, setNDetail] = useState("");
  const [nLocation, setNLocation] = useState("");
  const [nTag, setNTag] = useState("safety");
  const [nPri, setNPri] = useState("High");
  const [nContractor, setNContractor] = useState(CONTRACTORS[0]);

  // detail state
  const [comment, setComment] = useState("");
  const [coPhoto, setCoPhoto] = useState(null);
  const [coMarkup, setCoMarkup] = useState(null);
  const [coMarkupMode, setCoMarkupMode] = useState(false);
  const [coComment, setCoComment] = useState("");

  function readFile(file, cb) {
    const r = new FileReader();
    r.onload = e => cb(e.target.result);
    r.readAsDataURL(file);
  }

  function resetNew() {
    setNPhoto(null); setNMarkup(null); setNMarkupMode(false);
    setNTitle(""); setNDetail(""); setNLocation("");
    setNTag("safety"); setNPri("High"); setNContractor(CONTRACTORS[0]);
  }

  function submitNew() {
    if (!nTitle.trim()) return;
    const ob = {
      id: nextId++, title: nTitle, detail: nDetail, location: nLocation,
      tagType: nTag, priority: nPri, assignedTo: nContractor, status: "Open",
      photo: nPhoto, markup: nMarkup, comments: [],
      closeoutPhoto: null, closeoutComment: "",
      createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    };
    setObs(p => [ob, ...p]);
    resetNew(); setShowNew(false);
  }

  function update(id, patch) {
    setObs(p => p.map(o => o.id === id ? { ...o, ...patch } : o));
    setSelected(p => p ? { ...p, ...patch } : p);
  }

  function addComment() {
    if (!comment.trim() || !selected) return;
    const c = { role, text: comment, ts: new Date().toISOString().slice(0, 16).replace("T", " ") };
    const updatedComments = [...(obs.find(o => o.id === selected.id)?.comments || []), c];
    update(selected.id, { comments: updatedComments });
    setComment("");
  }

  function submitCloseout() {
    if (!coComment.trim()) return;
    update(selected.id, { closeoutPhoto: coMarkup || coPhoto, closeoutComment: coComment, status: "Pending Review" });
    setCoPhoto(null); setCoMarkup(null); setCoMarkupMode(false); setCoComment("");
  }

  const visibleObs = obs
    .filter(o => {
      if (role === "Contractor") return true;
      if (filterTag !== "All" && o.tagType !== filterTag) return false;
      if (filterStatus !== "All" && o.status !== filterStatus) return false;
      return true;
    })
    .sort((a, b) => b.id - a.id);

  const counts = {
    open: obs.filter(o => o.status !== "Closed").length,
    pending: obs.filter(o => o.status === "Pending Review").length,
    closed: obs.filter(o => o.status === "Closed").length,
  };

  const sel = selected ? obs.find(o => o.id === selected.id) : null;

  // ── Styles ──
  const s = {
    screen: { fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", maxWidth: 680, margin: "0 auto", padding: "16px 16px 80px", background: "#f7f7f5", minHeight: "100vh" },
    card: { background: "#fff", borderRadius: 12, padding: "12px 14px", marginBottom: 8, border: "1px solid #ececec" },
    label: { fontSize: 11, color: "#888", display: "block", marginBottom: 4, fontWeight: 500, textTransform: "uppercase", letterSpacing: 0.5 },
    input: { width: "100%", boxSizing: "border-box", fontSize: 15, padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", background: "#fafafa", marginBottom: 2 },
    textarea: { width: "100%", boxSizing: "border-box", fontSize: 15, padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", background: "#fafafa", resize: "vertical", fontFamily: "inherit" },
    primaryBtn: { background: "#185FA5", color: "#fff", border: "none", borderRadius: 10, padding: "12px 20px", fontSize: 15, cursor: "pointer", fontWeight: 600 },
    ghostBtn: { background: "#f0f0f0", color: "#333", border: "none", borderRadius: 10, padding: "10px 16px", fontSize: 14, cursor: "pointer", fontWeight: 500 },
    chipActive: (bg, color) => ({ background: bg, color, border: `2px solid ${color}`, borderRadius: 20, padding: "6px 14px", fontSize: 13, cursor: "pointer", fontWeight: 600 }),
    chipInactive: { background: "#f0f0f0", color: "#666", border: "2px solid transparent", borderRadius: 20, padding: "6px 14px", fontSize: 13, cursor: "pointer", fontWeight: 500 },
  };

  return (
    <div style={s.screen}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <p style={{ margin: 0, fontSize: 10, color: "#aaa", textTransform: "uppercase", letterSpacing: 1 }}>QIC · Speed Park · B01</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#1a1a1a" }}>Site Observations</p>
        </div>
        <select value={role} onChange={e => setRole(e.target.value)}
          style={{ fontSize: 13, padding: "8px 12px", borderRadius: 10, border: "1px solid #ddd", background: "#fff", fontWeight: 600 }}>
          <option>Observer</option>
          <option>Contractor</option>
          <option>Reviewer</option>
        </select>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 16 }}>
        {[["Open", counts.open, "#E6F1FB", "#185FA5"], ["Pending", counts.pending, "#EEEDFE", "#3C3489"], ["Closed", counts.closed, "#EAF3DE", "#3B6D11"]].map(([l, v, bg, c]) => (
          <div key={l} style={{ background: bg, borderRadius: 10, padding: "10px 12px" }}>
            <p style={{ margin: 0, fontSize: 10, color: c, fontWeight: 600, textTransform: "uppercase" }}>{l}</p>
            <p style={{ margin: 0, fontSize: 24, fontWeight: 700, color: c }}>{v}</p>
          </div>
        ))}
      </div>

      {/* Filters — observer/reviewer only */}
      {role !== "Contractor" && (
        <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 4 }}>
          <select value={filterTag} onChange={e => setFilterTag(e.target.value)}
            style={{ fontSize: 13, padding: "7px 10px", borderRadius: 10, border: "1px solid #ddd", background: "#fff", flexShrink: 0 }}>
            <option value="All">All tags</option>
            {TAG_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            style={{ fontSize: 13, padding: "7px 10px", borderRadius: 10, border: "1px solid #ddd", background: "#fff", flexShrink: 0 }}>
            <option value="All">All statuses</option>
            {STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}

      {/* Contractor header */}
      {role === "Contractor" && (
        <p style={{ fontSize: 13, color: "#888", marginBottom: 12 }}>All open observations — latest first. Tap to respond.</p>
      )}

      {/* List */}
      {visibleObs.map(o => (
        <ObsCard key={o.id} o={o} onClick={() => setSelected(o)} />
      ))}
      {visibleObs.length === 0 && (
        <p style={{ textAlign: "center", color: "#aaa", marginTop: 40 }}>No observations found.</p>
      )}

      {/* FAB — new observation */}
      {role !== "Contractor" && role !== "Reviewer" && (
        <button onClick={() => setShowNew(true)}
          style={{ position: "fixed", bottom: 24, right: 20, width: 58, height: 58, borderRadius: "50%", background: "#185FA5", color: "#fff", border: "none", fontSize: 28, cursor: "pointer", boxShadow: "0 4px 16px rgba(24,95,165,0.4)", zIndex: 100, lineHeight: 1 }}>
          +
        </button>
      )}

      {/* ── NEW OBSERVATION MODAL ── */}
      {showNew && (
        <Modal onClose={() => { setShowNew(false); resetNew(); }}>
          <p style={{ margin: "0 0 16px", fontWeight: 700, fontSize: 17 }}>New Observation</p>

          {/* 1 — Photo */}
          <div style={s.card}>
            <p style={{ margin: "0 0 8px", fontWeight: 600, fontSize: 13 }}>1 · Photo</p>
            {!nPhoto ? (
              <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "16px", borderRadius: 10, border: "2px dashed #ddd", cursor: "pointer", color: "#185FA5", fontWeight: 600, fontSize: 15 }}>
                📷 Take or select photo
                <input type="file" accept="image/*" capture="environment" style={{ display: "none" }}
                  onChange={e => { if (e.target.files[0]) readFile(e.target.files[0], d => { setNPhoto(d); setNMarkup(null); setNMarkupMode(false); }); }} />
              </label>
            ) : nMarkupMode ? (
              <DrawCanvas src={nPhoto} existing={nMarkup} onSave={d => { setNMarkup(d); setNMarkupMode(false); }} />
            ) : (
              <div>
                <img src={nMarkup || nPhoto} alt="" style={{ width: "100%", borderRadius: 8, marginBottom: 8, maxHeight: 220, objectFit: "cover" }} />
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setNMarkupMode(true)} style={s.ghostBtn}>✏ Mark up</button>
                  <label style={{ ...s.ghostBtn, display: "inline-block" }}>
                    Replace
                    <input type="file" accept="image/*" capture="environment" style={{ display: "none" }}
                      onChange={e => { if (e.target.files[0]) readFile(e.target.files[0], d => { setNPhoto(d); setNMarkup(null); }); }} />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* 2 — Detail */}
          <div style={s.card}>
            <p style={{ margin: "0 0 10px", fontWeight: 600, fontSize: 13 }}>2 · Detail</p>
            <label style={s.label}>Title *</label>
            <input value={nTitle} onChange={e => setNTitle(e.target.value)} placeholder="e.g. Exposed rebar – Grid D4" style={s.input} />
            <label style={{ ...s.label, marginTop: 8 }}>Location</label>
            <input value={nLocation} onChange={e => setNLocation(e.target.value)} placeholder="e.g. Grid D4, Car Park Zone" style={s.input} />
            <label style={{ ...s.label, marginTop: 8 }}>Description</label>
            <textarea value={nDetail} onChange={e => setNDetail(e.target.value)} rows={3} placeholder="Additional detail..." style={s.textarea} />
          </div>

          {/* 3 — Tag */}
          <div style={s.card}>
            <p style={{ margin: "0 0 10px", fontWeight: 600, fontSize: 13 }}>3 · Tag type</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {TAG_TYPES.map(t => (
                <button key={t.id} onClick={() => setNTag(t.id)}
                  style={nTag === t.id ? s.chipActive(t.bg, t.color) : s.chipInactive}>
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
            <p style={{ margin: "0 0 6px", fontWeight: 600, fontSize: 12, color: "#666" }}>Priority</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["Low", "Medium", "High", "Critical"].map(p => (
                <button key={p} onClick={() => setNPri(p)}
                  style={nPri === p ? s.chipActive(PRIORITY_COLORS[p].bg, PRIORITY_COLORS[p].text) : s.chipInactive}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* 4 — Assign */}
          <div style={s.card}>
            <p style={{ margin: "0 0 10px", fontWeight: 600, fontSize: 13 }}>4 · Assign to</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {CONTRACTORS.map(c => (
                <button key={c} onClick={() => setNContractor(c)}
                  style={nContractor === c ? { ...s.chipActive("#E6F1FB", "#185FA5") } : s.chipInactive}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <button onClick={() => { setShowNew(false); resetNew(); }} style={s.ghostBtn}>Cancel</button>
            <button onClick={submitNew} style={{ ...s.primaryBtn, flex: 1 }}>Log Observation</button>
          </div>
        </Modal>
      )}

      {/* ── DETAIL MODAL ── */}
      {sel && (
        <Modal onClose={() => { setSelected(null); setComment(""); setCoPhoto(null); setCoMarkup(null); setCoMarkupMode(false); setCoComment(""); }}>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <p style={{ margin: "0 0 2px", fontWeight: 700, fontSize: 16 }}>{sel.title}</p>
              <p style={{ margin: 0, fontSize: 12, color: "#888" }}>📍 {sel.location} · {sel.createdAt}</p>
            </div>
            <StatusBadge status={sel.status} />
          </div>

          {/* Badges */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
            <TagBadge tagId={sel.tagType} />
            <PriBadge p={sel.priority} />
            <span style={{ fontSize: 12, color: "#888", alignSelf: "center" }}>→ {sel.assignedTo}</span>
          </div>

          {/* Observation photo */}
          {(sel.markup || sel.photo) && (
            <img src={sel.markup || sel.photo} alt=""
              style={{ width: "100%", borderRadius: 10, marginBottom: 12, maxHeight: 260, objectFit: "cover", border: "1px solid #eee" }} />
          )}

          {sel.detail && <p style={{ fontSize: 14, color: "#555", marginBottom: 12, lineHeight: 1.6 }}>{sel.detail}</p>}

          {/* Closeout from contractor */}
          {sel.closeoutPhoto && (
            <div style={{ background: "#EAF3DE", borderRadius: 10, padding: "12px 14px", marginBottom: 12 }}>
              <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700, color: "#3B6D11" }}>Contractor close-out</p>
              <img src={sel.closeoutPhoto} alt="" style={{ width: "100%", borderRadius: 8, marginBottom: 8, maxHeight: 200, objectFit: "cover" }} />
              <p style={{ margin: 0, fontSize: 14 }}>{sel.closeoutComment}</p>
            </div>
          )}

          {/* Comments */}
          <div style={{ borderTop: "1px solid #eee", paddingTop: 12, marginBottom: 12 }}>
            <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: 14 }}>Comments</p>
            {sel.comments.length === 0 && <p style={{ fontSize: 13, color: "#aaa" }}>No comments yet.</p>}
            {sel.comments.map((c, i) => (
              <div key={i} style={{ background: "#f7f7f5", borderRadius: 10, padding: "10px 12px", marginBottom: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{c.role}</span>
                  <span style={{ fontSize: 11, color: "#aaa" }}>{c.ts}</span>
                </div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{c.text}</p>
              </div>
            ))}
          </div>

          {/* Contractor close-out upload */}
          {role === "Contractor" && sel.status === "Action Required" && !sel.closeoutPhoto && (
            <div style={{ borderTop: "1px solid #eee", paddingTop: 12, marginBottom: 12 }}>
              <p style={{ margin: "0 0 10px", fontWeight: 700, fontSize: 14 }}>Upload close-out</p>
              {!coPhoto ? (
                <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "14px", borderRadius: 10, border: "2px dashed #ddd", cursor: "pointer", color: "#185FA5", fontWeight: 600 }}>
                  📷 Select close-out photo
                  <input type="file" accept="image/*" capture="environment" style={{ display: "none" }}
                    onChange={e => { if (e.target.files[0]) readFile(e.target.files[0], setCoPhoto); }} />
                </label>
              ) : coMarkupMode ? (
                <DrawCanvas src={coPhoto} existing={coMarkup} onSave={d => { setCoMarkup(d); setCoMarkupMode(false); }} />
              ) : (
                <div>
                  <img src={coMarkup || coPhoto} alt="" style={{ width: "100%", borderRadius: 8, marginBottom: 8, maxHeight: 200, objectFit: "cover" }} />
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <button onClick={() => setCoMarkupMode(true)} style={s.ghostBtn}>✏ Mark up</button>
                    <button onClick={() => { setCoPhoto(null); setCoMarkup(null); }} style={s.ghostBtn}>Remove</button>
                  </div>
                </div>
              )}
              <textarea value={coComment} onChange={e => setCoComment(e.target.value)} rows={3}
                placeholder="Close-out comment — describe what was done..." style={{ ...s.textarea, marginTop: 8 }} />
              <button onClick={submitCloseout} style={{ ...s.primaryBtn, width: "100%", marginTop: 10, background: "#534AB7" }}>
                Submit for review
              </button>
            </div>
          )}

          {/* Comment input */}
          <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2}
            placeholder="Add a comment..." style={{ ...s.textarea, marginBottom: 10 }} />

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={addComment} style={s.ghostBtn}>Post comment</button>

            {role !== "Contractor" && sel.status === "Open" && (
              <button onClick={() => update(sel.id, { status: "Action Required" })}
                style={{ ...s.primaryBtn, background: "#854F0B" }}>
                Send for action
              </button>
            )}
            {role === "Reviewer" && sel.status === "Pending Review" && (
              <>
                <button onClick={() => update(sel.id, { status: "Closed" })}
                  style={{ ...s.primaryBtn, background: "#3B6D11" }}>
                  ✓ Approve & close
                </button>
                <button onClick={() => update(sel.id, { status: "Rejected" })}
                  style={{ ...s.primaryBtn, background: "#A32D2D" }}>
                  Reject
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}