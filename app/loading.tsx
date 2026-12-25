import Image from "next/image";

export default function Loading() {
  return (
    <main className="sky-loading" role="status" aria-live="polite">
      <Image className="sky-loading-logo" src="/Main.png" alt="" width={180} height={180} priority />
      <span className="sky-spinner" aria-hidden="true" />
      <span>Un instant, nous préparons votre expérience…</span>
    </main>
  );
}
