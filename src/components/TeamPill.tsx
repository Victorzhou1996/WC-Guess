import { TEAM_BY_ID } from "@/data/teams";

export function TeamPill({ teamId, muted = false }: { teamId?: string; muted?: boolean }) {
  if (!teamId) return <span className="team-pill muted">待定</span>;
  const team = TEAM_BY_ID[teamId];

  return (
    <span className={muted ? "team-pill muted" : "team-pill"} title={team?.name ?? teamId}>
      {teamId}
    </span>
  );
}
