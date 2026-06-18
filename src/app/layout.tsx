import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ClipboardList, Settings } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "2026 World Cup Predictor",
  description: "Local 4-player World Cup predictor and scoring MVP",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header className="app-header">
          <Link className="brand" href="/">
            <span className="brand-mark">26</span>
            <span>World Cup Predictor</span>
          </Link>
          <nav className="top-nav" aria-label="Main navigation">
            <Link href="/prediction">
              <ClipboardList size={18} />
              Prediction
            </Link>
            <Link href="/admin">
              <Settings size={18} />
              Admin
            </Link>
            <Link href="/leaderboard">
              <BarChart3 size={18} />
              Leaderboard
            </Link>
          </nav>
        </header>
        <main className="app-main">{children}</main>
      </body>
    </html>
  );
}
