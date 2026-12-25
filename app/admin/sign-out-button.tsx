"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    setMessage("");

    try {
      const { error } = await createClient().auth.signOut();
      if (error) {
        setMessage("La déconnexion a échoué. Réessayez.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La déconnexion a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button className="sky-logout-button" type="button" onClick={() => void signOut()} disabled={busy}>
        {busy && <span className="sky-spinner" aria-hidden="true" />}
        {busy ? "Déconnexion…" : "Déconnexion"}
      </button>
      {message && <p className="sky-admin-message" role="alert">{message}</p>}
    </div>
  );
}
