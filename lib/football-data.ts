// football-data.org → sports_matches rows (same shape as scripts/sports_sync.py).
export const COMPETITIONS = ["PL", "CL", "PD", "SA", "BL1", "FL1"];

type FdTeam = { name?: string | null; shortName?: string | null; crest?: string | null };
type FdMatch = {
  id: number;
  utcDate: string;
  status?: string;
  matchday?: number | null;
  stage?: string | null;
  competition?: { name?: string; code?: string; emblem?: string | null };
  homeTeam?: FdTeam;
  awayTeam?: FdTeam;
  score?: { fullTime?: { home?: number | null; away?: number | null } };
};

export function toRow(m: FdMatch, nowIso: string) {
  const home = m.homeTeam || {}, away = m.awayTeam || {};
  if (!home.name || !away.name) return null;
  const full = m.score?.fullTime || {};
  return {
    id: `fd-${m.id}`,
    competition: m.competition?.name || "",
    competition_code: m.competition?.code || "",
    competition_emblem: m.competition?.emblem ?? null,
    home_team: home.shortName || home.name,
    away_team: away.shortName || away.name,
    home_crest: home.crest ?? null,
    away_crest: away.crest ?? null,
    kickoff_at: m.utcDate,
    status: m.status || "SCHEDULED",
    home_score: full.home ?? null,
    away_score: full.away ?? null,
    matchday: m.matchday ?? null,
    stage: m.stage ?? null,
    updated_at: nowIso,
  };
}

/** Matches from yesterday to tomorrow (UTC) for the given competitions,
 *  using the same per-competition endpoint as scripts/sports_sync.py. */
export async function fetchRecentMatches(token: string, codes: string[]): Promise<FdMatch[]> {
  const now = Date.now();
  const d = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const from = d(now - 86400000), to = d(now + 86400000);
  const out: FdMatch[] = [];
  for (const code of codes.filter((c) => COMPETITIONS.includes(c))) {
    const res = await fetch(
      `https://api.football-data.org/v4/competitions/${code}/matches?dateFrom=${from}&dateTo=${to}`,
      { headers: { "X-Auth-Token": token }, cache: "no-store" }
    );
    if (!res.ok) throw new Error(`football-data ${code} ${res.status}`);
    const json = await res.json();
    out.push(...(json.matches || []));
  }
  return out;
}
