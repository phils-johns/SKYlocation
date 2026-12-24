import Image from "next/image";

export function LoadingScreen({ launch = false }: { launch?: boolean }) {
  return (
    <div className={`sky-loading-screen${launch ? " sky-launch-screen" : ""}`} role="status" aria-live="polite">
      <Image className="sky-loading-logo" src="/SKYlocation.png" alt="" width={72} height={72} priority />
      <span className="sky-loading-spinner" aria-hidden="true" />
      <p>{launch ? "Bienvenue chez SKY-location" : "Chargement en cours"}</p>
    </div>
  );
}
