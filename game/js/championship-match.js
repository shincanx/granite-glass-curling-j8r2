// Granite & Glass — championship curling. Match orchestration: turns, deliveries,
// sweeping, free-guard and hog-line rulings, end scoring, staged screenshot scenes.
import { SHEET, TEAMS, createMatch, makeStone, teamToThrow, otherTeam, countShotRocks,
  isInFreeGuardZone, scoreFinishedEnd, startNextEnd, snapshotStones, restoreStones, liveStones }
  from './match-state.js';
import { deliverStone, stepStones, anyStoneMoving, applyHogLineRule, predictPath, weightLabel }
  from './stone-physics.js';
import { chooseAiShot } from './ai-skip.js';
import { drawScene, worldToScreen } from './render-sheet.js';
import { suggestShotCall, describeHouse, commentaryFor, endSummaryLine } from './commentary.js';
import { ArenaAudio } from './arena-audio.js';
import { createControls } from './player-controls.js';

const $ = (id) => document.getElementById(id);
const canvas = $('sheet');
const ctx = canvas.getContext('2d');
const audio = new ArenaAudio();
const shotMode = new URLSearchParams(location.search).get('shot');

let match = createMatch();
let activeStone = null;
let preShotSnapshot = null;
let preShotThrown = 0;
let particles = [];
let historyLines = [];
let aiTimer = null;
let endBreakUntil = 0;

const controls = createControls(canvas, {
  canCharge: () => !shotMode && match.phase === 'aim' && match.turnTeam === 'crimson' && !match.paused,
  onChargeStart: () => { match.phase = 'charging'; audio.ensureContext(); },
  onDeliver: (percent) => deliverForTeam('crimson', controls.aimX, Math.max(6, percent), controls.spin, 'Your call'),
  onSpin: () => refreshHud(),
  onAim: () => {},
  onPause: togglePause, onHelp: toggleHelp, onRestart: restartMatch, onMute: toggleMute,
});

function setTicker(text) { $('ticker').textContent = text; }
function pushHistory(text) {
  historyLines.unshift(text); historyLines = historyLines.slice(0, 6);
  $('history').innerHTML = historyLines.map((h) => `<li>${h}</li>`).join('');
}
function stonesLeftText() {
  const left = (team) => match.stonesPerTeam - match.stones.filter((s) => s.team === team && s.delivered).length;
  const pips = (team) => '●'.repeat(Math.max(0, left(team))) + '○'.repeat(match.stonesPerTeam - Math.max(0, left(team)));
  return `<span style="color:#ff8fa0">CRI ${pips('crimson')}</span> &nbsp; <span style="color:#ffcf7a">AMB ${pips('amber')}</span>`;
}
function refreshEndsTable() {
  const rows = { crimson: '', amber: '' };
  for (let e = 1; e <= 8; e++) {
    const result = match.endScores.find((r) => r.end === e);
    rows.crimson += `<td>${result ? result.crimson : (e === match.end ? '·' : '')}</td>`;
    rows.amber += `<td>${result ? result.amber : (e === match.end ? '·' : '')}</td>`;
  }
  document.querySelector('.crimson-row').innerHTML = `<td>CRI</td>${rows.crimson}<td>${match.scores.crimson}</td>`;
  document.querySelector('.amber-row').innerHTML = `<td>AMB</td>${rows.amber}<td>${match.scores.amber}</td>`;
}
function refreshHud() {
  $('bug-crimson').textContent = match.scores.crimson;
  $('bug-amber').textContent = match.scores.amber;
  $('bug-end').textContent = `END ${Math.min(match.end, 8)} / 8`;
  $('bug-stones').textContent = match.phase === 'match-over' ? 'FINAL' : `STONE ${Math.min(match.thrown + 1, 16)} OF 16`;
  $('hammer-crimson').classList.toggle('hidden', match.hammer !== 'crimson');
  $('hammer-amber').classList.toggle('hidden', match.hammer !== 'amber');
  $('call-hammer').textContent = TEAMS[match.hammer].name;
  $('call-count').textContent = describeHouse(match);
  $('call-turn').textContent = controls.spin > 0 ? 'IN-TURN ⟳ (A/D)' : 'OUT-TURN ⟲ (A/D)';
  $('stones-left').innerHTML = stonesLeftText();
  refreshEndsTable();
  const call = suggestShotCall(match);
  if (match.phase === 'aim' || match.phase === 'charging') {
    $('call-title').textContent = match.turnTeam === 'crimson' ? call.title : 'Amber skip is reading the house…';
    $('call-detail').textContent = match.turnTeam === 'crimson' ? call.detail
      : 'Watch the broom: guard, draw, freeze, takeout or peel — the Amber skip plays the percentages.';
  }
  const banner = $('turn-banner');
  if (match.phase === 'match-over') banner.textContent = match.winner ? `${TEAMS[match.winner].name} win the championship!` : 'A tied final — honours shared';
  else if (match.phase === 'sliding') banner.textContent = activeStone?.team === 'crimson' ? 'SWEEP! Move the mouse fast to carry it' : 'Amber stone sliding — watch the curl';
  else if (match.phase === 'end-break') banner.textContent = 'End complete — scores confirmed';
  else banner.textContent = match.turnTeam === 'crimson' ? 'Your stone — aim, hold SPACE, release' : 'Amber to throw';
}

function deliverForTeam(team, aimX, weight, spin, label) {
  if (match.phase !== 'aim' && match.phase !== 'charging') return;
  preShotSnapshot = snapshotStones(match);
  preShotThrown = match.thrown;
  const stone = makeStone(team, 0, SHEET.hackY);
  match.stones.push(stone);
  deliverStone(stone, aimX, weight, spin);
  activeStone = stone;
  match.thrown += 1;
  match.phase = 'sliding';
  match.lastShot = { team, weight, label, kind: weightLabel(weight).label.toLowerCase() };
  $('weight-readout').textContent = `${weightLabel(weight).label} · ${Math.round(weight)}%`;
  setTicker(`${TEAMS[team].name} deliver at ${weightLabel(weight).label.toLowerCase()} weight — ${weightLabel(weight).blurb}.`);
  audio.ensureContext(); audio.releaseClick();
  refreshHud();
}

function scheduleAiThrow() {
  const plan = chooseAiShot(match, $('difficulty').value);
  match.phase = 'ai-thinking';
  $('call-title').textContent = `Amber call: ${plan.title}`;
  $('call-detail').textContent = `The ${plan.difficulty} skip sets the broom and settles in the hack…`;
  refreshHud();
  aiTimer = setTimeout(() => {
    if (match.paused) { aiTimer = setTimeout(scheduleAiThrowRetry, 400); return; }
    match.phase = 'aim';
    deliverForTeam('amber', plan.aimX, plan.weight, plan.spin, plan.title);
    if (match.lastShot) match.lastShot.kind = plan.kind;
  }, shotMode ? 0 : plan.thinkMs);
  function scheduleAiThrowRetry() { match.phase = 'aim'; scheduleAiThrow(); }
}

// After every stone stops: hog line, free-guard ruling, commentary, next turn or end score.
function settleAfterShot() {
  const stone = activeStone;
  let note = '';
  if (stone && applyHogLineRule(stone)) note = commentaryFor('hog', match);
  // Free-guard zone: opponent guards may not be removed by the first five stones.
  if (preShotThrown < 5 && preShotSnapshot) {
    const removedGuard = preShotSnapshot.some((before) =>
      before.team !== stone?.team && isInFreeGuardZone(before) &&
      !liveStones(match).some((now) => now.id === before.id && isInFreeGuardZone(now)));
    if (removedGuard) {
      restoreStones(match, preShotSnapshot);
      match.stones = match.stones.filter((s) => s.id !== stone.id);
      note = 'Free-guard zone violation — the guard is restored and the delivered stone is removed.';
      setTicker(note); pushHistory(`End ${match.end}: FGZ violation, stones restored`);
    }
  }
  if (!note) {
    const kind = match.lastShot?.kind;
    if (stone && !stone.removed && Math.hypot(stone.x, stone.y - SHEET.houseY) < 0.3) note = commentaryFor('button', match);
    else if (stone?.removed && stone.y > SHEET.houseY) note = commentaryFor('heavy', match);
    else if (kind && commentaryFor) note = commentaryFor(kind === 'normal' ? 'draw' : kind, match);
  }
  if (note) setTicker(note);
  if (match.lastShot) {
    pushHistory(`End ${match.end} · ${TEAMS[match.lastShot.team].name}: ${match.lastShot.label} (${Math.round(match.lastShot.weight)}%)`);
  }
  activeStone = null;
  audio.setStoneSpeed(0, 0);
  if (match.thrown >= 16) { finishEnd(); return; }
  match.turnTeam = teamToThrow(match);
  match.phase = 'aim';
  refreshHud();
  if (match.turnTeam === 'amber') scheduleAiThrow();
}

function finishEnd() {
  const wasHammer = match.hammer;
  const result = scoreFinishedEnd(match);
  match.phase = 'end-break';
  endBreakUntil = performance.now() + 4200;
  const steal = result.scoringTeam && result.scoringTeam !== wasHammer;
  setTicker(steal ? `${commentaryFor('steal', match)} ${endSummaryLine(result, match)}` : endSummaryLine(result, match));
  pushHistory(endSummaryLine(result, match));
  audio.crowdSwell(Math.max(result.crimson, result.amber) >= 3);
  showScoreboardOverlay(result);
  refreshHud();
}
function advanceAfterEndBreak() {
  hideOverlay();
  if (match.end >= match.maxEnds) {
    match.phase = 'match-over';
    match.winner = match.scores.crimson === match.scores.amber ? null
      : match.scores.crimson > match.scores.amber ? 'crimson' : 'amber';
    showFinalOverlay();
    audio.crowdSwell(true);
  } else {
    startNextEnd(match);
    setTicker(`End ${match.end}. Hammer with ${TEAMS[match.hammer].name}. ${match.turnTeam === 'crimson' ? 'You throw first.' : 'Amber throw first.'}`);
    if (match.turnTeam === 'amber') scheduleAiThrow();
  }
  refreshHud();
}

function showScoreboardOverlay(result) {
  const cells = (team) => Array.from({ length: 8 }, (_, i) => {
    const r = match.endScores.find((x) => x.end === i + 1);
    return `<td>${r ? r[team] : ''}</td>`;
  }).join('');
  $('overlay').innerHTML = `<h2>${result.blank ? 'BLANK END' : `${TEAMS[result.scoringTeam].name.toUpperCase()} SCORE ${Math.max(result.crimson, result.amber)}`}</h2>
    <p>${endSummaryLine(result, match)}</p>
    <table><tr><th></th>${[1,2,3,4,5,6,7,8].map((n) => `<th>${n}</th>`).join('')}<th>TOTAL</th></tr>
    <tr><td style="color:#ff8fa0">CRIMSON ${match.hammer === 'crimson' ? '⚒' : ''}</td>${cells('crimson')}<td><b>${match.scores.crimson}</b></td></tr>
    <tr><td style="color:#ffcf7a">AMBER ${match.hammer === 'amber' ? '⚒' : ''}</td>${cells('amber')}<td><b>${match.scores.amber}</b></td></tr></table>
    <p>⚒ = hammer, the last stone of the end. ${match.end >= 8 ? 'That was the final end.' : 'Next end starting…'}</p>`;
  $('overlay').classList.remove('hidden');
}
function showFinalOverlay() {
  $('overlay').innerHTML = `<h2>${match.winner ? `${TEAMS[match.winner].name.toUpperCase()} ARE CHAMPIONS` : 'A DRAWN FINAL'}</h2>
    <p>Final score — Crimson ${match.scores.crimson}, Amber ${match.scores.amber} over eight ends.</p>
    <p>Press <b>R</b> or RESTART for a rematch. Try World difficulty, and remember: the sweepers win ends the skip only calls.</p>`;
  $('overlay').classList.remove('hidden');
}
function toggleHelp() {
  const overlay = $('overlay');
  if (!overlay.classList.contains('hidden') && overlay.dataset.kind === 'help') { hideOverlay(); return; }
  overlay.dataset.kind = 'help';
  overlay.innerHTML = `<h2>HOW TO PLAY</h2>
    <ul>
    <li><b>Aim:</b> move the mouse — the broom is where the skip wants the stone to cross the house. The dashed line previews the curl.</li>
    <li><b>Turn:</b> A = in-turn (curls right), D = out-turn (curls left). Curl bites hardest as the stone slows.</li>
    <li><b>Weight:</b> hold SPACE or the mouse to charge, release to deliver. Guard stops short, draw dies at the button, takeout removes, peel clears everything.</li>
    <li><b>Sweep:</b> while your stone slides, move the mouse fast. Sweeping carries the stone farther and holds its line — but stamina fades.</li>
    <li><b>Scoring:</b> after 16 stones, the team with the stone closest to the button scores one per stone nearer than the opponent's best.</li>
    <li><b>Hammer:</b> last stone of the end. Score and you give it up; blank and you keep it.</li>
    <li><b>Rules on:</b> free-guard zone for the first five stones, hog-line rule, stones out of the sheet are removed.</li>
    </ul><p>Press <b>H</b> to close, <b>P</b> pause, <b>M</b> mute, <b>R</b> restart.</p>`;
  overlay.classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); delete $('overlay').dataset.kind; }
function togglePause() {
  match.paused = !match.paused;
  $('btn-pause').textContent = match.paused ? 'RESUME' : 'PAUSE';
}
function toggleMute() { $('btn-sound').textContent = audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON'; }
function restartMatch() {
  clearTimeout(aiTimer);
  match = createMatch(); activeStone = null; particles = []; historyLines = [];
  $('history').innerHTML = ''; hideOverlay();
  setTicker('New match. Eight ends, hammer with Crimson, ice keen and honest.');
  match.turnTeam = teamToThrow(match);
  refreshHud();
  if (match.turnTeam === 'amber') scheduleAiThrow();
}
$('btn-help').addEventListener('click', toggleHelp);
$('btn-pause').addEventListener('click', togglePause);
$('btn-sound').addEventListener('click', toggleMute);
$('btn-restart').addEventListener('click', restartMatch);
$('difficulty').addEventListener('change', () => setTicker(`Amber skip set to ${$('difficulty').value} difficulty.`));

// ---- Staged screenshot scenes, built with the game's own stones and state ----
function placeStone(team, x, y, spin = 1) {
  const stone = makeStone(team, x, y);
  stone.delivered = true; stone.spin = spin;
  match.stones.push(stone);
  return stone;
}
function seedTrail(stone, fromY, bend) {
  stone.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    stone.trail.push({ x: stone.x - bend * (1 - t) * (1 - t) + Math.sin(t * 9) * 0.02,
      y: fromY + (stone.y - fromY) * t });
  }
}
function seedSpray(stone, count = 46) {
  const p = worldToScreen(stone.x, stone.y);
  for (let i = 0; i < count; i++) {
    particles.push({ x: p.x + (Math.random() - 0.5) * 110, y: p.y - 18 - Math.random() * 46,
      size: 1.6 + Math.random() * 2.6, life: 0.45 + Math.random() * 0.55, vx: 0, vy: 0 });
  }
}
function stageScene(name) {
  match.scores = { crimson: 4, amber: 3 };
  match.endScores = [
    { end: 1, crimson: 2, amber: 0 }, { end: 2, crimson: 0, amber: 1 },
    { end: 3, crimson: 1, amber: 0 }, { end: 4, crimson: 0, amber: 2 },
    { end: 5, crimson: 1, amber: 0 },
  ];
  match.end = 6; match.hammer = 'crimson';
  if (name === 'cover' || name === 'sweep') {
    match.thrown = 13; match.turnTeam = 'crimson'; match.phase = 'sliding';
    placeStone('amber', 0.28, SHEET.houseY + 0.38, -1);
    placeStone('crimson', -0.88, SHEET.houseY - 0.48, 1);
    placeStone('amber', -1.5, SHEET.houseY + 0.85, 1);
    placeStone('crimson', 1.28, SHEET.houseY - 0.92, -1);
    placeStone('crimson', -0.05, SHEET.houseY - 3.05, 1);   // centre guard
    placeStone('amber', -1.48, SHEET.houseY - 2.42, -1);    // corner guard
    placeStone('amber', 1.72, SHEET.houseY + 0.3, 1);
    placeStone('crimson', -1.72, SHEET.houseY - 1.25, -1);
    const sliding = placeStone('crimson', 0.74, SHEET.houseY - 2.12, 1);
    sliding.moving = true; sliding.vy = 1.15; sliding.vx = 0.1;
    seedTrail(sliding, SHEET.hackY + 4.5, 0.85);
    activeStone = sliding;
    controls.sweepIntensity = 0.92; controls.stamina = 0.68;
    seedSpray(sliding);
    $('weight-readout').textContent = 'DRAW · 27%';
    $('call-title').textContent = 'Draw around the guard — SWEEP!';
    $('call-detail').textContent = 'Hammer stone curling behind the centre guard. Sweepers holding the line as it bends toward the button.';
    setTicker('End 6, hammer with Crimson and the draw is curling behind the guard — sweepers are on it hard!');
    pushHistory('End 6 · Amber: Freeze to shot rock (41%)');
    pushHistory('End 6 · Crimson: Centre guard (22%)');
    pushHistory('End 5 · Crimson score 1, hammer stays in play');
  } else if (name === 'call') {
    match.thrown = 9; match.turnTeam = 'crimson'; match.phase = 'aim';
    placeStone('amber', 0.22, SHEET.houseY + 0.2, -1);
    placeStone('crimson', -0.7, SHEET.houseY - 0.55, 1);
    placeStone('amber', 1.1, SHEET.houseY - 0.8, 1);
    placeStone('crimson', -0.08, SHEET.houseY - 3.0, 1);
    placeStone('amber', -1.35, SHEET.houseY - 2.4, -1);
    controls.aimX = 0.08; controls.spin = 1; controls.chargePercent = 42;
    $('weight-readout').textContent = 'NORMAL · 42%';
    setTicker('Amber sit shot on the button. The call: draw around the guard and freeze.');
    pushHistory('End 6 · Amber: Draw to the four-foot (36%)');
    pushHistory('End 6 · Crimson: Centre guard (21%)');
  } else if (name === 'scoreboard') {
    match.thrown = 16; match.phase = 'end-break';
    placeStone('crimson', 0.15, SHEET.houseY + 0.25, 1);
    placeStone('crimson', -0.6, SHEET.houseY - 0.5, -1);
    placeStone('amber', 0.95, SHEET.houseY + 0.65, 1);
    placeStone('amber', -1.2, SHEET.houseY + 0.4, -1);
    placeStone('crimson', 0.05, SHEET.houseY - 3.0, 1);
    match.scores = { crimson: 6, amber: 3 };
    match.endScores.push({ end: 6, crimson: 2, amber: 0 });
    match.hammer = 'amber';
    showScoreboardOverlay({ end: 6, crimson: 2, amber: 0, scoringTeam: 'crimson', blank: false });
    setTicker('Crimson score two with the hammer. Amber take hammer into end 7, trailing 6–3.');
    pushHistory('End 6: Crimson score 2. Match 6–3, hammer to Amber.');
  }
  if (name === 'sweep') {
    // Takeout + help flavour: same live sweeping scene, help card open beside it.
    $('weight-readout').textContent = 'TAKEOUT · 58%';
    $('call-title').textContent = 'Takeout weight — hit and roll';
    $('call-detail').textContent = 'Hold SPACE to charge: guard, draw, normal, takeout, peel. A/D picks the turn, fast mouse sweeps.';
    setTicker('Takeout called on shot rock — normal weight, hit the nose, roll behind the guard.');
  }
  refreshHud();
  if (name === 'cover' || name === 'sweep') $('turn-banner').textContent = 'SWEEP! Crimson hammer stone curling in — End 6';
  if (name === 'call') $('turn-banner').textContent = 'Your stone — broom set, hold SPACE for takeout weight';
}

// ---- Main loop ----
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!match.paused && !shotMode) {
    const sliding = match.phase === 'sliding' && activeStone?.team === 'crimson';
    controls.update(dt, sliding);
    if (match.phase === 'sliding') {
      const sweep = { intensity: sliding ? controls.sweepIntensity : 0, stone: activeStone };
      const events = stepStones(match, dt, sweep);
      for (const event of events) {
        if (event.type === 'collision') { audio.graniteCrack(event.impact); seedSpray(event.b, 14); }
      }
      if (activeStone && controls.sweepIntensity > 0.3 && sliding && Math.random() < 0.75) seedSpray(activeStone, 3);
      audio.setStoneSpeed(activeStone ? Math.hypot(activeStone.vx, activeStone.vy) : 0,
        sliding ? controls.sweepIntensity : 0);
      if (!anyStoneMoving(match)) settleAfterShot();
    }
    if (match.phase === 'end-break' && now > endBreakUntil) advanceAfterEndBreak();
    particles = particles.filter((p) => (p.life -= dt * 0.9) > 0);
  }
  // Weight meter + sweep meters follow the controls every frame.
  const shownWeight = match.phase === 'charging' ? controls.chargePercent
    : shotMode === 'sweep' ? 58 : shotMode === 'call' ? 42 : shotMode ? 27 : controls.chargePercent;
  $('weight-fill').style.width = `${shownWeight}%`;
  $('weight-needle').style.left = `calc(${shownWeight}% - 1px)`;
  if (match.phase === 'charging') {
    $('weight-readout').textContent = `${weightLabel(shownWeight).label} · ${Math.round(shownWeight)}% — release to deliver`;
  }
  $('sweep-fill').style.width = `${controls.sweepIntensity * 100}%`;
  $('sweep-label').textContent = controls.sweepIntensity > 0.65 ? 'SWEEPING HARD' : controls.sweepIntensity > 0.25 ? 'sweeping' : 'move mouse fast';
  $('stamina-fill').style.width = `${controls.stamina * 100}%`;
  $('stamina-label').textContent = controls.stamina > 0.75 ? 'fresh' : controls.stamina > 0.4 ? 'working' : 'tiring';
  const predicted = (match.phase === 'aim' || match.phase === 'charging') && match.turnTeam === 'crimson'
    ? predictPath(controls.aimX, match.phase === 'charging' ? Math.max(8, controls.chargePercent) : 27, controls.spin).points
    : null;
  drawScene(ctx, match, { aimX: controls.aimX, spin: controls.spin, activeStone,
    sweepIntensity: controls.sweepIntensity, particles, predictedPath: predicted, time: now / 1000 });
  requestAnimationFrame(frame);
}

if (shotMode) stageScene(shotMode);
else {
  match.turnTeam = teamToThrow(match);
  refreshHud();
  // Without hammer Crimson throw second, so Amber open the match.
  if (match.turnTeam === 'amber') scheduleAiThrow();
}
requestAnimationFrame(frame);
