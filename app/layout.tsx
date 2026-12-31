import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: "../public/fonts/InterVariable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const patrickHand = localFont({
  src: "../public/fonts/PatrickHand.woff2",
  variable: "--font-patrick",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Teachly — Tutor socrático",
  description:
    "Aprende paso a paso con preguntas guía y pistas progresivas de Teachly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} ${patrickHand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
