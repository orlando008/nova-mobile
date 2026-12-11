import { COURSES, center, edge, ghostAt, height, spinTicks } from '../../carts/snowline/code.js';
const palettes = [
  ['#f7f8ee', '#c2dfec', '#93bbd4', '#255982', '#123957', '#fcfbef', '#1b669c'],
  ['#fff1df', '#e3d4e2', '#bdaccb', '#674e82', '#3d375c', '#ffe1c6', '#613e7a'],
  ['#b5d5e8', '#6e97bf', '#4b719a', '#204771', '#122746', '#90cee2', '#134d72'],
];
const navy = '#0c2640',
  orange = '#f64920',
  cream = '#fff5d8',
  gold = '#ffce41';
const pi = Math.PI;
function polygon(c, color, ...a) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  c.closePath();
  c.fill();
}
function stroke(c, color, width, ...a) {
  c.beginPath();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  c.stroke();
}
function oval(c, col, x, y, w, h, angle = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, 2 * pi);
  c.fill();
}
function pine(c, p) {
  c.fillStyle = p[4];
  c.fillRect(-0.15, -1.35, 0.3, 1.35);
  for (let j = 0; j < 4; j++) {
    const y = -0.55 - j * 0.87,
      r = 1.52 - j * 0.26;
    polygon(
      c,
      p[4],
      -r,
      y,
      0,
      y - 2.12,
      r,
      y - 0.1,
      0.41 * r,
      y - 0.24,
      0.1,
      y + 0.055,
      -0.4 * r,
      y - 0.21,
    );
    polygon(c, p[3], 0, y - 2.12, r, y - 0.1, 0.48 * r, y - 0.28, 0.16 * r, y - 0.14);
    polygon(
      c,
      p[5],
      -r * 0.88,
      y - 0.24,
      0,
      y - 2.12,
      0.55 * r,
      y - 0.8,
      0.13 * r,
      y - 1.01,
      -0.24 * r,
      y - 0.52,
      -0.28 * r,
      y - 0.79,
    );
  }
}
function rock(c, p) {
  polygon(c, p[3], -1.24, 0, -0.93, -0.79, -0.4, -1.09, 0.66, -0.93, 1.18, -0.1, 0.47, 0.09);
  polygon(c, p[4], -0.2, -0.55, 0.66, -0.93, 1.18, -0.1, 0.25, 0.08);
  polygon(
    c,
    p[5],
    -1.07,
    -0.49,
    -0.63,
    -1.03,
    -0.21,
    -1.21,
    0.69,
    -1.02,
    1,
    -0.53,
    0.25,
    -0.58,
    -0.34,
    -0.35,
  );
}
function gate(c, width, index, lit) {
  const col = index % 2 ? '#1563c9' : '#f03623';
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.translate(width, 0);
    stroke(c, navy, 0.105, 0, 0.03, 0.045, -3.9);
    stroke(c, cream, 0.125, 0.02, -0.65, 0.02, -1.1);
    polygon(c, col, 0, -3.92, 1.36, -3.78, 1.24, -2.08, 0, -2.25);
    polygon(c, cream, 0, -3.51, 0.64, -3.15, 1.32, -3.47, 1.29, -3.1, 0.64, -2.78, 0, -3.14);
    if (lit) oval(c, '#fff7bd', 0.03, -4.02, 0.145, 0.145);
    c.restore();
  }
}
// The deck, bindings and joints share a local frame. Forward points toward the nose.
const depth = 0.66;
function board(c, yaw) {
  c.save();
  c.scale(1, depth);
  c.rotate(yaw);
  c.beginPath();
  c.moveTo(-10, -40);
  c.bezierCurveTo(-10, -56, 10, -56, 10, -40);
  c.quadraticCurveTo(7, 0, 10, 40);
  c.bezierCurveTo(10, 55, -10, 55, -10, 40);
  c.quadraticCurveTo(-7, 0, -10, -40);
  c.fillStyle = '#2b6896';
  c.fill();
  c.strokeStyle = navy;
  c.lineWidth = 3;
  c.stroke();
  c.clip();
  c.fillStyle = '#72c6df';
  c.fillRect(-10, -52, 4, 104);
  for (const s of [-1, 1]) {
    polygon(c, orange, -10, s * 32, 10, s * 39, 10, s * 52, -10, s * 52);
    polygon(c, cream, -10, s * 27, 10, s * 34, 10, s * 38, -10, s * 31);
  }
  c.restore();
}
function rider(c, t, yaw, lean, air, spin, fall, ghost) {
  c.save();
  if (ghost) c.globalAlpha = 0.35;
  if (fall) c.rotate(Math.sin((fall * pi) / 43) * 1.39);
  const rotation = yaw + (spin ? (1 - spin / spinTicks) * 2 * pi : 0);
  const sin = Math.sin(rotation), cos = Math.cos(rotation);
  const joint = (across, forward, up) => [
    across * cos + forward * sin + lean * up * 0.32,
    depth * (across * sin - forward * cos) - up,
  ];
  const crouch = air * 10 + Math.abs(lean) * 5 + Math.sin(t * 12) * 0.7;
  const waist = 32 - crouch;
  const [hx, hy] = joint(-7, 0, waist);
  const [sx, sy] = joint(0, 5, waist + 26 - air * 4);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  board(c, rotation);
  // Far leg first. Boots stay across the board while the knees flex toward the toes.
  const far = cos >= 0 ? 1 : -1;
  for (const s of [far, -far]) {
    const hip = joint(-7, s * 6, waist);
    const knee = joint(8 + s * 3 + crouch * 0.45, s * 16, waist * 0.61);
    const ankle = joint(-2, s * 18, 6);
    stroke(c, navy, 14, ...hip, ...knee, ...ankle);
    stroke(c, s === far ? '#1c4162' : '#2a5478', 7, ...hip, ...knee, ...ankle);
    stroke(c, navy, 9, ...joint(-6, s * 17, 4), ...joint(8, s * 21, 4));
    stroke(c, cream, 3.5, ...joint(-5, s * 17, 7), ...joint(3, s * 19, 7));
  }
  // Open the shoulders toward the descent, trailing one arm behind the hips.
  function arm(s) {
    const reach = 1 - air * 0.38;
    const h = waist + 25 - air * 4;
    const top = joint(-s * 9, 5 + s * 6, h);
    const elbow = joint(-s * 24 * reach, 5 + s * 14 * reach, h - 11 - s * lean * 8);
    const hand = joint(
      (s > 0 ? -33 : 30) * reach,
      4 + s * 27 * reach,
      h - 19 - s * lean * 11 + Math.sin(t * 5 + s),
    );
    stroke(c, '#b82d1c', 13, ...top, ...elbow, ...hand);
    stroke(c, orange, 9, top[0], top[1] - 2, elbow[0], elbow[1] - 2, hand[0], hand[1] - 2);
    oval(c, navy, ...hand, 6, 6.5);
  }
  const back = Math.cos(rotation + 0.65);
  const frontArm = Math.cos(rotation - 0.78) > 0 ? -1 : 1;
  arm(-frontArm);
  const width = 12 + 5 * Math.abs(back);
  polygon(c, '#ba301d', hx - 14, hy + 5, sx - width, sy + 5, sx - 9, sy - 5,
    sx + 10, sy - 4, sx + width, sy + 4, hx + 14, hy + 5);
  polygon(c, orange, hx - 12, hy, sx - width, sy + 5, sx - 9, sy - 5,
    sx + 10, sy - 4, sx + width - 2, sy + 5, hx + 9, hy);
  if (back > 0) {
    stroke(c, cream, 4.5, sx - width + 3, sy + 8, (hx + sx) / 2, sy + 16, sx + width - 3, sy + 8);
  } else {
    stroke(c, '#be331b', 3, sx, sy, hx, hy + 1);
  }
  arm(frontArm);
  oval(c, '#b42c18', sx, sy, 13, 7);
  oval(c, '#ff742d', sx - 1, sy - 3, 12, 6);
  const [x, y] = joint(3, 8, waist + 39 - air * 4);
  oval(c, navy, x, y, 12.5, 12.5);
  oval(c, '#285577', x - 3, y - 4, 8, 6, -0.28);
  stroke(c, '#527796', 2.5, x - 11, y + 1, x + 11, y + 1);
  const look = rotation + 0.36;
  const lens = x + 8.5 * Math.sin(look);
  oval(c, gold, lens, y + 1, 4 + Math.max(0, -Math.cos(look)) ** 2 * 6, 5, -0.18);
  stroke(c, cream, 1.6, lens - 2, y, lens + 1, y - 3);
  c.restore();
}
export function drawScene(canvas, atlas, g, ghost, clock) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    ratio = Math.min(2, devicePixelRatio || 1);
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const c = canvas.getContext('2d', { alpha: false });
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  const p = palettes[g.id],
    course = COURSES[g.id];
  const horizon = h * 0.302,
    base = h * 0.79,
    scale = Math.min(w / 17, h / 20);
  const origin = center(g.d, g.id) + g.x * 0.76;
  const lean = g.vx / 12.5;
  const shake = g.stun > 32 ? Math.sin(g.stun * 4) * 2 : 0;
  function project(d, x) {
    const q = 12 / (12 + d - g.d);
    return {
      x: w / 2 + shake + (center(d, g.id) + x - origin) * q * scale,
      y: horizon + (base - horizon) * q,
      k: scale * q,
    };
  }
  // Match the projected line of travel, including bends and camera perspective.
  function heading(d, x, drift) {
    const a = project(d, x), b = project(d + 1, x + drift);
    return Math.atan2(depth * (b.x - a.x), a.y - b.y);
  }
  const sh = atlas.naturalHeight / 3,
    skyH = horizon + h * 0.054,
    skyW = Math.max(w * 1.2, skyH * 3);
  c.drawImage(
    atlas,
    0,
    sh * g.id + 3,
    atlas.naturalWidth,
    sh - 6,
    (w - skyW) / 2 - origin * w * 0.006,
    0,
    skyW,
    skyH,
  );
  const grad = c.createLinearGradient(0, horizon, 0, h);
  grad.addColorStop(0, p[2]);
  grad.addColorStop(0.32, p[1]);
  grad.addColorStop(1, p[0]);
  c.fillStyle = grad;
  c.fillRect(0, horizon + h * 0.048, w, h);
  const fade = c.createLinearGradient(0, horizon, 0, skyH);
  fade.addColorStop(0, p[2] + '00');
  fade.addColorStop(1, p[2]);
  c.fillStyle = fade;
  c.fillRect(0, horizon, w, skyH - horizon + 1);
  // Each strip is projected on the same curve as the collision line.
  const lines = [];
  for (let d = Math.floor(g.d) - 5; d < g.d + 156; d += d < g.d + 24 ? 1 : 3) lines.push(project(d, 0));
  function ribbon(x0, x1, color) {
    c.beginPath();
    for (const a of lines) c.lineTo(a.x + a.k * x0, a.y);
    for (let i = lines.length - 1; i >= 0; i--) {
      const a = lines[i];
      c.lineTo(a.x + a.k * x1, a.y);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  ribbon(-edge, edge, p[0] + 'a0');
  for (const s of [-1, 1]) {
    ribbon(s * 9.15, s * 10.1, p[1]);
    ribbon(s * 9.25, s * 9.34, p[2]);
    for (let j = 1; j < 13; j++) ribbon(s * (j * 0.7 + 0.09), s * (j * 0.7 + 0.12), p[2] + '42');
  }
  for (let i = 0; i < 70; i++) {
    const d = g.d - 3 + ((i * 27.4 - (g.d % 60) + 60) % 60);
    const a = project(d, Math.sin(i * 117) * 11.6);
    stroke(c, p[2] + '77', Math.max(0.5, a.k * 0.026), a.x, a.y, a.x + 0.13 * a.k, a.y + 0.23 * a.k);
  }
  const other = ghostAt(ghost, g.tick);
  let ghostDrawn = false;
  function paintGhost() {
    ghostDrawn = true;
    if (!other || other.d < g.d - 3 || other.d > g.d + 100) return;
    const a = project(other.d, other.x);
    c.save();
    c.translate(a.x, a.y - other.h * a.k);
    c.scale(a.k / 21, a.k / 21);
    const next = ghostAt(ghost, g.tick + 1);
    const drift = next && next.d > other.d ? (next.x - other.x) / (next.d - other.d) : 0;
    rider(c, clock, heading(other.d, other.x, drift), 0, other.h / 4, 0, 0, true);
    c.restore();
  }
  for (let i = g.objects.length - 1; i >= 0; i--) {
    const o = g.objects[i],
      z = o.d - g.d;
    if (z > 137) continue;
    if (z < -5) break;
    if (other && !ghostDrawn && o.d < other.d) paintGhost();
    const a = project(o.d, o.x);
    if (o.kind !== 'finish' && o.kind !== 'gate' && (a.x < -a.k * 5 || a.x > w + a.k * 5)) continue;
    c.save();
    c.translate(a.x, a.y);
    c.scale(a.k, a.k);
    if (z > 85) c.globalAlpha = Math.max(0.12, (140 - z) / 55);
    if (o.kind === 'fir' || o.kind === 'pine' || o.kind === 'rock') {
      const v = o.size || 1;
      c.scale(v, v);
      polygon(c, p[2] + 'ac', -1, 0, 0.64, -0.18, 3.85, 0.5, 2.5, 0.63);
      if (o.kind === 'rock') rock(c, p);
      else pine(c, p);
    } else if (o.kind === 'gate') {
      c.fillStyle = o.ramp ? '#ffbb3959' : '#2496cc45';
      c.fillRect(-course.width, -0.075, course.width * 2, 0.15);
      gate(c, course.width, o.index, g.id === 2);
    } else if (o.kind === 'ramp') {
      polygon(c, p[2], -2.75, 0, -2.75, -1.55, 2.75, -1.55, 2.75, 0);
      polygon(c, orange, -2.75, -1.55, 2.75, -1.55, 2.75, -1.18, -2.75, -1.18);
      for (const x of [-1.6, 0, 1.6]) stroke(c, cream, 0.18, x - 0.52, -0.26, x, -0.94, x + 0.52, -0.26);
    } else if (o.kind === 'finish') {
      for (const s of [-1, 1]) stroke(c, navy, 0.3, 10 * s, 0, 10 * s, -5.6);
      c.fillStyle = navy;
      c.fillRect(-10, -5.6, 20, 1.7);
      c.fillStyle = cream;
      c.textAlign = 'center';
      c.font = 'italic 900 1.3px sans-serif';
      c.fillText('FINISH', 0, -4.28);
      for (let j = -20; j < 20; j++) {
        c.fillStyle = j % 2 ? navy : cream;
        c.fillRect(j * 0.5, 0, 0.51, 0.27);
      }
    }
    c.restore();
  }
  if (!ghostDrawn) paintGhost();
  const player = project(g.d, g.x),
    alt = height(g);
  const yaw = heading(g.d, g.x, g.vx / g.speed);
  const recent = g.track.slice(-5);
  for (let j = 1; j < recent.length; j++) {
    const u = recent[j - 1],
      v = recent[j];
    if (u[2] || v[2] || u[0] / 10 < g.d - 7) continue;
    const b = project(u[0] / 10, u[1] / 100),
      a = project(v[0] / 10, v[1] / 100);
    stroke(c, p[2] + 'b0', a.k * 0.28, a.x, a.y, b.x, b.y);
  }
  const tailX = -Math.sin(yaw) * scale * 2;
  const tailY = Math.cos(yaw) * depth * scale * 2;
  oval(c, p[2] + 'bc', player.x + 3, base, Math.hypot(tailX, tailY) * 1.23,
    scale * 0.59, Math.atan2(tailY, tailX));
  c.save();
  c.translate(player.x, base - alt * scale);
  c.scale(scale / 21, scale / 21);
  rider(c, clock, yaw, lean, alt / 4, g.spin, g.stun, false);
  c.restore();
  if (!alt) {
    for (let j = 0; j < 28 + Math.abs(lean) * 35; j++) {
      const t = (j * 0.618 + clock * 2.3) % 1;
      const dx = (Math.sin(j * 11.7) * 1.6 - lean * 2.3) * t;
      oval(
        c,
        '#ffffffbe',
        player.x + tailX + dx * scale,
        base + tailY + (t * t * 2.6 - Math.sin(j * 2.3) * t) * scale,
        0.45 + t * 2,
        0.6 + 1.6 * t,
      );
    }
  }
  if (g.id !== 1)
    for (let i = 0; i < (g.id === 2 ? 72 : 24); i++) {
      oval(
        c,
        '#ffffffa0',
        ((Math.sin(i * 3.9) + 1) * w * 0.5 + clock * ((i % 9) + 1)) % w,
        (i * 79 + clock * (20 + (i % 11) * 4)) % h,
        (i % 3) * 0.45 + 0.4,
        (i % 3) * 0.55 + 0.55,
      );
    }
}
