import {
  W,
  H,
  RIDER_X,
  HZ,
  ROUTES,
  stopX,
  endX,
  ringY,
  cloudY,
  clamp,
} from '../../carts/moonwing-post/code.js';
const assets = new URL('../../carts/moonwing-post/assets/', import.meta.url);
const pictures = new Map();
export async function loadPictures() {
  await Promise.all(
    [...ROUTES.map((r) => r.art), 'wing-up', 'wing-down'].map(async (name) => {
      const image = new Image();
      image.src = new URL(name + '.webp', assets);
      await image.decode();
      pictures.set(name, image);
    }),
  );
}
function oval(c, x, y, rx, ry, fill) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
function gleam(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + r * 0.14, y - r * 0.12, x + r * 0.76, y);
  c.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
  c.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r * 0.76, y);
  c.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
  c.fill();
}
function envelope(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.08);
  c.scale(size / 30, size / 30);
  c.fillStyle = '#fff0bb';
  c.strokeStyle = '#67472e';
  c.lineWidth = 1.5;
  c.fillRect(-15, -10, 30, 20);
  c.strokeRect(-15, -10, 30, 20);
  c.beginPath();
  c.moveTo(-15, -10);
  c.lineTo(0, 1);
  c.lineTo(15, -10);
  c.stroke();
  oval(c, 0, 1, 2.8, 2.8, '#af4436');
  c.restore();
}
function lantern(c, x, y, r, t, charged) {
  c.save();
  c.translate(x, y);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.65);
  glow.addColorStop(0, 'rgba(255,229,153,.36)');
  glow.addColorStop(1, 'rgba(255,219,134,0)');
  c.fillStyle = glow;
  c.fillRect(-r * 2, -r * 2, r * 4, r * 4);
  for (const [stroke, width] of [
    ['#5b423b', 6],
    ['#f3bc66', 3.8],
    ['#ffefbb', 1.3],
  ]) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(0, 0, r * 0.72, r, 0, 0, Math.PI * 2);
    c.stroke();
  }
  if (charged) {
    c.strokeStyle = '#c8ffe5';
    c.lineWidth = 1.4;
    c.setLineDash([3, 5]);
    c.beginPath();
    c.ellipse(0, 0, r * 0.85, r + 15, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }
  c.fillStyle = '#7e4b38';
  c.fillRect(-3, -r - 10, 6, 10);
  c.beginPath();
  c.moveTo(-5, -r - 9);
  c.lineTo(18, -r - 14);
  c.lineTo(13, -r - 8);
  c.lineTo(18, -r - 5);
  c.lineTo(-4, -r - 3);
  c.fillStyle = '#ba503b';
  c.fill();
  envelope(c, 0, Math.sin(t * 3) * 1.5, 24);
  gleam(c, r * 0.61, -r * 0.49, 4 + Math.sin(t * 3), '#fff4cc');
  c.restore();
}
function squall(c, x, y, t) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#d2dae2';
  c.lineWidth = 1.1;
  for (let j = 0; j < 5; j++) {
    const off = (t * 25 + j * 6) % 15;
    c.beginPath();
    c.moveTo(-17 + 9 * j, 8 + off);
    c.lineTo(-20 + 9 * j, 14 + off);
    c.stroke();
  }
  oval(c, -16, 1, 14, 10, '#555971');
  oval(c, 0, -5, 16, 14, '#61637d');
  oval(c, 16, 0, 13, 10, '#5c5c75');
  oval(c, 0, 5, 22, 8, '#545770');
  c.strokeStyle = '#acb7c8';
  c.beginPath();
  c.moveTo(-22, -4);
  c.quadraticCurveTo(-14, -11, -8, -6);
  c.quadraticCurveTo(-1, -20, 9, -12);
  c.stroke();
  c.restore();
}
function scenery(c, f) {
  const route = ROUTES[f.route],
    im = pictures.get(route.art);
  const width = (im.width * H) / im.height;
  const offset = (width - W) * clamp(f.x / endX(f.route), 0, 1);
  c.save();
  c.translate(width - offset, 0);
  c.scale(-1, 1);
  c.drawImage(im, 0, 0, width, H);
  c.restore();
  const veil = c.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, 'rgba(44,37,66,.06)');
  veil.addColorStop(0.65, 'rgba(40,37,62,.08)');
  veil.addColorStop(1, 'rgba(23,34,44,.48)');
  c.fillStyle = veil;
  c.fillRect(0, 0, W, H);
  const t = f.tick / HZ;
  if (f.route === 2 && f.x / endX(f.route) > 0.67) {
    const progress = clamp((f.x / endX(f.route) - 0.67) / 0.33, 0, 1);
    const x = 50 + progress * 270,
      y = 55 - progress * 30;
    c.save();
    c.globalAlpha = Math.min(1, progress * 7);
    const tail = c.createLinearGradient(x - 91, y + 22, x, y);
    tail.addColorStop(0, 'rgba(244,196,190,0)');
    tail.addColorStop(1, '#fff5bd');
    c.fillStyle = tail;
    c.beginPath();
    c.moveTo(x - 96, y + 27);
    c.quadraticCurveTo(x - 25, y + 1, x, y - 2);
    c.lineTo(x, y + 2);
    c.quadraticCurveTo(x - 48, y + 18, x - 96, y + 27);
    c.fill();
    gleam(c, x, y, 6, '#fff9ce');
    c.restore();
  }
  for (let i = 0; i < 28; i++) {
    const x = ((((i * 93.3 - f.x * (0.25 + (i % 3) * 0.1)) % 450) + 450) % 450) - 15;
    const y = 18 + ((i * 37.6 + t * (f.route === 1 ? 53 : 2)) % 295);
    if (f.route === 1) {
      c.strokeStyle = 'rgba(214,232,249,.42)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 3, y + 7);
      c.stroke();
    } else {
      c.globalAlpha = 0.28 + 0.2 * Math.sin(t * 1.4 + i);
      gleam(c, x, y, 1.5 + (i % 3), '#fff0be');
    }
  }
  c.globalAlpha = 1;
}
export function draw(c, f, held, effects) {
  scenery(c, f);
  const t = f.tick / HZ,
    pos = (x) => RIDER_X + x - f.x;
  // Twilight air trails give the flight speed a reference even across quiet skies.
  for (let i = 0; i < 5; i++) {
    const x = ((((i * 113 - f.x * 0.57) % 460) + 460) % 460) - 25,
      y = 48 + i * 56 + Math.sin(t + i) * 5;
    c.strokeStyle = 'rgba(251,239,208,.33)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 10, y - 2, x + 16, y + 4, x + 28, y);
    c.stroke();
  }
  for (const s of f.sparks) {
    const x = pos(s.x);
    if (s.used || x < 0 || x > W + 9) continue;
    const y = s.y + Math.sin(t * 3 + s.x) * 1.3;
    oval(c, x, y, 6, 6, '#584534');
    gleam(c, x, y, 8, '#ffe594');
    gleam(c, x, y, 3, '#fff8e1');
  }
  for (const cloud of f.clouds) {
    const x = pos(cloud.x);
    if (!cloud.used && x > -40 && x < W + 40) squall(c, x, cloudY(f, cloud), t);
  }
  for (let i = f.next; i < 5; i++) {
    const x = pos(stopX(f.route, i));
    if (x > W + 65) break;
    lantern(c, x, ringY(f, i), ROUTES[f.route].tolerance, t, f.charge === 3 && i === f.next);
  }
  const charged = f.charge === 3;
  for (let i = 0; i < 11; i++) {
    const x = RIDER_X - 14 - i * 4.4,
      y = f.y + Math.sin(i * 0.5 + t * 7) * (2 + i * 0.2) - i * f.vy * 0.004;
    c.globalAlpha = (1 - i / 12) * 0.58;
    gleam(c, x, y, charged ? 4 : 2.4, charged ? '#b7ffda' : '#ffe4a6');
  }
  c.globalAlpha = 1;
  c.save();
  c.translate(RIDER_X, f.y);
  c.rotate(f.vy * 0.0015);
  const flap = held ? Math.sin(t * 12) : Math.sin(t * 4.8);
  const sprite = pictures.get(flap > -0.2 ? 'wing-up' : 'wing-down');
  // Both painted poses share the same saddle anchor.
  c.shadowColor = 'rgba(255,237,178,.7)';
  c.shadowBlur = 3;
  c.drawImage(sprite, -66, -54, 91, 108);
  c.restore();
  for (const fx of effects) {
    const age = (f.tick - fx.tick) / HZ,
      life = fx.type === 'spark' ? 0.45 : 0.9;
    if (age >= life) continue;
    const x = pos(fx.x),
      y = fx.y;
    c.save();
    c.globalAlpha = 1 - age / life;
    if (fx.type === 'delivery' || fx.type === 'perfect') {
      envelope(c, x + age * 36, y - age * 45, 20 * (1 - age / life) + 3);
      c.strokeStyle = '#ffedc1';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 10 + age * 51, 0, Math.PI * 2);
      c.stroke();
    }
    for (let j = 0; j < 7; j++) {
      const angle = j * 2.4;
      gleam(
        c,
        x + Math.cos(angle) * (5 + age * 32),
        y + Math.sin(angle) * (5 + age * 32),
        3,
        fx.type === 'squall' ? '#bdcce1' : '#ffefb4',
      );
    }
    c.restore();
  }
}
