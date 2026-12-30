// The Amber skip: reads the house like a skip — guard, draw, freeze, takeout or peel —
// then throws with human error scaled by the chosen difficulty.
import { SHEET, countShotRocks, isGuard, liveStones, distanceToButton } from './match-state.js';
import { speedToStopAt, weightForSpeed } from './stone-physics.js';

export const DIFFICULTIES = {
  club: { label: 'Club', aimError: 0.34, weightError: 7.5, thinkMs: 1400 },
  pro: { label: 'Pro', aimError: 0.19, weightError: 4.2, thinkMs: 1700 },
  world: { label: 'World', aimError: 0.10, weightError: 2.3, thinkMs: 2000 },
};
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
// Curl carries a draw roughly this far sideways; the skip aims off to allow for it.
const curlAllowance = (spin) => -spin * 0.62;

function shot(kind, title, targetX, targetY, speed, spin) {
  return { kind, title, aimX: targetX + curlAllowance(spin), weight: weightForSpeed(speed), spin, targetX, targetY };
}

export function chooseAiShot(match, difficultyKey = 'pro') {
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.pro;
  const { team: leader, count, house } = countShotRocks(match);
  const guards = liveStones(match).filter(isGuard);
  const crimsonGuards = guards.filter((s) => s.team === 'crimson');
  const amberGuards = guards.filter((s) => s.team === 'amber');
  const thrown = match.thrown;
  const lastStone = thrown === 15;
  const spin = Math.random() < 0.5 ? 1 : -1;
  let plan;

  if (house.length === 0 && thrown < 4) {
    // Open end: centre guard to build behind, or a corner guard with hammer coming.
    const corner = match.hammer === 'amber' && thrown >= 2;
    plan = shot('guard', corner ? 'Corner guard' : 'Centre guard',
      corner ? (Math.random() < 0.5 ? -1.25 : 1.25) : 0.05, SHEET.houseY - 3.1,
      speedToStopAt(SHEET.houseY - 3.1), spin);
  } else if (leader === 'crimson' && house[0] && distanceToButton(house[0]) < 0.75 && thrown >= 6) {
    // Crimson sits shot on the button: hit it, roll behind cover if possible.
    const target = house[0];
    plan = shot('takeout', 'Takeout on shot rock', target.x, target.y,
      speedToStopAt(target.y) * 1.34, target.x > 0 ? -1 : 1);
  } else if (leader === 'amber' && count >= 1 && crimsonGuards.length === 0 && thrown >= 8 && !lastStone) {
    // Lying shot with stones to come: peel the front / keep it clean.
    const front = house.find((s) => s.team === 'crimson') || guards[0];
    if (front) plan = shot('peel', 'Peel the front', front.x, front.y, speedToStopAt(front.y) * 1.55, spin);
  }
  if (!plan && leader === 'crimson' && house[0] && amberGuards.length && thrown >= 8) {
    // Draw around our own guard and freeze onto shot rock.
    const target = house[0];
    plan = shot('freeze', 'Freeze to shot rock', target.x * 0.92, target.y - 0.46,
      speedToStopAt(target.y - 0.46), target.x > 0 ? 1 : -1);
  }
  if (!plan && crimsonGuards.length >= 2 && thrown >= 10 && leader !== 'amber') {
    const guard = crimsonGuards[0];
    plan = shot('peel', 'Peel the centre guard', guard.x, guard.y, speedToStopAt(guard.y) * 1.5, spin);
  }
  if (!plan) {
    // Default craft: draw to the four-foot, favouring the open side of the house.
    const busySide = house.reduce((sum, s) => sum + Math.sign(s.x || 1), 0);
    const side = busySide > 0 ? -0.42 : 0.42;
    const depth = lastStone && leader === 'crimson' ? SHEET.houseY - 0.15 : SHEET.houseY + (Math.random() * 0.5 - 0.35);
    plan = shot('draw', lastStone ? 'Draw for the end' : 'Draw to the four-foot',
      side * Math.random(), depth, speedToStopAt(depth), spin);
  }

  // Human hands: line and weight wander, more at club level than world level.
  plan.aimX += gauss() * diff.aimError;
  plan.weight = Math.max(4, Math.min(98, plan.weight + gauss() * diff.weightError));
  plan.thinkMs = diff.thinkMs;
  plan.difficulty = diff.label;
  return plan;
}
