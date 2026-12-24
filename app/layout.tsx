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
    icon: [{ url: "/SKYlocation.png", sizes: "640x640", type: "image/png" }],
    apple: [{ url: "/SKYlocation.png", sizes: "640x640", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#6f4e37",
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
