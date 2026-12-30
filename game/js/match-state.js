// Match state: eight ends, eight stones a side, hammer, free-guard zone and scoring.
export const SHEET = {
  halfWidth: 2.375, length: 29, hackY: 1.6, nearHogY: 6.4, farHogY: 19.4,
  houseY: 24, houseRadius: 1.83, backLineY: 26.2, stoneRadius: 0.21,
};
export const TEAMS = {
  crimson: { id: 'crimson', name: 'Crimson', handle: '#d7263d', dark: '#7e1626', light: '#ff8fa0' },
  amber: { id: 'amber', name: 'Amber', handle: '#f2a81d', dark: '#8a5a10', light: '#ffcf7a' },
};
export const otherTeam = (team) => (team === 'crimson' ? 'amber' : 'crimson');

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return { id: nextStoneId++, team, x, y, vx: 0, vy: 0, spin: 1, moving: false,
    delivered: false, removed: false, touchedStone: false, trail: [] };
}

export function createMatch() {
  return {
    end: 1, maxEnds: 8, stonesPerTeam: 8, thrown: 0, hammer: 'crimson',
    scores: { crimson: 0, amber: 0 }, endScores: [], stones: [],
    phase: 'aim', // aim | charging | sliding | ai-thinking | end-break | match-over
    turnTeam: 'crimson', lastShot: null, paused: false, winner: null,
  };
}

// The team without hammer throws first; hammer always throws the last stone.
export function teamToThrow(match) {
  if (match.thrown >= 16) return null;
  const first = otherTeam(match.hammer);
  return match.thrown % 2 === 0 ? first : match.hammer;
}
export function stonesRemaining(match, team) {
  const thrownBy = match.stones.filter((s) => s.team === team && s.delivered).length +
    (match.phase === 'aim' || match.phase === 'charging' ? 0 : 0);
  const scheduled = team === otherTeam(match.hammer)
    ? Math.ceil(match.thrown / 2) : Math.floor(match.thrown / 2);
  return Math.max(0, match.stonesPerTeam - Math.max(thrownBy, scheduled));
}
export function liveStones(match) { return match.stones.filter((s) => !s.removed); }
export function distanceToButton(stone) {
  return Math.hypot(stone.x, stone.y - SHEET.houseY);
}
export function stonesInHouse(match) {
  return liveStones(match)
    .filter((s) => distanceToButton(s) <= SHEET.houseRadius + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}
// Closest stone scores one for every stone nearer the button than the opponent's best.
export function countShotRocks(match) {
  const house = stonesInHouse(match);
  if (!house.length) return { team: null, count: 0, house };
  const leader = house[0].team;
  let count = 0;
  for (const stone of house) { if (stone.team !== leader) break; count++; }
  return { team: leader, count, house };
}
export function isGuard(stone) {
  return !stone.removed && stone.y > SHEET.farHogY && stone.y < SHEET.houseY - SHEET.houseRadius &&
    Math.abs(stone.x) < SHEET.halfWidth && distanceToButton(stone) > SHEET.houseRadius + SHEET.stoneRadius;
}
export function isInFreeGuardZone(stone) { return isGuard(stone); }

// Score the finished end, move the hammer to the team that did not score (blank: hammer stays).
export function scoreFinishedEnd(match) {
  const { team, count } = countShotRocks(match);
  const result = { end: match.end, crimson: team === 'crimson' ? count : 0,
    amber: team === 'amber' ? count : 0, scoringTeam: team, blank: !team };
  match.endScores.push(result);
  match.scores.crimson += result.crimson;
  match.scores.amber += result.amber;
  if (team) match.hammer = otherTeam(team);
  return result;
}
export function startNextEnd(match) {
  match.end += 1;
  match.thrown = 0;
  match.stones = [];
  match.lastShot = null;
  match.phase = 'aim';
  match.turnTeam = teamToThrow(match);
}
export function snapshotStones(match) {
  return match.stones.map((s) => ({ ...s, trail: [...s.trail] }));
}
export function restoreStones(match, snapshot) {
  match.stones = snapshot.map((s) => ({ ...s, trail: [...s.trail], vx: 0, vy: 0, moving: false }));
}
