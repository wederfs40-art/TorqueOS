import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { TorqueOSProvider } from "@/components/providers/TorqueOSProvider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TorqueOS — Gestão de Oficina, Enciclopédia Técnica & Scanner OBD2",
  description:
    "Sistema Offline-First para oficinas mecânicas brasileiras com Ordem de Serviço, Checklist Visual, Enciclopédia Técnica, Diagnóstico Assistido e Scanner OBD2/UDS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}
      >
        <TorqueOSProvider>{children}</TorqueOSProvider>
      </body>
    </html>
  );
}
