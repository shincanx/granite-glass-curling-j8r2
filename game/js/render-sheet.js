// Rendering the sheet from above: pebbled ice, the house, granite stones with
// coloured handles, broom, brush trail and ice spray — broadcast-arena style.
import { SHEET, TEAMS, liveStones } from './match-state.js';

export const VIEW = { width: 760, height: 648, sheetX: 230, sheetW: 300, top: 26, bottom: 622 };
// Foreshortened broadcast view: the house end is expanded to near-true scale (so the
// rings read round), the long middle compressed, whole sheet on one screen.
const Y_ANCHORS = [[0,622],[6.4,542],[16,432],[19.4,392],[20.9,312],[24,152],[26.2,58],[29,26]];
function sheetY(y){for(let i=1;i<Y_ANCHORS.length;i++){const [y1,s1]=Y_ANCHORS[i];if(y<=y1){const [y0,s0]=Y_ANCHORS[i-1];return s0+(s1-s0)*((y-y0)/(y1-y0));}}return 26;}
function worldY(screenY){for(let i=1;i<Y_ANCHORS.length;i++){const [y1,s1]=Y_ANCHORS[i];if(screenY>=s1){const [y0,s0]=Y_ANCHORS[i-1];return y0+(y1-y0)*((screenY-s0)/(s1-s0));}}return SHEET.length;}
export function worldToScreen(x, y) {
  const sx = VIEW.sheetX + ((x + SHEET.halfWidth) / (SHEET.halfWidth * 2)) * VIEW.sheetW;
  const sy = sheetY(y);
  return { x: sx, y: sy };
}
export function screenToWorld(px, py) {
  return {
    x: ((px - VIEW.sheetX) / VIEW.sheetW) * SHEET.halfWidth * 2 - SHEET.halfWidth,
    y: worldY(py),
  };
}
const scaleX = VIEW.sheetW / (SHEET.halfWidth * 2);
const scaleY = (VIEW.bottom - VIEW.top) / SHEET.length;

function drawArenaSurround(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0a3d47'); grad.addColorStop(1, '#04222a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Crowd banks left and right: rows of dim seat dots under arena light.
  for (const bankX of [30, VIEW.width - 175]) {
    for (let row = 0; row < 26; row++) for (let seat = 0; seat < 10; seat++) {
      const hue = ['#175763', '#1d6a76', '#8a5a10', '#7e1626'][(row * 7 + seat) % 4];
      ctx.fillStyle = hue; ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.arc(bankX + seat * 15 + (row % 2) * 6, 40 + row * 23, 4.4, 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe3a8'; ctx.font = '900 13px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('SHEET A', 82, 26); ctx.fillText('SHEET A', VIEW.width - 82, 26);
  ctx.fillStyle = '#9fd4d8'; ctx.font = '700 10px Verdana';
  ctx.fillText('GRANITE & GLASS', 82, VIEW.height - 12);
  ctx.fillText('CHAMPIONSHIP', VIEW.width - 82, VIEW.height - 12);
}

function drawIceAndLines(ctx) {
  const tl = worldToScreen(-SHEET.halfWidth, SHEET.length);
  const br = worldToScreen(SHEET.halfWidth, 0);
  const ice = ctx.createLinearGradient(tl.x, 0, br.x, 0);
  ice.addColorStop(0, '#cfe6ea'); ice.addColorStop(0.5, '#eef7f7'); ice.addColorStop(1, '#c9e0e6');
  ctx.fillStyle = ice;
  ctx.beginPath(); ctx.roundRect(tl.x - 8, tl.y - 8, br.x - tl.x + 16, br.y - tl.y + 16, 14); ctx.fill();
  // Pebble speckle, deterministic so the ice never shimmers.
  ctx.fillStyle = 'rgba(120,170,185,0.35)';
  for (let i = 0; i < 420; i++) {
    const px = tl.x + ((i * 137.5) % (br.x - tl.x));
    const py = tl.y + ((i * 89.3) % (br.y - tl.y));
    ctx.fillRect(px, py, 2, 1.4);
  }
  const line = (y, color, width, label) => {
    const p = worldToScreen(0, y);
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(tl.x, p.y); ctx.lineTo(br.x, p.y); ctx.stroke();
    if (label) { ctx.fillStyle = color; ctx.font = '800 10px Verdana'; ctx.textAlign = 'left'; ctx.fillText(label, br.x - 64, p.y - 4); }
  };
  // Centre line and tee line.
  const cTop = worldToScreen(0, SHEET.length), cBot = worldToScreen(0, 0);
  ctx.strokeStyle = 'rgba(90,140,160,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cTop.x, cTop.y); ctx.lineTo(cBot.x, cBot.y); ctx.stroke();
  line(SHEET.houseY, 'rgba(90,140,160,0.7)', 2, 'TEE');
  line(SHEET.farHogY, '#c62f45', 5, 'HOG LINE');
  line(SHEET.nearHogY, '#c62f45', 4, 'HOG LINE');
  line(SHEET.backLineY, '#33566b', 3, 'BACK LINE');
  // Free-guard zone shading between hog line and house.
  const fgTop = worldToScreen(0, SHEET.houseY - SHEET.houseRadius);
  const fgBot = worldToScreen(0, SHEET.farHogY);
  ctx.fillStyle = 'rgba(57,194,165,0.13)';
  ctx.fillRect(tl.x, fgTop.y, br.x - tl.x, fgBot.y - fgTop.y);
  ctx.fillStyle = '#1d7a68'; ctx.font = '800 10px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('FREE-GUARD ZONE', tl.x + 8, fgBot.y - 7);
  // Hacks at the delivery end.
  for (const hx of [-0.22, 0.22]) {
    const p = worldToScreen(hx, SHEET.hackY - 0.35);
    ctx.fillStyle = '#33566b'; ctx.fillRect(p.x - 12, p.y, 24, 7);
  }
}

function drawHouse(ctx) {
  const c = worldToScreen(0, SHEET.houseY);
  const rings = [
    [SHEET.houseRadius, '#2b6ea3'], [1.22, '#f4f8f8'], [0.61, '#c62f45'], [0.15, '#f4f8f8'],
  ];
  for (const [radius, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, radius * scaleX, Math.abs(worldToScreen(0, SHEET.houseY + radius).y - c.y), 0, 0, 7); ctx.fill();
  }
  // The button.
  ctx.fillStyle = '#c62f45'; ctx.beginPath(); ctx.arc(c.x, c.y, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(c.x, c.y, 9, 0, 7); ctx.stroke();
}

export function drawGraniteStone(ctx, stone, highlight = false) {
  const p = worldToScreen(stone.x, stone.y);
  const r = SHEET.stoneRadius * scaleX * 0.98;
  ctx.fillStyle = 'rgba(30,60,75,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + r * 0.55, r * 0.95, r * 0.42, 0, 0, 7); ctx.fill();
  const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  body.addColorStop(0, '#f2f5f6'); body.addColorStop(0.55, '#c3ced2'); body.addColorStop(1, '#7d8b91');
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5d6d73'; ctx.lineWidth = 2; ctx.stroke();
  // Granite speckle.
  ctx.fillStyle = 'rgba(70,90,100,0.5)';
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + stone.id; ctx.fillRect(p.x + Math.cos(a) * r * 0.62, p.y + Math.sin(a) * r * 0.62, 2.4, 2.4);
  }
  // Coloured handle: a bar across the top, angled by the turn.
  const team = TEAMS[stone.team];
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(stone.spin * 0.5 + stone.id * 0.13);
  ctx.fillStyle = team.handle;
  ctx.beginPath(); ctx.roundRect(-r * 0.78, -r * 0.24, r * 1.56, r * 0.48, r * 0.24); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.roundRect(-r * 0.78, -r * 0.24, r * 1.56, r * 0.17, r * 0.1); ctx.fill();
  ctx.restore();
  ctx.fillStyle = team.dark; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.2, 0, 7); ctx.fill();
  if (highlight) {
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 6, 0, 7); ctx.stroke();
  }
}

function drawBrushTrail(ctx, match, ui) {
  // Frosted brush trail: the swept path stays visible as a pale polished ribbon.
  for (const stone of liveStones(match)) {
    if (stone.trail.length < 3) continue;
    ctx.strokeStyle = stone === ui.activeStone ? 'rgba(255,224,138,0.75)' : 'rgba(150,200,215,0.4)';
    ctx.lineWidth = stone === ui.activeStone ? 8 : 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    stone.trail.forEach((pt, i) => {
      const p = worldToScreen(pt.x, pt.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  // Ice spray particles thrown up by the brushes.
  for (const particle of ui.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, particle.life)})`;
    ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, 7); ctx.fill();
  }
}

function drawSweepers(ctx, ui) {
  if (!ui.activeStone || ui.sweepIntensity < 0.04) return;
  const p = worldToScreen(ui.activeStone.x, ui.activeStone.y);
  const wobble = Math.sin(ui.time * 26) * 14 * ui.sweepIntensity;
  for (const side of [-1, 1]) {
    const bx = p.x + side * 38 + wobble * side, by = p.y - 46;
    // Sweeper figure: legs, torso in team colours, brush head on the ice.
    ctx.strokeStyle = '#12333d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by + 16); ctx.lineTo(bx - 8, by + 34);
    ctx.moveTo(bx, by + 16); ctx.lineTo(bx + 9, by + 34); ctx.stroke();
    ctx.strokeStyle = TEAMS[ui.activeStone.team].handle; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx, by + 17); ctx.stroke();
    ctx.fillStyle = '#e8c39a'; ctx.beginPath(); ctx.arc(bx, by - 17, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx, by + 4); ctx.lineTo(p.x + side * 12, p.y - 20); ctx.stroke();
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath(); ctx.roundRect(p.x + side * 12 - 17, p.y - 27, 34, 9, 4); ctx.fill();
  }
  ctx.fillStyle = '#04222a'; ctx.font = '900 12px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(ui.sweepIntensity > 0.65 ? 'SWEEP! SWEEP!' : 'sweeping…', p.x, p.y - 72);
}

function drawAimGuide(ctx, match, ui) {
  if (match.phase !== 'aim' && match.phase !== 'charging') return;
  const broom = worldToScreen(ui.aimX, SHEET.houseY);
  // Predicted curling path at the charged (or draw) weight.
  if (ui.predictedPath?.length) {
    ctx.strokeStyle = 'rgba(198,47,69,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ui.predictedPath.forEach((pt, i) => {
      const p = worldToScreen(pt.x, pt.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const rest = ui.predictedPath[ui.predictedPath.length - 1];
    const rp = worldToScreen(rest.x, rest.y);
    ctx.strokeStyle = '#c62f45'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(rp.x, rp.y, 15, 0, 7); ctx.stroke();
  }
  // The skip's broom on the ice.
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(broom.x, broom.y - 44); ctx.lineTo(broom.x, broom.y + 4); ctx.stroke();
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath(); ctx.roundRect(broom.x - 20, broom.y + 2, 40, 10, 4); ctx.fill();
  ctx.fillStyle = '#04222a'; ctx.font = '900 11px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('BROOM', broom.x, broom.y - 52);
  // Stone waiting in the hack.
  drawGraniteStone(ctx, { id: 99, team: match.turnTeam, x: 0, y: SHEET.hackY, spin: ui.spin }, true);
}

export function drawScene(ctx, match, ui) {
  drawArenaSurround(ctx);
  drawIceAndLines(ctx);
  drawHouse(ctx);
  drawBrushTrail(ctx, match, ui);
  drawAimGuide(ctx, match, ui);
  const sorted = [...liveStones(match)].sort((a, b) => b.y - a.y);
  for (const stone of sorted) drawGraniteStone(ctx, stone, stone === ui.activeStone);
  drawSweepers(ctx, ui);
  if (match.paused) {
    ctx.fillStyle = 'rgba(3,22,27,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffe3a8'; ctx.font = '900 44px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  }
}
