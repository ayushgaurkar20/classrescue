import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClassRescue — Timetable Disruption Solver",
  description:
    "Type a timetable disruption in plain language. Get affected classes, deterministic conflict-free fixes with reasons, highlighted changes, and a ready-to-send student notice.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans bg-neutral-50 text-neutral-950 min-h-screen antialiased selection:bg-neutral-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
