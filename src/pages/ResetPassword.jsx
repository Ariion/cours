import { useState } from "react";
import { supabase } from "../lib/supabase";
import { validerMotDePasse } from "../components/CompteMenu";

export default function ResetPassword({ onDone }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fait, setFait] = useState(false);

  const valider = async () => {
    setErr("");
    const v = validerMotDePasse(pw);
    if (v) return setErr(v);
    if (pw !== pw2) return setErr("Les deux mots de passe ne sont pas identiques.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr("Impossible : " + error.message);
    setFait(true);
  };

  const input = { width: "100%", padding: "12px 14px", borderRadius: 10, border: "1.5px solid #dce8f7", fontSize: 15, outline: "none", fontFamily: "inherit", boxSizing: "border-box", marginBottom: 14 };
  return (
    <div style={{ minHeight: "100vh", background: "#f8faff", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "'DM Sans', Arial, sans-serif" }}>
      <div style={{ background: "#fff", border: "1px solid #e0e8f7", borderRadius: 16, padding: "40px 32px", width: "100%", maxWidth: 380, boxSizing: "border-box", boxShadow: "0 4px 32px rgba(30,80,200,0.07)" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#1a2040", marginBottom: 6 }}>Nouveau mot de passe</div>
        {fait ? (
          <>
            <p style={{ fontSize: 14, color: "#16a34a", margin: "14px 0 20px" }}>C'est fait, ton mot de passe est changé.</p>
            <button onClick={onDone} style={{ width: "100%", padding: 13, background: "#1a56db", color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Continuer</button>
          </>
        ) : (
          <>
            <p style={{ fontSize: 13, color: "#6b7eb8", margin: "0 0 20px" }}>Choisis un mot de passe : 8 caractères minimum, avec au moins une lettre et un chiffre.</p>
            <input type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={pw} onChange={e => setPw(e.target.value)} style={input} />
            <input type="password" autoComplete="new-password" placeholder="Confirmer" value={pw2} onChange={e => setPw2(e.target.value)} onKeyDown={e => e.key === "Enter" && valider()} style={input} />
            {err && <div style={{ color: "#d93025", fontSize: 13, marginBottom: 14 }}>{err}</div>}
            <button onClick={valider} disabled={busy} style={{ width: "100%", padding: 13, background: busy ? "#93aee0" : "#1a56db", color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer", fontFamily: "inherit" }}>Enregistrer</button>
          </>
        )}
      </div>
    </div>
  );
}
