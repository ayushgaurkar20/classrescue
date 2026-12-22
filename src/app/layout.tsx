import type { Metadata } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClassRescue — College Timetable Dispatch",
  description:
    "Report faculty leaves or room outages in plain English. Get conflict-free deterministic fixes, inline diffs, and a ready-to-send student notice.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans bg-[#f7f7f5] text-zinc-900 min-h-screen antialiased selection:bg-zinc-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
