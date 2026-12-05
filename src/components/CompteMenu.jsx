import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

const BLEU = "#1a56db";
const inputStyle = { width: "100%", padding: "10px 12px", borderRadius: 10, border: "1.5px solid #dce8f7", fontSize: 14, outline: "none", fontFamily: "inherit", boxSizing: "border-box" };
const labelStyle = { fontSize: 11, color: "#6b7eb8", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: 5, fontWeight: 600 };

export function initiales(nom, email) {
  const src = (nom || email || "?").trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "?") + (parts.length > 1 ? parts[1][0] : "")).toUpperCase();
}

export function validerMotDePasse(pw) {
  if (pw.length < 8) return "8 caractères minimum.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Mets au moins une lettre et un chiffre.";
  return "";
}

function ProfilModal({ user, eleveData, admin, onClose }) {
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState(null); // {ok, texte}
  const [busy, setBusy] = useState(false);

  const changer = async () => {
    setMsg(null);
    if (!actuel) return setMsg({ ok: false, texte: "Entre ton mot de passe actuel." });
    const err = validerMotDePasse(nouveau);
    if (err) return setMsg({ ok: false, texte: err });
    if (nouveau !== confirm) return setMsg({ ok: false, texte: "Les deux mots de passe ne sont pas identiques." });
    setBusy(true);
    const { error: e1 } = await supabase.auth.signInWithPassword({ email: user.email, password: actuel });
    if (e1) { setBusy(false); return setMsg({ ok: false, texte: "Mot de passe actuel incorrect." }); }
    const { error: e2 } = await supabase.auth.updateUser({ password: nouveau });
    setBusy(false);
    if (e2) return setMsg({ ok: false, texte: "Impossible de changer le mot de passe : " + e2.message });
    setActuel(""); setNouveau(""); setConfirm("");
    setMsg({ ok: true, texte: "Mot de passe changé." });
  };

  const envoyerLien = async () => {
    setBusy(true); setMsg(null);
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: window.location.origin });
    setBusy(false);
    setMsg(error ? { ok: false, texte: "Envoi impossible : " + error.message } : { ok: true, texte: "Un e-mail avec un lien de réinitialisation vient d'être envoyé à " + user.email + "." });
  };

  const ligne = (k, v) => v ? (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #eef2fb", fontSize: 14 }}>
      <span style={{ color: "#6b7eb8" }}>{k}</span><span style={{ color: "#1a2040", fontWeight: 600, textAlign: "right" }}>{v}</span>
    </div>
  ) : null;

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, width: "100%", maxWidth: 440, maxHeight: "92vh", overflowY: "auto", padding: 28, boxSizing: "border-box", fontFamily: "'DM Sans', Arial, sans-serif", boxShadow: "0 12px 48px rgba(0,0,0,.2)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: BLEU, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 18 }}>{initiales(eleveData?.nom, user.email)}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 17, color: "#1a2040" }}>{admin ? "Administrateur" : (eleveData?.nom || "Mon compte")}</div>
            <div style={{ fontSize: 13, color: "#6b7eb8", overflow: "hidden", textOverflow: "ellipsis" }}>{user.email}</div>
          </div>
          <button onClick={onClose} aria-label="Fermer" style={{ border: "none", background: "transparent", fontSize: 22, cursor: "pointer", color: "#94a3b8" }}>×</button>
        </div>

        <div style={{ marginBottom: 22 }}>
          {ligne("Nom", admin ? null : eleveData?.nom)}
          {ligne("E-mail", user.email)}
          {ligne("Niveau", eleveData?.niveau)}
          {ligne("Matières", (eleveData?.matieres || []).join(", "))}
          {ligne("Compte créé le", user.created_at ? new Date(user.created_at).toLocaleDateString("fr-FR") : null)}
        </div>

        <div style={{ fontWeight: 700, fontSize: 14, color: "#1a2040", marginBottom: 12 }}>Changer mon mot de passe</div>
        <div style={{ marginBottom: 10 }}><label style={labelStyle}>Mot de passe actuel</label><input type="password" autoComplete="current-password" value={actuel} onChange={e => setActuel(e.target.value)} style={inputStyle} /></div>
        <div style={{ marginBottom: 10 }}><label style={labelStyle}>Nouveau mot de passe</label><input type="password" autoComplete="new-password" value={nouveau} onChange={e => setNouveau(e.target.value)} style={inputStyle} placeholder="8 caractères, une lettre et un chiffre" /></div>
        <div style={{ marginBottom: 14 }}><label style={labelStyle}>Confirmer</label><input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} onKeyDown={e => e.key === "Enter" && changer()} style={inputStyle} /></div>

        {msg && <div style={{ fontSize: 13, marginBottom: 12, color: msg.ok ? "#16a34a" : "#d93025", background: msg.ok ? "#f0fdf4" : "#fff5f5", borderRadius: 8, padding: "8px 12px" }}>{msg.texte}</div>}

        <button onClick={changer} disabled={busy} style={{ width: "100%", padding: 12, borderRadius: 10, border: "none", background: busy ? "#93aee0" : BLEU, color: "#fff", fontWeight: 600, fontSize: 14, cursor: busy ? "not-allowed" : "pointer", fontFamily: "inherit" }}>Changer le mot de passe</button>
        <button onClick={envoyerLien} disabled={busy} style={{ width: "100%", padding: 11, marginTop: 8, borderRadius: 10, border: "1px solid #c5d8f7", background: "#eef3ff", color: BLEU, fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>J'ai oublié l'actuel : m'envoyer un lien par e-mail</button>
      </div>
    </div>
  );
}

export default function CompteMenu({ user, eleveData, onLogout, admin = false, placement = "down", withLabel = false }) {
  const [open, setOpen] = useState(false);
  const [profil, setProfil] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    document.addEventListener("touchstart", h);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("touchstart", h); };
  }, [open]);

  const item = (label, fn, color = "#1a2040") => (
    <div onClick={() => { setOpen(false); fn(); }} style={{ padding: "10px 14px", fontSize: 14, color, cursor: "pointer", fontWeight: 500, borderRadius: 8 }}
      onMouseEnter={e => e.currentTarget.style.background = "#f1f5fb"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>{label}</div>
  );

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <div onClick={() => setOpen(o => !o)} title="Mon compte" style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
        <div style={{ width: 38, height: 38, borderRadius: "50%", background: BLEU, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, fontFamily: "'DM Sans', Arial, sans-serif", boxShadow: open ? "0 0 0 3px #c5d8f7" : "none" }}>{initiales(eleveData?.nom, user.email)}</div>
        {withLabel && <span style={{ fontSize: 13, fontWeight: 600, color: "#1a2040" }}>Mon compte</span>}
      </div>
      {open && (
        <div style={{ position: "absolute", [placement === "up" ? "bottom" : "top"]: 46, [placement === "up" ? "left" : "right"]: 0, minWidth: 230, background: "#fff", border: "1px solid #e0e8f7", borderRadius: 12, padding: 6, boxShadow: "0 8px 32px rgba(30,80,200,.15)", zIndex: 900, fontFamily: "'DM Sans', Arial, sans-serif" }}>
          <div style={{ padding: "10px 14px 8px", borderBottom: "1px solid #eef2fb", marginBottom: 4 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#1a2040" }}>{admin ? "Administrateur" : (eleveData?.nom || "Mon compte")}</div>
            <div style={{ fontSize: 12, color: "#6b7eb8", wordBreak: "break-all" }}>{user.email}</div>
          </div>
          {item("Mon profil", () => setProfil(true))}
          {item("Changer mon mot de passe", () => setProfil(true))}
          {item("Se déconnecter", onLogout, "#d93025")}
        </div>
      )}
      {profil && <ProfilModal user={user} eleveData={eleveData} admin={admin} onClose={() => setProfil(false)} />}
    </div>
  );
}
