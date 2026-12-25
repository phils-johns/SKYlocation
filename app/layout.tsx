import type { Metadata, Viewport } from "next";
import { InstallGate } from "./install-gate";
import "./styles.css";

export const metadata: Metadata = {
  title: "SKY-location | Votre prochain chez-vous",
  description: "Découvrez des logements sélectionnés avec soin à Lomé et ses environs.",
  applicationName: "SKY-location",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "SKY-location",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/Main.png", sizes: "1600x1600", type: "image/png" },
    ],
    apple: [{ url: "/Main.png", sizes: "1600x1600", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f2ea",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body><InstallGate>{children}</InstallGate></body>
    </html>
  );
}
