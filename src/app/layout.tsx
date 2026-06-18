import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ClipboardList, FileText, Settings } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "2026 世界杯预测",
  description: "本地四人世界杯预测和自动计分工具",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="app-header">
          <Link className="brand" href="/">
            <span className="brand-mark">26</span>
            <span>世界杯预测</span>
          </Link>
          <nav className="top-nav" aria-label="主导航">
            <Link href="/prediction">
              <ClipboardList size={18} />
              提交预测
            </Link>
            <Link href="/admin">
              <Settings size={18} />
              录入赛果
            </Link>
            <Link href="/leaderboard">
              <BarChart3 size={18} />
              排行榜
            </Link>
            <Link href="/rules">
              <FileText size={18} />
              计分说明
            </Link>
          </nav>
        </header>
        <main className="app-main">{children}</main>
      </body>
    </html>
  );
}
