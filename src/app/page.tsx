import Link from "next/link";
import { ArrowRight, Database, ListChecks, Trophy } from "lucide-react";

export default function HomePage() {
  return (
    <div className="page-shell">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">Local MVP · 4 players · Base score 900</p>
          <h1>2026 World Cup predictor and automatic scoring</h1>
          <p className="hero-copy">
            Run the whole game locally: enter four locked predictions, record official results, and inspect every point in the leaderboard breakdown.
          </p>
          <div className="hero-actions">
            <Link className="primary-button" href="/prediction">
              Start predictions
              <ArrowRight size={18} />
            </Link>
            <Link className="secondary-button" href="/leaderboard">
              View leaderboard
            </Link>
          </div>
        </div>
      </section>

      <section className="feature-grid">
        <article>
          <ListChecks size={24} />
          <h2>Locked snapshots</h2>
          <p>Predictions save original input, generated bracket, data versions, and a stable hash.</p>
        </article>
        <article>
          <Database size={24} />
          <h2>Local storage</h2>
          <p>Everything stays in this browser with JSON export/import for backup or transfer.</p>
        </article>
        <article>
          <Trophy size={24} />
          <h2>Explainable scoring</h2>
          <p>Group 400 and knockout 500 are built from auditable ScoreEvent rows.</p>
        </article>
      </section>
    </div>
  );
}
