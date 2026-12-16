import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TorqueOSProvider } from "@/components/providers/TorqueOSProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TorqueOS — Gestão Automotiva, Enciclopédia Técnica & Scanner OBD2",
  description:
    "Ecossistema Offline-First para oficinas mecânicas com Kanban, Checklist Visual, Enciclopédia, IA Gemini e Diagnóstico OBD2/UDS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <TorqueOSProvider>{children}</TorqueOSProvider>
      </body>
    </html>
  );
}
