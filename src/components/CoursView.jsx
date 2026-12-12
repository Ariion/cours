// src/components/CoursView.jsx
// Vue cours style Kartable — sommaire latéral, sections numérotées I/II/III, quiz final

import { useState, useEffect, useRef } from "react";
import MathRenderer, { MathBlock } from "./MathRenderer";
import GraphCanvas, { GraphGrille } from "./GraphCanvas";

function loadKaTeX() {
  return new Promise((resolve) => {
    if (window.katex) { resolve(window.katex); return; }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css";
    document.head.appendChild(link);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js";
    script.onload = () => resolve(window.katex);
    document.head.appendChild(script);
  });
}

// ── Types de blocs → rendu Kartable ───────────────────────────────────────────
const BLOC_STYLES = {
  definition: { bg: "#eff6ff", border: "#3b82f6", label: "DÉFINITION", labelBg: "#3b82f6", labelColor: "#fff", titleColor: "#1d4ed8" },
  theoreme:   { bg: "#fff9ed", border: "#f59e0b", label: "THÉORÈME",   labelBg: "#f59e0b", labelColor: "#fff", titleColor: "#92400e" },
  exemple:    { bg: "#f9fafb", border: "#9ca3af", label: "EXEMPLE",    labelBg: "#6b7280", labelColor: "#fff", titleColor: "#374151" },
  methode:    { bg: "#f5f3ff", border: "#8b5cf6", label: "MÉTHODE",    labelBg: "#8b5cf6", labelColor: "#fff", titleColor: "#5b21b6" },
  remarque:   { bg: "#fffbeb", border: "#f59e0b", label: "REMARQUE",   labelBg: "#fef3c7", labelColor: "#92400e", icon: "🤓", titleColor: "#92400e" },
};

// ── Rendu d'un bloc ─────────────────────────────────────────────────────────────
function Bloc({ block }) {
  const s = BLOC_STYLES[block.type];

  if (block.type === "texte") {
    return (
      <p style={{ fontSize: 16, lineHeight: 1.85, color: "#374151", margin: "0 0 16px", fontFamily: "'Source Serif 4', Georgia, serif" }}>
        <MathRenderer formula={block.content} block={false} />
      </p>
    );
  }

  if (block.type === "formule") {
    return (
      <div style={{ margin: "20px 0", padding: "18px 24px", background: "#f0f5ff", borderRadius: 10, border: "1px solid #c7d7fd", textAlign: "center" }}>
        <MathBlock formula={block.content} />
      </div>
    );
  }

  if (block.type === "figure") {
    const spec = block.figure;
    if (!spec && !block.svg && !block.src) return null;
    return (
      <figure style={{ margin: "20px 0", padding: 16, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        {block.titre && <div style={{ fontSize: 14, fontWeight: 800, color: "#334155", alignSelf: "flex-start", fontFamily: "DM Sans, sans-serif" }}>{block.titre}</div>}
        {block.src
          ? <img src={block.src} alt={block.titre || "Figure"} style={{ width: "100%", maxWidth: 680, height: "auto" }} />
          : block.svg
          ? <div style={{ width: "100%", display: "flex", justifyContent: "center", overflowX: "auto" }} dangerouslySetInnerHTML={{ __html: block.svg }} />
          : spec.grille ? <GraphGrille spec={spec} /> : <GraphCanvas spec={spec} readOnly maxWidth={560} />}
        {block.content && (
          <figcaption style={{ fontSize: 14, color: "#475569", lineHeight: 1.7, alignSelf: "stretch", fontFamily: "'Source Serif 4', Georgia, serif" }}>
            <MathRenderer formula={block.content} block={false} />
          </figcaption>
        )}
      </figure>
    );
  }

  if (!s) return null;

  // Bloc remarque (style spécial avec emoji)
  if (block.type === "remarque") {
    return (
      <div style={{ margin: "16px 0", background: s.bg, border: `1px solid #fde68a`, borderRadius: 10, padding: "16px 20px", display: "flex", gap: 14 }}>
        <div style={{ fontSize: 24, flexShrink: 0, marginTop: 2 }}>🤓</div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#92400e", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>REMARQUE</div>
          {block.titre && <div style={{ fontSize: 15, fontWeight: 700, color: "#92400e", marginBottom: 8 }}>{block.titre}</div>}
          <div style={{ fontSize: 15, lineHeight: 1.8, color: "#78350f", fontFamily: "'Source Serif 4', Georgia, serif" }}>
            <MathRenderer formula={block.content} block={false} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ margin: "16px 0", background: s.bg, border: `1px solid ${s.border}40`, borderRadius: 10, overflow: "hidden" }}>
      {/* Badge label */}
      <div style={{ padding: "0 20px", paddingTop: 14, paddingBottom: block.titre ? 0 : 14, display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 11, fontWeight: 800, background: s.labelBg, color: s.labelColor, padding: "3px 10px", borderRadius: 4, letterSpacing: "0.08em", flexShrink: 0 }}>
          {s.label}
        </span>
        {block.titre && <span style={{ fontSize: 15, fontWeight: 700, color: s.titleColor, fontFamily: "'Source Serif 4', Georgia, serif" }}>{block.titre}</span>}
      </div>
      <div style={{ padding: "10px 20px 16px", fontSize: 15, lineHeight: 1.85, color: "#374151", fontFamily: "'Source Serif 4', Georgia, serif", whiteSpace: "pre-line" }}>
        <MathRenderer formula={block.content} block={false} />
      </div>
    </div>
  );
}

// ── Sections (groupes de blocs numérotés) ─────────────────────────────────────
// On regroupe les blocs par sections basées sur les blocs "texte" principaux
// et on numérote avec des chiffres romains comme Kartable

function groupBlocksIntoSections(blocks) {
  // Si l'IA a généré des blocs, on crée des sections logiques
  // On regroupe : intro texte → puis les blocs associés
  const sections = [];
  let current = null;

  for (const block of blocks) {
    // Heuristique : un bloc texte long (>100 chars) commence une section
    const isHeader = block.type === "texte" && (block.content || "").length > 80 && sections.length < 8;

    if (isHeader && current) {
      sections.push(current);
      current = { title: (block.content || "").slice(0, 60) + "…", blocks: [block] };
    } else if (!current) {
      if (block.type === "texte" && (block.content || "").length > 60) {
        current = { title: (block.content || "").slice(0, 60) + "…", blocks: [block] };
      } else {
        // Crée une section générique
        current = { title: null, blocks: [block] };
      }
    } else {
      current.blocks.push(block);
    }
  }
  if (current) sections.push(current);

  // Si trop peu de sections, on ne sectionne pas
  if (sections.length <= 1) return [{ title: null, blocks }];
  return sections;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

// ── Quiz intégré ────────────────────────────────────────────────────────────────
function QuizBlock({ questions }) {
  const [step, setStep] = useState(0); // index question
  const [answers, setAnswers] = useState({}); // qid -> choix
  const [submitted, setSubmitted] = useState(false);
  const [showExpl, setShowExpl] = useState({});

  if (!questions || questions.length === 0) return null;

  const q = questions[step];
  const total = questions.length;
  const answered = Object.keys(answers).length;

  const handleAnswer = (qid, choice) => {
    if (answers[qid] !== undefined) return; // déjà répondu
    setAnswers(prev => ({ ...prev, [qid]: choice }));
    setShowExpl(prev => ({ ...prev, [qid]: true }));
    // Avance auto après 1.5s
    if (step < total - 1) {
      setTimeout(() => setStep(s => s + 1), 1800);
    } else {
      setTimeout(() => setSubmitted(true), 1800);
    }
  };

  const score = questions.filter(q => answers[q.id] === q.bonne_reponse).length;

  if (submitted) {
    return (
      <div style={{ marginTop: 40, background: "linear-gradient(135deg, #f0fdf4, #dcfce7)", border: "1px solid #86efac", borderRadius: 14, padding: "28px 32px" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>
            {score === total ? "🏆" : score >= total * 0.7 ? "🎉" : score >= total * 0.5 ? "📚" : "💪"}
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#15803d", marginBottom: 4 }}>
            {score}/{total} — {score === total ? "Parfait !" : score >= total * 0.7 ? "Très bien !" : score >= total * 0.5 ? "Bien, continue !" : "Continue à réviser !"}
          </div>
          <div style={{ fontSize: 14, color: "#166534" }}>
            {score === total ? "Tu maîtrises ce cours 🌟" : `Tu as ${total - score} question${total - score > 1 ? "s" : ""} à revoir`}
          </div>
        </div>

        {/* Récapitulatif avec explications */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {questions.map((q, i) => {
            const isCorrect = answers[q.id] === q.bonne_reponse;
            return (
              <div key={q.id} style={{ background: "#fff", borderRadius: 10, padding: "14px 18px", border: `1px solid ${isCorrect ? "#86efac" : "#fca5a5"}` }}>
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ fontSize: 16, flexShrink: 0 }}>{isCorrect ? "✅" : "❌"}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b", marginBottom: 6 }}>
                      <MathRenderer formula={q.question} block={false} />
                    </div>
                    {!isCorrect && (
                      <div style={{ fontSize: 13, color: "#dc2626", marginBottom: 4 }}>
                        Ta réponse : <strong>{answers[q.id]}</strong> — Bonne réponse : <strong style={{ color: "#16a34a" }}>{q.bonne_reponse}</strong>
                      </div>
                    )}
                    {q.explication && (
                      <div style={{ fontSize: 13, color: "#374151", background: isCorrect ? "#f0fdf4" : "#fff7ed", padding: "8px 12px", borderRadius: 8, border: `1px solid ${isCorrect ? "#bbf7d0" : "#fed7aa"}`, marginTop: 6, lineHeight: 1.7 }}>
                        💡 <MathRenderer formula={q.explication} block={false} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button onClick={() => { setStep(0); setAnswers({}); setSubmitted(false); setShowExpl({}); }}
          style={{ marginTop: 20, width: "100%", padding: "12px", borderRadius: 10, border: "none", background: "#16a34a", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          🔄 Recommencer le quiz
        </button>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 40, background: "#fff", border: "2px solid #e0e7ff", borderRadius: 14, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>🧠</span>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>Quiz du cours</span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {questions.map((_, i) => (
            <div key={i} style={{ width: 28, height: 6, borderRadius: 3, background: i < step ? "#a5f3fc" : i === step ? "#fff" : "rgba(255,255,255,0.3)", transition: "all 0.3s" }} />
          ))}
        </div>
      </div>

      {/* Question */}
      <div style={{ padding: "24px 28px" }}>
        <div style={{ fontSize: 12, color: "#6366f1", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
          Question {step + 1}/{total}
        </div>
        <div style={{ fontSize: 17, fontWeight: 600, color: "#1e293b", lineHeight: 1.6, marginBottom: 20 }}>
          <MathRenderer formula={q.question} block={false} />
        </div>

        {/* Options */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {q.options.map((opt, i) => {
            const isSelected = answers[q.id] === opt;
            const isCorrect = opt === q.bonne_reponse;
            const hasAnswered = answers[q.id] !== undefined;
            let bg = "#f8f9ff", border = "#e0e7ff", color = "#374151";
            if (hasAnswered) {
              if (isCorrect) { bg = "#f0fdf4"; border = "#86efac"; color = "#15803d"; }
              else if (isSelected) { bg = "#fff5f5"; border = "#fca5a5"; color = "#dc2626"; }
              else { bg = "#f8f9ff"; border = "#e2e8f0"; color = "#94a3b8"; }
            } else if (isSelected) {
              bg = "#eef2ff"; border = "#6366f1"; color = "#4338ca";
            }

            return (
              <button key={i} type="button"
                onClick={() => handleAnswer(q.id, opt)}
                disabled={hasAnswered}
                style={{ padding: "12px 18px", borderRadius: 10, border: `1.5px solid ${border}`, background: bg, color, fontSize: 15, fontWeight: hasAnswered && isCorrect ? 700 : 500, cursor: hasAnswered ? "default" : "pointer", textAlign: "left", fontFamily: "inherit", transition: "all 0.2s", display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ width: 26, height: 26, borderRadius: "50%", border: `2px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color, flexShrink: 0, background: hasAnswered && isCorrect ? "#86efac" : hasAnswered && isSelected ? "#fca5a5" : "transparent" }}>
                  {hasAnswered ? (isCorrect ? "✓" : isSelected ? "✗" : ["A","B","C","D"][i]) : ["A","B","C","D"][i]}
                </span>
                <MathRenderer formula={opt} block={false} />
              </button>
            );
          })}
        </div>

        {/* Explication inline */}
        {showExpl[q.id] && q.explication && (
          <div style={{ marginTop: 14, padding: "12px 16px", background: answers[q.id] === q.bonne_reponse ? "#f0fdf4" : "#fff7ed", borderRadius: 10, border: `1px solid ${answers[q.id] === q.bonne_reponse ? "#bbf7d0" : "#fed7aa"}`, fontSize: 14, lineHeight: 1.7, color: "#374151" }}>
            💡 <strong>{answers[q.id] === q.bonne_reponse ? "Correct !" : "Pas tout à fait."}</strong> &nbsp;
            <MathRenderer formula={q.explication} block={false} />
          </div>
        )}
      </div>
    </div>
  );
}


// ── Mode chapitres : cours découpé en chapitres courts (blocs "chapitre") ──────
// Un bloc {type:"chapitre", titre, content} ouvre un chapitre. Les blocs
// exemple et remarque sont repliés par défaut (sauf si replie:false) et un bloc
// peut porter une "ancre" (étiquette courte) qui devient une puce de sommaire.
const REPLIE_PAR_DEFAUT = ["exemple", "remarque"];
const SANS = "DM Sans, sans-serif";

function BlocRepliable({ block, forceOpen }) {
  const defaut = block.replie !== undefined ? !!block.replie : REPLIE_PAR_DEFAUT.includes(block.type);
  const [replie, setReplie] = useState(defaut);
  useEffect(() => { if (forceOpen) setReplie(false); }, [forceOpen]);
  const etiquette = { exemple: "Exemple", remarque: "Remarque" }[block.type] || "";
  return (
    <div id={`b-${block.id}`} style={{ scrollMarginTop: 130 }}>
      {defaut && replie ? (
        <button onClick={() => setReplie(false)}
          style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, margin: "8px 0", padding: "13px 16px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, cursor: "pointer", fontFamily: SANS, textAlign: "left" }}>
          <span style={{ minWidth: 0 }}>
            {etiquette && <span style={{ fontSize: 10, fontWeight: 800, color: "#64748b", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: 2 }}>{etiquette}</span>}
            <span style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>{block.titre || etiquette}</span>
          </span>
          <span style={{ fontSize: 18, color: "#94a3b8", flexShrink: 0 }}>▾</span>
        </button>
      ) : (
        <div>
          <Bloc block={block} />
          {defaut && (
            <div style={{ textAlign: "right", marginTop: -6, marginBottom: 6 }}>
              <button onClick={() => setReplie(true)} style={{ background: "none", border: "none", color: "#94a3b8", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: SANS }}>Replier ▴</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CoursChapitres({ cours, blocks, quizQuestions, onBack }) {
  const chapitres = (() => {
    const out = []; let cur = null;
    for (const b of blocks) {
      if (b.type === "chapitre") { cur = { id: String(b.id), titre: b.titre, desc: b.content || "", blocks: [] }; out.push(cur); }
      else { if (!cur) { cur = { id: "debut", titre: "Début", desc: "", blocks: [] }; out.push(cur); } cur.blocks.push(b); }
    }
    return out;
  })();
  const cle = `cv_fait_${cours.id}`;
  const [faits, setFaits] = useState(() => { try { return JSON.parse(localStorage.getItem(cle) || "[]"); } catch { return []; } });
  const [vue, setVue] = useState(null); // null = liste, nombre = chapitre, "quiz"
  const [cible, setCible] = useState(null);
  const marquer = (id) => {
    const n = Array.from(new Set([...faits, id])); setFaits(n);
    try { localStorage.setItem(cle, JSON.stringify(n)); } catch {}
  };
  const aller = (v) => { setVue(v); setCible(null); window.scrollTo({ top: 0 }); };
  const sauter = (b) => {
    setCible(String(b.id));
    setTimeout(() => document.getElementById(`b-${b.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  const nbFaits = chapitres.filter(c => faits.includes(c.id)).length;

  const barre = (gauche, onGauche, droite) => (
    <div className="cv-nav" style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(255,255,255,0.97)", backdropFilter: "blur(10px)", borderBottom: "1px solid #f1f5f9", padding: "10px 16px", display: "flex", alignItems: "center", gap: 12 }}>
      <button onClick={onGauche} style={{ fontSize: 13, color: "#64748b", background: "#f1f5f9", border: "none", borderRadius: 8, padding: "7px 14px", cursor: "pointer", fontWeight: 600, fontFamily: SANS, flexShrink: 0 }}>{gauche}</button>
      <div style={{ marginLeft: "auto", fontSize: 12, color: "#94a3b8", fontFamily: SANS, fontWeight: 600 }}>{droite}</div>
    </div>
  );
  const page = { minHeight: "100vh", background: "#fff", fontFamily: "'Source Serif 4', Georgia, serif" };
  const main = { maxWidth: 720, margin: "0 auto", padding: "24px 16px 100px" };
  const titreStyle = { fontSize: 26, fontWeight: 700, color: "#0f172a", lineHeight: 1.25, margin: "0 0 14px" };

  if (vue === "quiz") {
    return (
      <div style={page}>
        {barre("← Chapitres", () => aller(null), "Quiz")}
        <main style={main}>
          <h1 style={titreStyle}>Quiz : teste tes connaissances</h1>
          <QuizBlock questions={quizQuestions} />
        </main>
      </div>
    );
  }

  if (typeof vue === "number") {
    const c = chapitres[vue];
    const suivant = chapitres[vue + 1];
    const ancres = c.blocks.filter(b => b.ancre);
    return (
      <div style={page}>
        <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}`}</style>
        {barre("← Chapitres", () => aller(null), `Chapitre ${vue + 1} sur ${chapitres.length}`)}
        {ancres.length > 0 && (
          <div style={{ position: "sticky", top: "calc(var(--navh, 0px) + 52px)", zIndex: 90, background: "rgba(255,255,255,0.97)", borderBottom: "1px solid #f1f5f9", padding: "8px 16px", display: "flex", gap: 6, overflowX: "auto", whiteSpace: "nowrap" }}>
            {ancres.map(b => (
              <button key={b.id} onClick={() => sauter(b)} style={{ flexShrink: 0, fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 16, border: "1px solid #dbeafe", background: "#eff6ff", color: "#1d4ed8", cursor: "pointer", fontFamily: SANS }}>{b.ancre}</button>
            ))}
          </div>
        )}
        <main style={main}>
          <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6, fontFamily: SANS }}>{cours.titre}</div>
          <h1 style={titreStyle}>{c.titre}</h1>
          {c.blocks.map((b, i) => <BlocRepliable key={b.id || i} block={b} forceOpen={cible === String(b.id)} />)}
          <div style={{ marginTop: 36, display: "flex", flexDirection: "column", gap: 10 }}>
            <button onClick={() => { marquer(c.id); aller(suivant ? vue + 1 : (quizQuestions.length > 0 ? "quiz" : null)); }}
              style={{ background: "#1d4ed8", color: "#fff", border: "none", borderRadius: 12, padding: "14px 18px", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: SANS }}>
              {suivant ? `Terminé, chapitre suivant : ${suivant.titre}` : quizQuestions.length > 0 ? "Terminé, passer au quiz" : "Terminé"}
            </button>
            <button onClick={() => aller(null)} style={{ background: "#f1f5f9", color: "#475569", border: "none", borderRadius: 12, padding: "12px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: SANS }}>Retour aux chapitres</button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div style={page}>
      {barre("← Retour", onBack, cours.niveau)}
      <main style={main}>
        {cours.chapitre && cours.chapitre !== cours.titre && (
          <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6, fontFamily: SANS }}>{cours.chapitre}</div>
        )}
        <h1 style={titreStyle}>{cours.titre}</h1>
        <div style={{ height: 8, borderRadius: 4, background: "#e2e8f0", overflow: "hidden" }}>
          <div style={{ width: `${(nbFaits / chapitres.length) * 100}%`, height: 8, background: "#16a34a", transition: "width .3s" }} />
        </div>
        <div style={{ fontSize: 13, color: "#64748b", margin: "6px 0 18px", fontFamily: SANS }}>{nbFaits} chapitre{nbFaits > 1 ? "s" : ""} sur {chapitres.length} terminé{nbFaits > 1 ? "s" : ""}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {chapitres.map((c, i) => {
            const fait = faits.includes(c.id);
            const nb = c.blocks.length;
            return (
              <button key={c.id} onClick={() => aller(i)}
                style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", background: "#fff", border: `1.5px solid ${fait ? "#bbf7d0" : "#e2e8f0"}`, borderRadius: 14, padding: "14px 16px", cursor: "pointer", fontFamily: SANS }}>
                <span style={{ width: 34, height: 34, borderRadius: "50%", background: fait ? "#dcfce7" : "#eff6ff", color: fait ? "#15803d" : "#1d4ed8", fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{fait ? "✓" : i + 1}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#0f172a", lineHeight: 1.3 }}>{c.titre}</span>
                  <span style={{ display: "block", fontSize: 12, color: "#64748b", marginTop: 2 }}>{c.desc ? `${c.desc} · ` : ""}{nb} bloc{nb > 1 ? "s" : ""}</span>
                </span>
                <span style={{ color: "#94a3b8", fontSize: 20 }}>›</span>
              </button>
            );
          })}
          {quizQuestions.length > 0 && (
            <button onClick={() => aller("quiz")}
              style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", background: "#f5f3ff", border: "1.5px solid #ddd6fe", borderRadius: 14, padding: "14px 16px", cursor: "pointer", fontFamily: SANS }}>
              <span style={{ fontSize: 24 }}>🧠</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#4338ca" }}>Quiz du cours</span>
                <span style={{ display: "block", fontSize: 12, color: "#6b7280", marginTop: 2 }}>{quizQuestions.length} questions</span>
              </span>
              <span style={{ color: "#a78bfa", fontSize: 20 }}>›</span>
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

// ── Composant principal CoursView ──────────────────────────────────────────────
export default function CoursView({ cours, onBack }) {
  const blocks = (() => { try { return JSON.parse(cours.contenu || "[]"); } catch { return []; } })();
  const [activeSection, setActiveSection] = useState(0);
  const sectionRefs = useRef([]);

  // Grouper les blocs en sections avec titres
  const sections = groupBlocksIntoSections(blocks);

  // Construire le sommaire à partir des blocs définition/theoreme
  const sommaire = sections.map((s, i) => ({
    num: ROMAN[i] || (i + 1).toString(),
    title: s.title || (s.blocks.find(b => b.titre)?.titre) || `Section ${i + 1}`,
    idx: i,
  }));

  // Quiz : questions rédigées pour le cours (colonne quiz, jsonb ou texte JSON).
  // Pas de quiz automatique : sans questions rédigées, on n'affiche rien.
  const quizQuestions = (() => {
    try {
      const meta = typeof cours.quiz === "string" ? JSON.parse(cours.quiz) : cours.quiz;
      if (Array.isArray(meta)) return meta.filter(q => q && q.question && Array.isArray(q.options) && q.bonne_reponse);
    } catch {}
    return [];
  })();

  // Scroll spy
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          const idx = sectionRefs.current.indexOf(e.target);
          if (idx >= 0) setActiveSection(idx);
        }
      });
    }, { threshold: 0.3, rootMargin: "-100px 0px -60% 0px" });
    sectionRefs.current.forEach(r => r && observer.observe(r));
    return () => observer.disconnect();
  }, [sections.length]);

  const scrollTo = (idx) => {
    sectionRefs.current[idx]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Stats pour le header
  const nbDefs = blocks.filter(b => b.type === "definition").length;
  const nbTheos = blocks.filter(b => b.type === "theoreme").length;
  const nbExs = blocks.filter(b => b.type === "exemple").length;

  if (blocks.some(b => b.type === "chapitre")) {
    return <CoursChapitres cours={cours} blocks={blocks} quizQuestions={quizQuestions} onBack={onBack} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#fff", fontFamily: "'Source Serif 4', Georgia, serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,400;0,600;0,700;1,400&family=DM+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        @keyframes fadeIn { from { opacity:0; transform:translateY(8px)} to {opacity:1;transform:translateY(0)} }
        .section-block { animation: fadeIn 0.4s ease both; }
        @media (max-width: 860px) {
          .cv-aside { display: none !important; }
          .cv-main { padding: 26px 18px 90px !important; }
          .cv-nav { padding: 10px 16px !important; }
          .cv-breadcrumb { display: none !important; }
          .cv-main h1 { font-size: 26px !important; }
        }
      `}</style>

      {/* Nav */}
      <div className="cv-nav" style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(255,255,255,0.97)", backdropFilter: "blur(10px)", borderBottom: "1px solid #f1f5f9", padding: "12px 32px", display: "flex", alignItems: "center", gap: 16 }}>
        <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#64748b", background: "#f1f5f9", border: "none", borderRadius: 8, padding: "7px 14px", cursor: "pointer", fontWeight: 600, fontFamily: "DM Sans, sans-serif", flexShrink: 0 }}>
          ← Retour
        </button>
        <div style={{ height: 20, width: 1, background: "#e2e8f0" }} />
        {/* Fil d'Ariane */}
        <div className="cv-breadcrumb" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#94a3b8", fontFamily: "DM Sans, sans-serif", minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
          <span>Mathématiques</span>
          <span>›</span>
          <span>{cours.niveau}</span>
          <span>›</span>
          <span style={{ color: "#374151", fontWeight: 600 }}>{cours.titre}</span>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 11, background: "#eff6ff", color: "#2563eb", padding: "3px 10px", borderRadius: 20, fontWeight: 700, fontFamily: "DM Sans, sans-serif" }}>{cours.matiere}</span>
          <span style={{ fontSize: 11, background: "#f1f5f9", color: "#64748b", padding: "3px 10px", borderRadius: 20, fontWeight: 600, fontFamily: "DM Sans, sans-serif" }}>{cours.niveau}</span>
        </div>
      </div>

      <div className="cv-wrap" style={{ display: "flex", maxWidth: 1200, margin: "0 auto" }}>

        {/* ── Contenu principal ─────────────────────────────────────────── */}
        <main className="cv-main" style={{ flex: 1, padding: "48px 56px 100px 56px", minWidth: 0 }}>
          {/* Header cours */}
          <div style={{ marginBottom: 40 }}>
            {cours.chapitre && cours.chapitre !== cours.titre && (
              <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 10, fontFamily: "DM Sans, sans-serif" }}>
                {cours.chapitre}
              </div>
            )}
            <h1 style={{ fontSize: 36, fontWeight: 700, color: "#0f172a", lineHeight: 1.2, margin: "0 0 16px" }}>
              {cours.titre}
            </h1>

            {/* Chips stats */}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "DM Sans, sans-serif" }}>
              {nbDefs > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: "#2563eb", background: "#eff6ff", borderRadius: 6, padding: "4px 12px", border: "1px solid #bfdbfe" }}>{nbDefs} Définition{nbDefs > 1 ? "s" : ""}</span>}
              {nbTheos > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: "#b45309", background: "#fef3c7", borderRadius: 6, padding: "4px 12px", border: "1px solid #fde68a" }}>{nbTheos} Théorème{nbTheos > 1 ? "s" : ""}</span>}
              {nbExs > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: "#374151", background: "#f3f4f6", borderRadius: 6, padding: "4px 12px", border: "1px solid #e5e7eb" }}>{nbExs} Exemple{nbExs > 1 ? "s" : ""}</span>}
              {quizQuestions.length > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: "#5b21b6", background: "#f5f3ff", borderRadius: 6, padding: "4px 12px", border: "1px solid #ddd6fe" }}>🧠 Quiz disponible</span>}
            </div>
          </div>

          <div style={{ height: 1, background: "#f1f5f9", marginBottom: 40 }} />

          {/* Sections */}
          {sections.map((section, si) => (
            <section key={si}
              ref={el => sectionRefs.current[si] = el}
              className="section-block"
              style={{ marginBottom: 52, scrollMarginTop: 80, animationDelay: `${si * 0.06}s` }}>

              {/* Titre de section style Kartable */}
              {sommaire.length > 1 && (
                <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 24 }}>
                  <div style={{ width: 36, height: 36, background: "#1d4ed8", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, color: "#fff", flexShrink: 0, fontFamily: "DM Sans, sans-serif" }}>
                    {sommaire[si]?.num}
                  </div>
                  {sommaire[si]?.title && (
                    <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1d4ed8", margin: 0, lineHeight: 1.3 }}>
                      {sommaire[si].title.replace("…", "").trim()}
                    </h2>
                  )}
                </div>
              )}

              {/* Blocs de la section */}
              {section.blocks.map((block, bi) => (
                <Bloc key={block.id || `${si}-${bi}`} block={block} />
              ))}

              {si < sections.length - 1 && <div style={{ height: 1, background: "#f1f5f9", marginTop: 40 }} />}
            </section>
          ))}

          {/* Quiz */}
          {quizQuestions.length > 0 && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>🧠</div>
                <div>
                  <h2 style={{ fontSize: 22, fontWeight: 700, color: "#4338ca", margin: 0 }}>Quiz — Teste tes connaissances</h2>
                  <p style={{ fontSize: 13, color: "#6b7280", margin: "4px 0 0", fontFamily: "DM Sans, sans-serif" }}>Réponds aux questions. Pour chaque erreur, une explication t'est donnée.</p>
                </div>
              </div>
              <QuizBlock questions={quizQuestions} />
            </div>
          )}

          {/* Footer */}
          <div style={{ marginTop: 56, padding: "28px 32px", background: "linear-gradient(135deg, #f0f9ff, #e0f2fe)", borderRadius: 14, textAlign: "center", border: "1px solid #bae6fd" }}>
            <div style={{ fontSize: 26, marginBottom: 8 }}>🎉</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#0369a1", marginBottom: 4 }}>Cours terminé !</div>
            <div style={{ fontSize: 13, color: "#0284c7", marginBottom: 18, fontFamily: "DM Sans, sans-serif" }}>{blocks.length} sections · {nbDefs + nbTheos} notions clés</div>
            <button onClick={onBack} style={{ background: "#0369a1", color: "#fff", border: "none", borderRadius: 10, padding: "10px 24px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "DM Sans, sans-serif" }}>← Retour aux cours</button>
          </div>
        </main>

        {/* ── Sommaire latéral (style Kartable) ──────────────────────────── */}
        {sommaire.length > 1 && (
          <aside className="cv-aside" style={{ width: 260, flexShrink: 0, padding: "48px 0 48px 0" }}>
            <div style={{ position: "sticky", top: 70, padding: "0 24px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 16, fontFamily: "DM Sans, sans-serif" }}>
                Sommaire
              </div>
              <nav>
                {sommaire.map((item, i) => (
                  <div key={i} onClick={() => scrollTo(i)}
                    style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 12px", borderRadius: 8, cursor: "pointer", marginBottom: 4, background: activeSection === i ? "#eff6ff" : "transparent", transition: "all 0.15s" }}
                    onMouseEnter={e => { if (activeSection !== i) e.currentTarget.style.background = "#f8fafc"; }}
                    onMouseLeave={e => { if (activeSection !== i) e.currentTarget.style.background = "transparent"; }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: activeSection === i ? "#2563eb" : "#94a3b8", width: 20, flexShrink: 0, fontFamily: "DM Sans, sans-serif", marginTop: 1 }}>{item.num}</span>
                    <span style={{ fontSize: 13, color: activeSection === i ? "#1d4ed8" : "#64748b", fontWeight: activeSection === i ? 600 : 400, lineHeight: 1.4, fontFamily: "DM Sans, sans-serif" }}>
                      {item.title.replace("…", "").slice(0, 55)}
                    </span>
                  </div>
                ))}
                {quizQuestions.length > 0 && (
                  <div onClick={() => window.scrollTo({ top: 99999, behavior: "smooth" })}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, cursor: "pointer", marginTop: 8, background: "#f5f3ff", border: "1px solid #ddd6fe", transition: "all 0.15s" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#ede9fe"}
                    onMouseLeave={e => e.currentTarget.style.background = "#f5f3ff"}>
                    <span>🧠</span>
                    <span style={{ fontSize: 13, color: "#5b21b6", fontWeight: 700, fontFamily: "DM Sans, sans-serif" }}>Quiz du cours</span>
                  </div>
                )}
              </nav>

              {/* Box "points clés" */}
              {(nbDefs > 0 || nbTheos > 0) && (
                <div style={{ marginTop: 28, padding: "16px", background: "#f8f9ff", borderRadius: 12, border: "1px solid #e0e7ff" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12, fontFamily: "DM Sans, sans-serif" }}>Points clés</div>
                  {nbDefs > 0 && <div style={{ fontSize: 12, color: "#374151", marginBottom: 6, display: "flex", gap: 8, fontFamily: "DM Sans, sans-serif" }}><span style={{ background: "#3b82f6", color: "#fff", fontSize: 9, padding: "2px 6px", borderRadius: 3, fontWeight: 800, flexShrink: 0, marginTop: 1 }}>DÉFS</span>{nbDefs} définition{nbDefs > 1 ? "s" : ""}</div>}
                  {nbTheos > 0 && <div style={{ fontSize: 12, color: "#374151", marginBottom: 6, display: "flex", gap: 8, fontFamily: "DM Sans, sans-serif" }}><span style={{ background: "#f59e0b", color: "#fff", fontSize: 9, padding: "2px 6px", borderRadius: 3, fontWeight: 800, flexShrink: 0, marginTop: 1 }}>THÉ</span>{nbTheos} théorème{nbTheos > 1 ? "s" : ""}</div>}
                  {nbExs > 0 && <div style={{ fontSize: 12, color: "#374151", display: "flex", gap: 8, fontFamily: "DM Sans, sans-serif" }}><span style={{ background: "#6b7280", color: "#fff", fontSize: 9, padding: "2px 6px", borderRadius: 3, fontWeight: 800, flexShrink: 0, marginTop: 1 }}>EX</span>{nbExs} exemple{nbExs > 1 ? "s" : ""}</div>}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}