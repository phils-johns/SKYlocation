"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "../../../lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const values = new FormData(event.currentTarget);
      const digits = String(values.get("phone") ?? "").replace(/\D/g, "");
      const phone = digits.length === 8 ? `228${digits}` : digits;
      const pin = String(values.get("pin") ?? "");

      if (!/^228\d{8}$/.test(phone) || !/^\d{6}$/.test(pin)) {
        setMessage("Entrez un numéro togolais valide et un PIN de 6 chiffres.");
        return;
      }

      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: `${phone}@users.cytrade.app`,
        password: pin,
      });

      if (error || !data.user) {
        setMessage("Connexion impossible. Vérifiez votre numéro et votre code PIN.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !profile || profile.role !== "admin" || !profile.is_active) {
        await supabase.auth.signOut();
        setMessage(profileError
          ? "Le profil administrateur n’a pas pu être vérifié."
          : "Cette application est réservée aux administrateurs actifs.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur de connexion est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sky-admin-page">
      <header className="sky-admin-header">
        <Link className="sky-brand" href="/" aria-label="Accueil SKY-location">
          <span className="sky-brand-mark" aria-hidden="true" />
          <span>SKY<span>-location</span></span>
        </Link>
        <Link className="sky-admin-public-link" href="/">Retour à la vitrine</Link>
      </header>
      <section className="sky-admin-panel sky-login-panel">
        <span className="sky-overline">Espace sécurisé</span>
        <h1>Connexion administration</h1>
        <p>Connectez-vous avec le numéro et le PIN d’un compte administrateur actif.</p>
        <form className="sky-admin-form" onSubmit={(event) => void submit(event)}>
          <label>
            Numéro de téléphone
            <div className="sky-phone-field">
              <span>+228</span>
              <input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={8} pattern="[0-9]{8}" placeholder="90123456" required />
            </div>
          </label>
          <label>
            Code PIN
            <input className="sky-form-input" name="pin" type="password" inputMode="numeric" autoComplete="current-password" minLength={6} maxLength={6} pattern="[0-9]{6}" placeholder="6 chiffres" required />
          </label>
          {message && <p className="sky-admin-message" role="alert">{message}</p>}
          <button className="sky-admin-submit" type="submit" disabled={busy}>
            {busy && <span className="sky-spinner" aria-hidden="true" />}
            {busy ? "Connexion…" : "Se connecter"}
          </button>
        </form>
      </section>
    </main>
  );
}
