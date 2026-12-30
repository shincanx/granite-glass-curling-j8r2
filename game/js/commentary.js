// Broadcast commentary and the shot-call card: a skip's-eye read of every situation.
import { SHEET, countShotRocks, isGuard, liveStones, distanceToButton, TEAMS } from './match-state.js';

export function describeHouse(match) {
  const { team, count, house } = countShotRocks(match);
  if (!house.length) return 'House empty';
  return `${TEAMS[team].name} lying ${count} · shot ${distanceToButton(house[0]).toFixed(2)}m from button`;
}

// What the broom should be asking for, given the stones, the end and the hammer.
export function suggestShotCall(match) {
  const { team: leader, count, house } = countShotRocks(match);
  const guards = liveStones(match).filter(isGuard);
  const thrown = match.thrown;
  const mine = match.turnTeam;
  if (thrown === 15) return { title: leader === mine ? 'Draw to seal the end' : 'Draw for the steal — button or bust',
    detail: 'Last stone of the end. Full draw weight, sweep the curl off late and let it die on the pin.' };
  if (!house.length && thrown < 4) return { title: match.hammer === mine ? 'Corner guard — build the end' : 'Centre guard — take the middle',
    detail: 'Guard weight, top of the house. Everything after this is played around that stone.' };
  if (leader && leader !== mine && house[0] && distanceToButton(house[0]) < 0.8 && thrown >= 6)
    return { title: 'Takeout on shot rock', detail: 'They sit on the button. Normal-to-takeout weight, hit it on the nose and roll to cover.' };
  if (leader === mine && count >= 2 && thrown >= 10)
    return { title: 'Peel and keep it clean', detail: 'Lying two. Peel the front stone and deny them a place to hide.' };
  if (guards.some((g) => g.team === mine) && thrown >= 6)
    return { title: 'Draw behind your guard', detail: 'Curl around the guard with draw weight; sweep early to hold the line, ease off to let it bend in.' };
  if (leader && leader !== mine)
    return { title: 'Freeze to shot rock', detail: 'Draw weight, come to rest touching their stone. Sweep hard if it looks light.' };
  return { title: 'Draw to the four-foot', detail: 'Place the broom off-line for the curl, charge to draw weight, sweep to stretch it to the button.' };
}

const LINES = {
  guard: ['A guard planted in front — the end will be built around that granite.',
    'Centre guard, textbook. Now the house has a front door.'],
  draw: ['Draw weight all the way… sweeping… and it settles in the rings.',
    'Beautifully judged — that stone curled the last metre like it knew the address.'],
  takeout: ['CRACK! Shot rock is gone and the shooter rolls to cover.',
    'Hit and roll — that is championship shot-making.'],
  peel: ['Peel weight, no interest in staying — front of the house cleared.',
    'That stone was thrown to remove, and remove it did.'],
  freeze: ['Frozen right onto shot rock. There is no gap to play through now.',
    'A freeze so tight you could not slide a scorecard between them.'],
  hog: ['Hog-line violation — that one never crossed, and it comes off.'],
  blank: ['A blank end. Hammer stays where it is, and we go again.'],
  steal: ['A STEAL against the hammer — that changes the whole complexion of this match.'],
  heavy: ['Heavy! Through the house and out the back — the sweepers never stood a chance.'],
  light: ['Light, and it dies in front. The guards will have company.'],
  button: ['Right on the button. The skip could not have placed it by hand.'],
};
export function commentaryFor(event, match) {
  const pool = LINES[event] || LINES.draw;
  let line = pool[Math.floor(Math.random() * pool.length)];
  const { team, count } = countShotRocks(match);
  if (team && match.thrown >= 14) line += ` ${TEAMS[team].name} lying ${count} late in end ${match.end}.`;
  return line;
}
export function endSummaryLine(result, match) {
  if (result.blank) return `End ${result.end} blanked. Hammer stays with ${TEAMS[match.hammer].name}.`;
  const scorer = TEAMS[result.scoringTeam].name;
  return `End ${result.end}: ${scorer} score ${Math.max(result.crimson, result.amber)}. ` +
    `Match ${match.scores.crimson}–${match.scores.amber}, hammer to ${TEAMS[match.hammer].name}.`;
}
export { SHEET };
