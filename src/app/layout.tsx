import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Soullocke Tracker",
  description: "The ultimate soullocke companion — run tracker + battle tools",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-gray-950 text-gray-100">
        <nav className="border-b border-gray-800 px-6 py-3 flex items-center justify-between">
          <a href="/" className="text-xl font-bold text-white hover:text-indigo-400 transition-colors">
            Soullocke Tracker
          </a>
          <div className="flex gap-4 text-sm">
            <a href="/tools/matchup" className="text-gray-400 hover:text-white transition-colors">Damage Calc</a>
            <a href="/tools/catch" className="text-gray-400 hover:text-white transition-colors">Catch Rate</a>
            <a href="/tools/types" className="text-gray-400 hover:text-white transition-colors">Types</a>
            <a href="/tools/learnset" className="text-gray-400 hover:text-white transition-colors">Learnset</a>
          </div>
        </nav>
        <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
