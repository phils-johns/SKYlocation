"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type InstallChoice = {
  outcome: "accepted" | "dismissed";
  platform: string;
};

type DeferredInstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

type InstallPlatform = "ios" | "android" | "mac" | "other";

function isStandaloneApp() {
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || navigatorWithStandalone.standalone === true;
}

function detectPlatform(): InstallPlatform {
  const userAgent = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (/Android/i.test(userAgent)) return "android";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "mac";
  return "other";
}

export function InstallGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<InstallPlatform>("other");
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [installing, setInstalling] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setInstalled(isStandaloneApp());
    setPlatform(detectPlatform());
    setReady(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((registrationError: unknown) => {
        setError(registrationError instanceof Error
          ? `Le service d’installation nécessite HTTPS ou localhost : ${registrationError.message}`
          : "Le service d’installation n’a pas pu être activé.");
      });
    } else {
      setError("Ce navigateur ne prend pas en charge l’installation de l’application.");
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setMessage("Installation terminée. Fermez cet onglet et ouvrez SKY-location depuis son icône.");
    };
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const handleDisplayModeChange = () => setInstalled(isStandaloneApp());

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    displayMode.addEventListener("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      displayMode.removeEventListener("change", handleDisplayModeChange);
    };
  }, []);

  async function installApp() {
    if (!installPrompt) return;
    setInstalling(true);
    setError("");
    setMessage("");

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      setMessage(choice.outcome === "accepted"
        ? "Installation lancée. Ouvrez SKY-location depuis son icône pour continuer."
        : "Installation annulée. Elle est nécessaire pour explorer les logements.");
    } catch (installError) {
      setError(installError instanceof Error
        ? `L’installation a échoué : ${installError.message}`
        : "L’installation a échoué. Réessayez depuis le menu du navigateur.");
    } finally {
      setInstalling(false);
    }
  }

  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  if (installed || isAdminPath) return children;

  const instructions = {
    ios: "Dans Safari, touchez Partager, puis « Sur l’écran d’accueil » et « Ajouter ». Rouvrez ensuite SKY-location depuis son icône.",
    android: "Dans Chrome, ouvrez le menu ⋮ puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ». Ouvrez ensuite son icône.",
    mac: "Dans Safari, choisissez Fichier → Ajouter au Dock. Dans Chrome ou Edge, utilisez l’icône Installer près de la barre d’adresse.",
    other: "Ouvrez cette page dans Safari sur iPhone/iPad, Chrome ou Edge, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
  }[platform];

  return (
    <main className="sky-install-gate" aria-labelledby="sky-install-title">
      <section className="sky-install-card" role="dialog" aria-modal="true" aria-labelledby="sky-install-title">
        <Image className="sky-install-logo" src="/Main.png" alt="SKY-location — Votre prochain chez-vous" width={220} height={220} priority />
        <span className="sky-overline">SKY-location · votre prochain chez-vous</span>
        <h1 id="sky-install-title">{ready ? "Installez l’application pour continuer." : "Vérification de l’installation…"}</h1>
        {!ready && <span className="sky-spinner" role="status" aria-label="Vérification en cours" />}
        <p>L’installation est nécessaire avant de pouvoir explorer les logements.</p>
        <div className="sky-install-instructions">
          <strong>Comment l’installer</strong>
          <p>{instructions}</p>
        </div>
        {installPrompt && (
          <button className="sky-install-button" type="button" onClick={() => void installApp()} disabled={installing}>
            {installing && <span className="sky-spinner" aria-hidden="true" />}
            {installing ? "Installation en cours…" : "Installer SKY-location"}
          </button>
        )}
        {message && <p className="sky-install-status" role="status">{message}</p>}
        {error && <p className="sky-install-error" role="alert">{error}</p>}
        <p className="sky-install-note">L’accès reste verrouillé dans le navigateur. Après l’installation, ouvrez l’application depuis son icône.</p>
      </section>
    </main>
  );
}
