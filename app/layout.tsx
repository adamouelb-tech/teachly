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
  title: "Teachly — Socratic Tutor",
  description:
    "Learn step by step with guiding questions and progressive hints from Teachly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${patrickHand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
