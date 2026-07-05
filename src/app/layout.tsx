import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KleioVault Demo",
  description: "Assistant IA RAG simplifié pour démonstration",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
