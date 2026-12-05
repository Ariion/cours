// src/components/GraphCanvas.jsx
// Repère de maths façon feuille : courbe fournie + dessin libre de l'élève
// (croix, gros points, encoches, traits pleins et pointillés, gomme, déplacer).

import { useRef, useState, useMemo } from "react";

// ── Encodage du dessin dans la réponse texte ──────────────────────────────────
// reponse = "texte libre" + (optionnel) "\n⟦dessin⟧[json]"
const MARQ = "\n⟦dessin⟧";
export function splitReponse(str) {
  const s = str || "";
  const i = s.indexOf(MARQ);
  if (i === -1) return { texte: s, dessin: [] };
  let dessin = [];
  try { dessin = JSON.parse(s.slice(i + MARQ.length)) || []; } catch { dessin = []; }
  return { texte: s.slice(0, i), dessin };
}
export function joinReponse(texte, dessin) {
  const t = texte || "";
  if (!dessin || dessin.length === 0) return t;
  return t + MARQ + JSON.stringify(dessin);
}

// ── Outils ────────────────────────────────────────────────────────────────────
const OUTILS = [
  { k: "x", label: "Croix", icon: "✕", tip: "Point exact (croix)" },
  { k: "p", label: "Gros point", icon: "●", tip: "Extrémité qui appartient à la courbe" },
  { k: "o", label: "Encoche", icon: "○", tip: "Extrémité qui n'appartient pas" },
  { k: "l", label: "Trait", icon: "╱", tip: "Trait plein : glisse du début à la fin" },
  { k: "d", label: "Pointillés", icon: "┄", tip: "Trait en pointillés : glisse du début à la fin" },
  { k: "t", label: "Texte", icon: "Aa", tip: "Écrire une étiquette sur le repère" },
  { k: "m", label: "Déplacer", icon: "✋", tip: "Attrape un point, un trait ou un texte pour le bouger" },
  { k: "e", label: "Gomme", icon: "⌫", tip: "Touche un élément pour l'effacer" },
];

const BLEU = "#1d4ed8";

function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const L = dx * dx + dy * dy;
  let t = L === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / L;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function Marque({ t, cx, cy, color, size = 5 }) {
  if (t === "x") {
    return (
      <g stroke={color} strokeWidth="2" strokeLinecap="round">
        <line x1={cx - size} y1={cy - size} x2={cx + size} y2={cy + size} />
        <line x1={cx - size} y1={cy + size} x2={cx + size} y2={cy - size} />
      </g>
    );
  }
  if (t === "p") return <circle cx={cx} cy={cy} r={size - 0.5} fill={color} />;
  return <circle cx={cx} cy={cy} r={size - 0.5} fill="#fff" stroke={color} strokeWidth="2" />;
}

// ── Un repère ─────────────────────────────────────────────────────────────────
export default function GraphCanvas({ spec, dessin = [], onChange, readOnly = false, maxWidth = 620 }) {
  const svgRef = useRef(null);
  const [outil, setOutil] = useState("x");
  const [aimant, setAimant] = useState(true);
  const [apercu, setApercu] = useState(null);   // trait en cours {x1,y1,x2,y2,k}
  const [pending, setPending] = useState(null); // 1er point en mode clic-clic
  const [drag, setDrag] = useState(null);       // déplacement {i, part}
  const [historique, setHistorique] = useState([]);

  const interactif = !!onChange && !readOnly;
  const g = useMemo(() => {
    const xr = spec.xmax - spec.xmin, yr = spec.ymax - spec.ymin;
    const xstep = spec.xstep || 1, ystep = spec.ystep || 1;
    const custom = spec.xstep || spec.ystep;
    const m = { l: 34, r: 22, t: 18, b: 30 };
    const Wp = 560;
    const ux = Wp / xr;
    const Hp = custom ? Math.round(Wp * 0.62) : Math.min(yr * Math.min(ux, 40), 460);
    const uy = Hp / yr;
    return { xr, yr, xstep, ystep, m, Wp, Hp, ux, uy, W: Wp + m.l + m.r, H: Hp + m.t + m.b };
  }, [spec]);

  const px = x => g.m.l + (x - spec.xmin) * g.ux;
  const py = y => g.m.t + (spec.ymax - y) * g.uy;
  const sx = aimant ? g.xstep / 2 : g.xstep / 20;
  const sy = aimant ? g.ystep / 2 : g.ystep / 20;
  const arrondi = (v, s) => Math.round(v / s) * s;
  const propre = v => Math.round(v * 1000) / 1000;

  const pointDe = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * g.W;
    const vy = ((e.clientY - r.top) / r.height) * g.H;
    let x = spec.xmin + (vx - g.m.l) / g.ux;
    let y = spec.ymax - (vy - g.m.t) / g.uy;
    x = Math.max(spec.xmin, Math.min(spec.xmax, x));
    y = Math.max(spec.ymin, Math.min(spec.ymax, y));
    return { x: propre(arrondi(x, sx)), y: propre(arrondi(y, sy)), rx: x, ry: y };
  };

  const pousser = (items) => { setHistorique(h => [...h.slice(-30), dessin]); onChange(items); };

  // élément le plus proche (en pixels) pour gomme / déplacer
  const plusProche = (p) => {
    let best = null, bd = 16;
    dessin.forEach((it, i) => {
      if (it.k === "l" || it.k === "d") {
        const d1 = Math.hypot(px(it.x1) - px(p.rx), py(it.y1) - py(p.ry));
        const d2 = Math.hypot(px(it.x2) - px(p.rx), py(it.y2) - py(p.ry));
        if (d1 < bd) { bd = d1; best = { i, part: 1 }; }
        if (d2 < bd) { bd = d2; best = { i, part: 2 }; }
        const dm = distSeg(px(p.rx), py(p.ry), px(it.x1), py(it.y1), px(it.x2), py(it.y2));
        if (dm < bd) { bd = dm; best = { i, part: 0 }; }
      } else {
        const d = Math.hypot(px(it.x) - px(p.rx), py(it.y) - py(p.ry));
        if (d < bd + 4) { bd = d; best = { i, part: 0 }; }
      }
    });
    return best;
  };

  const onDown = (e) => {
    if (!interactif) return;
    e.preventDefault();
    svgRef.current.setPointerCapture?.(e.pointerId);
    const p = pointDe(e);
    if (outil === "x" || outil === "p" || outil === "o") {
      pousser([...dessin, { k: outil, x: p.x, y: p.y }]);
    } else if (outil === "t") {
      const txt = window.prompt("Texte à écrire sur le repère :");
      if (txt && txt.trim()) pousser([...dessin, { k: "t", x: p.x, y: p.y, s: txt.trim().slice(0, 40) }]);
    } else if (outil === "e") {
      const n = plusProche(p);
      if (n) pousser(dessin.filter((_, i) => i !== n.i));
    } else if (outil === "m") {
      const n = plusProche(p);
      if (n) { setHistorique(h => [...h.slice(-30), dessin]); setDrag({ ...n, dx: 0, dy: 0, from: p }); }
    } else if (outil === "l" || outil === "d") {
      if (pending) {
        if (pending.x !== p.x || pending.y !== p.y) {
          pousser([...dessin, { k: outil, x1: pending.x, y1: pending.y, x2: p.x, y2: p.y }]);
        }
        setPending(null); setApercu(null);
      } else {
        setPending({ x: p.x, y: p.y, moved: false });
        setApercu({ k: outil, x1: p.x, y1: p.y, x2: p.x, y2: p.y });
      }
    }
  };

  const onMove = (e) => {
    if (!interactif) return;
    const p = pointDe(e);
    if (drag) {
      const dx = p.x - drag.from.x, dy = p.y - drag.from.y;
      if (dx === 0 && dy === 0) return;
      onChange(dessin.map((it, i) => {
        if (i !== drag.i) return it;
        if (it.k === "l" || it.k === "d") {
          if (drag.part === 1) return { ...it, x1: propre(it.x1 + dx), y1: propre(it.y1 + dy) };
          if (drag.part === 2) return { ...it, x2: propre(it.x2 + dx), y2: propre(it.y2 + dy) };
          return { ...it, x1: propre(it.x1 + dx), y1: propre(it.y1 + dy), x2: propre(it.x2 + dx), y2: propre(it.y2 + dy) };
        }
        return { ...it, x: propre(it.x + dx), y: propre(it.y + dy) };
      }));
      setDrag({ ...drag, from: p });
    } else if (pending) {
      setApercu({ k: outil, x1: pending.x, y1: pending.y, x2: p.x, y2: p.y });
      if (p.x !== pending.x || p.y !== pending.y) setPending(pd => pd && { ...pd, moved: true });
    }
  };

  const onUp = (e) => {
    if (!interactif) return;
    if (drag) { setDrag(null); return; }
    if (pending && pending.moved) {
      const p = pointDe(e);
      if (p.x !== pending.x || p.y !== pending.y) {
        pousser([...dessin, { k: outil, x1: pending.x, y1: pending.y, x2: p.x, y2: p.y }]);
      }
      setPending(null); setApercu(null);
    }
    // sinon : simple clic, on attend le 2e clic (mode clic-clic)
  };

  const annuler = () => {
    setPending(null); setApercu(null);
    if (historique.length) { onChange(historique[historique.length - 1]); setHistorique(h => h.slice(0, -1)); }
  };
  const toutEffacer = () => {
    if (!dessin.length) return;
    if (window.confirm("Effacer tout ce que tu as dessiné sur ce repère ?")) { pousser([]); setPending(null); setApercu(null); }
  };

  // ── Rendu ──
  const xs = [], ys = [];
  for (let v = Math.ceil(spec.xmin / g.xstep) * g.xstep; v <= spec.xmax + 1e-9; v += g.xstep) xs.push(propre(v));
  for (let v = Math.ceil(spec.ymin / g.ystep) * g.ystep; v <= spec.ymax + 1e-9; v += g.ystep) ys.push(propre(v));
  const axeX = spec.ymin <= 0 && spec.ymax >= 0 ? py(0) : py(spec.ymin);
  const axeY = spec.xmin <= 0 && spec.xmax >= 0 ? px(0) : px(spec.xmin);
  const clipId = useMemo(() => "clip" + Math.random().toString(36).slice(2, 8), []);
  const labY = spec.ylabelEvery || 1;

  const trait = (it, couleur, key, w = 2) => (
    <line key={key} x1={px(it.x1)} y1={py(it.y1)} x2={px(it.x2)} y2={py(it.y2)}
      stroke={couleur} strokeWidth={w} strokeLinecap="round"
      strokeDasharray={it.k === "d" || it.d === 1 ? "7 5" : undefined} />
  );

  const curseur = !interactif ? "default" : outil === "m" ? "grab" : outil === "e" ? "not-allowed" : "crosshair";

  return (
    <div style={{ width: "100%", maxWidth }}>
      {interactif && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8, alignItems: "center" }}>
          {OUTILS.map(o => (
            <button key={o.k} type="button" title={o.tip} onClick={() => { setOutil(o.k); setPending(null); setApercu(null); }}
              style={{
                padding: "7px 11px", borderRadius: 9, cursor: "pointer", fontFamily: "inherit",
                border: `2px solid ${outil === o.k ? "#6366f1" : "#e2e8f0"}`,
                background: outil === o.k ? "#eef2ff" : "#fff",
                color: outil === o.k ? "#4338ca" : "#475569", fontSize: 13, fontWeight: 700,
                display: "flex", alignItems: "center", gap: 6
              }}>
              <span style={{ fontSize: 15, lineHeight: 1 }}>{o.icon}</span>{o.label}
            </button>
          ))}
          <span style={{ width: 8 }} />
          <button type="button" onClick={annuler} disabled={!historique.length}
            style={{ padding: "7px 11px", borderRadius: 9, border: "2px solid #e2e8f0", background: "#fff", color: historique.length ? "#475569" : "#cbd5e1", fontSize: 13, fontWeight: 700, cursor: historique.length ? "pointer" : "default", fontFamily: "inherit" }}>
            ↶ Annuler
          </button>
          <button type="button" onClick={toutEffacer} disabled={!dessin.length}
            style={{ padding: "7px 11px", borderRadius: 9, border: "2px solid #e2e8f0", background: "#fff", color: dessin.length ? "#b91c1c" : "#cbd5e1", fontSize: 13, fontWeight: 700, cursor: dessin.length ? "pointer" : "default", fontFamily: "inherit" }}>
            Tout effacer
          </button>
          <label style={{ marginLeft: "auto", fontSize: 12, color: "#64748b", display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
            <input type="checkbox" checked={aimant} onChange={e => setAimant(e.target.checked)} />
            Aimanter à la grille
          </label>
        </div>
      )}

      <svg ref={svgRef} viewBox={`0 0 ${g.W} ${g.H}`} width="100%"
        style={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: 8, touchAction: interactif ? "none" : "auto", cursor: curseur, display: "block", userSelect: "none" }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { if (drag) setDrag(null); }}>
        <defs>
          <clipPath id={clipId}><rect x={g.m.l} y={g.m.t} width={g.Wp} height={g.Hp} /></clipPath>
        </defs>

        {/* grille */}
        {xs.map(v => <line key={"gx" + v} x1={px(v)} y1={g.m.t} x2={px(v)} y2={g.m.t + g.Hp} stroke="#dbe4f0" strokeWidth="1" />)}
        {ys.map(v => <line key={"gy" + v} x1={g.m.l} y1={py(v)} x2={g.m.l + g.Wp} y2={py(v)} stroke="#dbe4f0" strokeWidth="1" />)}

        {/* axes */}
        <line x1={g.m.l} y1={axeX} x2={g.m.l + g.Wp} y2={axeX} stroke="#1e293b" strokeWidth="1.6" />
        <line x1={axeY} y1={g.m.t + g.Hp} x2={axeY} y2={g.m.t} stroke="#1e293b" strokeWidth="1.6" />
        <path d={`M${g.m.l + g.Wp - 7} ${axeX - 4} L${g.m.l + g.Wp} ${axeX} L${g.m.l + g.Wp - 7} ${axeX + 4}`} fill="none" stroke="#1e293b" strokeWidth="1.6" />
        <path d={`M${axeY - 4} ${g.m.t + 7} L${axeY} ${g.m.t} L${axeY + 4} ${g.m.t + 7}`} fill="none" stroke="#1e293b" strokeWidth="1.6" />

        {/* graduations */}
        {xs.filter(v => v !== 0).map(v => (
          <g key={"tx" + v}>
            <line x1={px(v)} y1={axeX - 3} x2={px(v)} y2={axeX + 3} stroke="#1e293b" />
            <text x={px(v)} y={Math.min(axeX + 16, g.m.t + g.Hp + 14)} fontSize="11" textAnchor="middle" fill="#334155" fontFamily="DM Sans, sans-serif">{String(v).replace("-", "−")}</text>
          </g>
        ))}
        {ys.filter(v => v !== 0).map((v, i) => (Math.round(v / g.ystep) % labY === 0) && (
          <g key={"ty" + v}>
            <line x1={axeY - 3} y1={py(v)} x2={axeY + 3} y2={py(v)} stroke="#1e293b" />
            <text x={Math.max(axeY - 7, g.m.l - 4)} y={py(v) + 4} fontSize="11" textAnchor="end" fill="#334155" fontFamily="DM Sans, sans-serif">{String(v).replace("-", "−")}</text>
          </g>
        ))}
        {spec.xmin <= 0 && spec.xmax >= 0 && spec.ymin <= 0 && spec.ymax >= 0 && (
          <text x={axeY - 6} y={axeX + 14} fontSize="11" textAnchor="end" fill="#334155" fontFamily="DM Sans, sans-serif">0</text>
        )}
        {spec.xname && <text x={g.m.l + g.Wp - 2} y={axeX - 8} fontSize="11" textAnchor="end" fill="#475569" fontFamily="DM Sans, sans-serif">{spec.xname}</text>}
        {spec.yname && <text x={axeY + 8} y={g.m.t + 8} fontSize="11" fill="#475569" fontFamily="DM Sans, sans-serif">{spec.yname}</text>}

        <g clipPath={`url(#${clipId})`}>
          {/* traits de l'énoncé */}
          {(spec.traits || []).map((t, i) => trait({ ...t, k: t.d === 1 ? "d" : "l" }, "#475569", "st" + i, 1.6))}
          {/* courbes */}
          {(spec.courbes || []).map((c, i) => (
            <polyline key={"c" + i} fill="none" stroke="#111827" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"
              points={c.pts.map(p => `${px(p[0])},${py(p[1])}`).join(" ")} />
          ))}
        </g>
        {/* marques de l'énoncé */}
        {(spec.marques || []).map((m, i) => <Marque key={"m" + i} t={m.t} cx={px(m.x)} cy={py(m.y)} color="#111827" />)}
        {(spec.etiq || []).map((e, i) => (
          <text key={"e" + i} x={px(e.x)} y={py(e.y)} fontSize="12.5" fill="#1e293b" fontFamily="'Source Serif 4', Georgia, serif" fontStyle="italic">{e.t}</text>
        ))}

        {/* dessin de l'élève */}
        {dessin.map((it, i) => {
          if (it.k === "l" || it.k === "d") return trait(it, BLEU, "d" + i, 2.2);
          if (it.k === "t") return <text key={"d" + i} x={px(it.x)} y={py(it.y)} fontSize="13" fontWeight="700" fill={BLEU} fontFamily="'Source Serif 4', Georgia, serif">{it.s}</text>;
          return <Marque key={"d" + i} t={it.k} cx={px(it.x)} cy={py(it.y)} color={BLEU} size={5.5} />;
        })}
        {apercu && trait(apercu, BLEU, "ap", 2)}
        {pending && <circle cx={px(pending.x)} cy={py(pending.y)} r="4" fill={BLEU} opacity=".5" />}
      </svg>
      {interactif && (
        <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 6 }}>
          {outil === "l" || outil === "d"
            ? "Glisse du début à la fin du trait, ou clique le début puis la fin."
            : outil === "m" ? "Attrape un élément pour le déplacer (un bout de trait pour l'allonger)."
            : outil === "e" ? "Touche un élément pour l'effacer."
            : "Touche le repère pour poser l'élément."}
        </div>
      )}
    </div>
  );
}

// ── Plusieurs repères en grille (ex : « fonction ou non » courbes a à d) ──────
export function GraphGrille({ spec }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, width: "100%" }}>
      {spec.grille.map((s, i) => (
        <div key={i}>
          <div style={{ fontWeight: 800, fontSize: 14, color: "#334155", marginBottom: 4, fontFamily: "DM Sans, sans-serif" }}>{(spec.noms || [])[i]}</div>
          <GraphCanvas spec={s} maxWidth={320} />
        </div>
      ))}
    </div>
  );
}
