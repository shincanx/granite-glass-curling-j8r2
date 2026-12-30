// Player controls: mouse places the broom, hold to charge weight, A/D picks the
// turn, and fast mouse movement while a stone slides is the sweeping.
import { screenToWorld } from './render-sheet.js';

export function createControls(canvas, handlers) {
  const controls = {
    aimX: 0.55, spin: 1, charging: false, chargeStartedAt: 0, chargePercent: 0,
    mouseX: 0, mouseY: 0, mouseSpeed: 0, lastMouseAt: 0, sweepIntensity: 0, stamina: 1,
  };
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (canvas.width / rect.width),
             y: (event.clientY - rect.top) * (canvas.height / rect.height) };
  }
  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    const now = performance.now();
    const dt = Math.max(1, now - controls.lastMouseAt);
    const moved = Math.hypot(point.x - controls.mouseX, point.y - controls.mouseY);
    controls.mouseSpeed = moved / dt * 16; // px per frame-ish
    controls.lastMouseAt = now;
    controls.mouseX = point.x; controls.mouseY = point.y;
    const world = screenToWorld(point.x, point.y);
    controls.aimX = Math.max(-2.1, Math.min(2.1, world.x));
    handlers.onAim?.(controls);
  });
  function beginCharge() {
    if (!handlers.canCharge()) return;
    controls.charging = true;
    controls.chargeStartedAt = performance.now();
    controls.chargePercent = 0;
    handlers.onChargeStart?.(controls);
  }
  function releaseCharge() {
    if (!controls.charging) return;
    controls.charging = false;
    handlers.onDeliver?.(controls.chargePercent, controls);
  }
  canvas.addEventListener('mousedown', (event) => { event.preventDefault(); beginCharge(); });
  window.addEventListener('mouseup', releaseCharge);
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') { event.preventDefault(); beginCharge(); }
    else if (key === 'a') { controls.spin = 1; handlers.onSpin?.(controls); }
    else if (key === 'd') { controls.spin = -1; handlers.onSpin?.(controls); }
    else if (key === 'p') handlers.onPause?.();
    else if (key === 'h') handlers.onHelp?.();
    else if (key === 'r') handlers.onRestart?.();
    else if (key === 'm') handlers.onMute?.();
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === ' ') { event.preventDefault(); releaseCharge(); }
  });
  // Called each frame: charge sweeps 0->100 in ~1.6s and holds at peel;
  // sweeping intensity follows mouse speed and burns stamina.
  controls.update = (dt, stoneSliding) => {
    if (controls.charging) {
      controls.chargePercent = Math.min(100, (performance.now() - controls.chargeStartedAt) / 16);
    }
    const target = stoneSliding ? Math.min(1, controls.mouseSpeed / 42) : 0;
    controls.sweepIntensity += (target * Math.min(1, controls.stamina * 1.6) - controls.sweepIntensity) * Math.min(1, dt * 9);
    if (stoneSliding && controls.sweepIntensity > 0.25) {
      controls.stamina = Math.max(0.12, controls.stamina - dt * 0.085 * controls.sweepIntensity);
    } else {
      controls.stamina = Math.min(1, controls.stamina + dt * 0.05);
    }
    controls.mouseSpeed *= Math.pow(0.02, dt); // decay between mousemoves
    return controls;
  };
  return controls;
}
