import { EDGE, HEAD, PINS, clamp, pathX } from '../../carts/tinsel-tenpin/code.js';
const base = new URL('../../carts/tinsel-tenpin/assets/', import.meta.url);
const pictures = {};
export async function loadLane() {
  await Promise.all(
    ['lodge', 'holly', 'pip', 'clove', 'nicholas'].map(async (key) => {
      const image = new Image();
      image.src = new URL(key + '.webp', base);
      await image.decode();
      pictures[key] = image;
    }),
  );
}
const W = 400,
  H = 388;
function project(x, z) {
  const q = 1 / (1 + z / 112);
  return { x: 200 + x * 4.22 * q, y: 100 + 285 * q, s: q };
}
function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
function pin(c, p) {
  const loc = project(p.x, p.z);
  if (p.z > 675 || Math.abs(p.x) > 84) return;
  const unit = loc.s * 2.9;
  c.save();
  c.translate(loc.x, loc.y);
  c.scale(unit, unit);
  oval(c, 3, 0, 8 + p.fall * 8, 2.5, 'rgba(49,27,18,.36)');
  c.rotate((p.spin || 1) * p.fall * 1.32 + p.rot * 0.24);
  const body = c.createLinearGradient(-7, 0, 8, 0);
  body.addColorStop(0, '#907255');
  body.addColorStop(0.23, '#fff3c7');
  body.addColorStop(0.52, '#fff9e1');
  body.addColorStop(1, '#c8a67f');
  c.beginPath();
  c.moveTo(-3.6, 0);
  c.bezierCurveTo(-8, -4, -7.8, -10, -4.9, -16);
  c.bezierCurveTo(-1.5, -23, -1.8, -26, -3.3, -29);
  c.bezierCurveTo(-7, -37, 5, -39, 4.5, -31);
  c.bezierCurveTo(4, -27, 0.6, -24, 4.6, -16);
  c.bezierCurveTo(8, -10, 8, -4, 4, 0);
  c.closePath();
  c.fillStyle = body;
  c.fill();
  c.lineWidth = 1.15;
  c.strokeStyle = '#664c39';
  c.stroke();
  c.lineWidth = 2.7;
  c.strokeStyle = '#b23c30';
  for (const y of [-23, -19]) {
    c.beginPath();
    c.moveTo(-2.4, y);
    c.quadraticCurveTo(0, y + 0.75, 2.8, y);
    c.stroke();
  }
  c.restore();
}
function ball(c, x, z, color, t, gutter) {
  if (z > 647) return;
  const p = project(x, z),
    r = clamp(23 * p.s, 3.4, 23),
    cy = p.y - r + (gutter ? 2 : 0);
  oval(c, p.x + 2, p.y + 1, r * 1.12, r * 0.27, 'rgba(38,29,21,.4)');
  const grad = c.createRadialGradient(
    p.x - r * 0.32,
    cy - r * 0.5,
    r * 0.01,
    p.x + r * 0.12,
    cy + r * 0.12,
    r * 1.2,
  );
  grad.addColorStop(0, '#fff0c2');
  grad.addColorStop(0.23, color);
  grad.addColorStop(0.69, color);
  grad.addColorStop(1, '#462f31');
  c.fillStyle = grad;
  c.beginPath();
  c.arc(p.x, cy, r, 0, 2 * Math.PI);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(p.x, cy, r, 0, 2 * Math.PI);
  c.clip();
  c.strokeStyle = '#ffdf93aa';
  c.lineWidth = Math.max(0.65, r * 0.09);
  c.beginPath();
  c.ellipse(p.x + r * 0.18, cy, r * 0.51, r * 1.12, 0.74, 0, Math.PI * 2);
  c.stroke();
  for (const [dx, dy] of [
    [0, 0],
    [0.3, -0.03],
    [0.14, 0.28],
  ]) {
    oval(
      c,
      p.x + r * (dx - 0.26),
      cy + r * (Math.sin(t * 10) * 0.58 + dy - 0.21),
      r * 0.095,
      r * 0.12,
      '#472c29',
    );
  }
  oval(c, p.x - r * 0.35, cy - r * 0.48, r * 0.16, r * 0.07, '#fff6d9c9');
  c.restore();
}
function guide(c, shot) {
  c.save();
  c.lineCap = 'round';
  c.setLineDash([2.5, 6]);
  c.lineWidth = 2.5;
  c.strokeStyle = 'rgba(255,250,210,.95)';
  c.shadowColor = '#4d4432';
  c.shadowBlur = 2;
  c.beginPath();
  for (let z = 0; z <= HEAD; z += 9) {
    const p = project(pathX(shot, z), z);
    if (z) c.lineTo(p.x, p.y - 1);
    else c.moveTo(p.x, p.y - 1);
  }
  c.stroke();
  c.restore();
  const target = project(shot.aim, HEAD);
  oval(c, target.x, target.y, 5, 1.7, '#a94e31');
}
export function render(c, { shot, roll, mask, bowler, color, t, ready }) {
  c.save();
  const progress = roll ? clamp((roll.ball.z - 200) / 330, 0, 1) : 0;
  const zoom = 1 + progress * 1.08;
  c.translate(200, 145);
  c.scale(zoom, zoom);
  c.translate(-200, -145);
  // Crop the vertical painting so the painted boards and projected pin deck share a horizon.
  c.drawImage(pictures.lodge, 0, 135, 768, 854, 0, 0, W, H);
  if (!roll && ready) guide(c, shot);
  const rack = roll
    ? roll.pins.filter((p) => p.enabled)
    : PINS.flatMap((p, i) => (mask & (1 << i) ? [{ ...p, fall: 0, rot: 0 }] : []));
  const b = roll?.ball ?? { x: pathX(shot, 0), z: 0 };
  const drawBall = () => ball(c, b.x, b.z, color, roll ? roll.tick / 120 : 0, roll?.gutter);
  let drawn = false;
  for (const p of rack.sort((a, b) => b.z - a.z)) {
    if (!drawn && b.z > p.z) {
      drawBall();
      drawn = true;
    }
    pin(c, p);
  }
  if (!drawn) drawBall();
  if (!roll || roll.tick < 48) {
    const im = pictures[bowler];
    const height = bowler === 'holly' ? 112 : 106;
    const bob = roll ? Math.sin(Math.min(1, roll.tick / 42) * Math.PI) * 4 : Math.sin(t * 2) * 1.25;
    c.globalAlpha = roll ? Math.max(0, 1 - roll.tick / 48) : 1;
    c.drawImage(im, 41 + bob, H - height + 1 + Math.abs(bob) * 0.25, (height * im.width) / im.height, height);
  }
  c.restore();
}
