import { FIELD, DURATION, HZ, SITES, SPECIES, animals, clamp } from '../../carts/glasswater/code.js';

const file = new URL('../../carts/glasswater/assets/', import.meta.url);
const images = new Map();
export async function loadArt() {
  await Promise.all(
    [...SITES, ...SPECIES].map(async (item) => {
      const image = new Image();
      image.src = new URL(item.art + '.webp', file);
      await image.decode();
      images.set(item.art, image);
    }),
  );
}

function creature(c, a, t) {
  if (a.visibility <= 0) return;
  const image = images.get(SPECIES[a.id].art);
  const w = a.width,
    h = (w * image.height) / image.width;
  c.save();
  c.globalAlpha = a.visibility;
  c.translate(a.x, a.y);
  c.rotate(a.angle);
  const stretch = a.pose && a.id === 1 ? 1 + 0.09 * a.bob : 1;
  c.scale(Math.sign(a.turn) * (0.34 + 0.66 * Math.abs(a.turn)) * stretch, 1 / stretch);
  if (a.pose && (a.id === 4 || a.id === 5)) {
    const halo = c.createRadialGradient(0, 0, 3, 0, 0, w * 0.55);
    halo.addColorStop(0, a.id === 4 ? 'rgba(255,194,99,.25)' : 'rgba(156,218,254,.25)');
    halo.addColorStop(1, 'rgba(170,212,254,0)');
    c.fillStyle = halo;
    c.fillRect(-w / 2, -w / 2, w, w);
  }
  // Move adjacent strips together so that the fins ripple as the animal swims.
  const strips = 24;
  const amplitude = (a.pose ? 0.04 : 0.022) * h;
  for (let i = 0; i < strips; i++) {
    const u = i / strips;
    const wave = Math.sin(t * (a.pose ? 3.5 : 2.1) + u * 5 + a.id) * amplitude * (1 - u);
    const end = Math.min(image.width, ((i + 1) * image.width) / strips + 0.6);
    c.drawImage(
      image,
      u * image.width,
      0,
      end - u * image.width,
      image.height,
      (u - 0.5) * w,
      -h / 2 + wave,
      w / strips + 0.4,
      h * (1 + a.bob * 0.012),
    );
  }
  if (a.pose) {
    c.fillStyle = '#fff1b4';
    for (let n = 0; n < 7; n++) {
      const p = (t * 0.55 + n / 7) % 1;
      const x = Math.cos(n * 2.4) * w * (0.23 + p * 0.45),
        y = Math.sin(n * 2.4) * h * 0.34 - p * 17;
      c.globalAlpha = a.visibility * Math.sin(p * Math.PI) * 0.85;
      c.fillRect(x - 2, y, 5, 1);
      c.fillRect(x, y - 2, 1, 5);
    }
  }
  c.restore();
}

export function seascape(c, d) {
  const t = d.tick / HZ;
  const scene = images.get(SITES[d.site].art);
  const progress = clamp(d.tick / DURATION, 0, 1);
  const crop = scene.width * 0.92;
  const shift = (scene.width - crop) * (0.5 + 0.48 * Math.sin(t * 0.14));
  c.drawImage(scene, shift, (scene.height - crop) * (0.16 + 0.7 * progress), crop, crop, 0, 0, FIELD, FIELD);
  c.fillStyle = 'rgba(4,35,48,.19)';
  c.fillRect(0, 0, FIELD, FIELD);
  // Passing shoals, suspended plankton and the foreground move at different speeds.
  for (let n = 0; n < 18; n++) {
    const x = ((n * 9 + t * 10 + Math.sin(n) * 20) % 540) - 70;
    const y = 188 + Math.sin(t * 0.4 + n * 0.9) * 10 + Math.sin(n * 2.33) * 13;
    c.fillStyle = 'rgba(8,44,55,.48)';
    c.beginPath();
    c.ellipse(x, y, 3.4, 1.2, -0.13, 0, Math.PI * 2);
    c.fill();
    c.fillRect(x - 4.4, y - 1, 1.2, 2.2);
  }
  for (const a of animals(d)) creature(c, a, t);
  for (let n = 0; n < 56; n++) {
    const x = (n * 83.17 + Math.sin(t * 0.23 + n) * 8 + 410) % 410;
    const y = 407 - ((n * 47.7 + t * (2 + (n % 6))) % 412);
    c.fillStyle = 'rgba(231,252,221,' + (0.15 + 0.25 * (1 + Math.sin(n + t))) + ')';
    c.beginPath();
    c.arc(x, y, 0.55 + (n % 5) * 0.2, 0, Math.PI * 2);
    c.fill();
  }
  const vignette = c.createRadialGradient(195, 175, 64, 200, 200, 290);
  vignette.addColorStop(0, 'rgba(0,18,29,0)');
  vignette.addColorStop(1, 'rgba(0,15,24,.58)');
  c.fillStyle = vignette;
  c.fillRect(0, 0, 400, 400);
}

export function view(c, d) {
  seascape(c, d);
  const dt = (d.tick - d.ping) / HZ;
  if (dt < 1.65) {
    c.strokeStyle = 'rgba(190,255,219,' + (1 - dt / 1.65) * 0.7 + ')';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(200, 200, dt * 200 + 4, 0, Math.PI * 2);
    c.stroke();
  }
  c.save();
  c.translate(d.x, d.y);
  const locked = d.target >= 0,
    r = 32 - d.focus * 7;
  c.strokeStyle = '#071e27';
  c.lineWidth = 3.3;
  function corners() {
    const w = r * 1.34;
    c.beginPath();
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        c.moveTo(x * (w - 9), y * r);
        c.lineTo(x * w, y * r);
        c.lineTo(x * w, y * (r - 8));
      }
    c.stroke();
  }
  corners();
  c.strokeStyle = locked ? '#c7ff9c' : '#fff8df';
  c.lineWidth = 1.7;
  corners();
  c.beginPath();
  c.arc(0, 0, 2, 0, 2 * Math.PI);
  c.stroke();
  if (d.held) {
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * d.focus);
    c.stroke();
  }
  c.restore();
}

export function printPhoto(canvas, shot) {
  const c = canvas.getContext('2d');
  const w = Math.max(195, SPECIES[shot.id].width * 1.32);
  const h = (w * canvas.height) / canvas.width;
  const left = clamp(shot.x - w / 2, 0, 400 - w),
    top = clamp(shot.y - h / 2, 0, 400 - h);
  c.save();
  c.scale(canvas.width / w, canvas.height / h);
  c.translate(-left, -top);
  seascape(c, shot);
  c.restore();
}
