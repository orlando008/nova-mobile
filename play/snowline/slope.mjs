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
function rider(c, t, lean, air, spin, fall, ghost) {
  c.save();
  if (ghost) c.globalAlpha = 0.35;
  const turn = spin ? 1 - spin / spinTicks : 0;
  const face = Math.cos(turn * 2 * pi);
  c.rotate(fall ? Math.sin((fall * pi) / 43) * 1.39 : lean * 0.085 + air * 0.08);
  c.scale(0.54 + 0.46 * Math.abs(face), 1);
  c.save();
  c.rotate(-0.1 + lean * 0.24 + air * 0.18);
  c.lineCap = 'round';
  stroke(c, navy, 12, -40, -4, -29, 0, 33, 0, 44, -6);
  stroke(c, '#29618b', 5, -41, -6, -28, -2, 31, -2, 44, -8);
  stroke(c, orange, 7, 31, -2, 44, -8);
  c.restore();
  const bend = air * 12 + Math.abs(lean) * 6 + Math.sin(t * 12) * 0.7;
  const hip = lean * 12,
    shoulder = lean * 20;
  const waist = -35 + bend;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const boot = s * 19,
      knee = hip * 0.35 + s * 19 + 4;
    stroke(c, navy, 14, hip + s * 6, waist, knee, waist * 0.6, boot, -7 + lean * s * 4);
    stroke(c, '#214b71', 6, hip + s * 6 - 2, waist, knee - 2, waist * 0.6, boot - 2, -10 + lean * s * 4);
    stroke(c, cream, 4, boot - 4, -8 + lean * s * 4, boot + 4, -8 + lean * s * 4);
  }
  const y = waist - 31;
  for (const s of [-1, 1]) {
    const end = shoulder + s * (37 - air * 12),
      ey = y + 13 - lean * s * 15 + Math.sin(t * 5 + s) * 1.6 + air * 9;
    stroke(c, '#bd301d', 13, shoulder + s * 11, y + 4, shoulder + s * 24, y + 7 - lean * s * 7, end, ey);
    stroke(c, orange, 9, shoulder + s * 11, y + 2, shoulder + s * 24, y + 5 - lean * s * 7, end, ey - 2);
    stroke(c, navy, 10, end, ey, end + s * 5, ey + 3);
  }
  polygon(
    c,
    '#c5331c',
    hip - 17,
    waist + 4,
    shoulder - 17,
    y + 5,
    shoulder - 9,
    y - 4,
    shoulder + 13,
    y - 3,
    shoulder + 18,
    y + 8,
    hip + 16,
    waist + 3,
  );
  polygon(
    c,
    orange,
    hip - 13,
    waist,
    shoulder - 17,
    y + 5,
    shoulder - 9,
    y - 4,
    shoulder + 12,
    y - 3,
    shoulder + 15,
    y + 6,
    hip + 10,
    waist - 2,
  );
  stroke(c, cream, 5, shoulder - 14, y + 9, (hip + shoulder) / 2, y + 18, shoulder + 14, y + 9);
  oval(c, '#b42c18', shoulder, y, 14, 7);
  oval(c, '#ff6b29', shoulder - 1, y - 3, 13, 6);
  const head = shoulder + 3;
  oval(c, navy, head, y - 14, 12.5, 12.5);
  oval(c, '#285577', head - 3, y - 18, 8, 6, -0.28);
  stroke(c, '#456b85', 2.5, head - 11, y - 13, head + 10, y - 16);
  oval(c, gold, head + (face < 0 ? 0 : 8), y - 13, face < 0 ? 11 : 5, 5, -0.18);
  stroke(c, cream, 1.6, head + 5, y - 14, head + 8, y - 17);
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
    rider(c, clock, 0, other.h / 4, 0, 0, true);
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
  // Two fading tracks follow the actual line of the board.
  const recent = g.track.slice(-5);
  for (let j = 1; j < recent.length; j++) {
    const u = recent[j - 1],
      v = recent[j];
    if (u[2] || v[2] || u[0] / 10 < g.d - 7) continue;
    const b = project(u[0] / 10, u[1] / 100),
      a = project(v[0] / 10, v[1] / 100);
    stroke(c, p[2] + 'b0', a.k * 0.28, a.x, a.y, b.x, b.y);
  }
  oval(c, p[2] + 'bc', player.x + 4, base, scale * 2, scale * 0.38, 0.08);
  c.save();
  c.translate(player.x, base - alt * scale);
  c.scale(scale / 21, scale / 21);
  rider(c, clock, lean, alt / 4, g.spin, g.stun, false);
  c.restore();
  if (!alt) {
    for (let j = 0; j < 28 + Math.abs(lean) * 35; j++) {
      const t = (j * 0.618 + clock * 2.3) % 1;
      const dx = (Math.sin(j * 11.7) * 1.6 - lean * 2.3) * t;
      oval(
        c,
        '#ffffffbe',
        player.x + dx * scale,
        base + (t * t * 2.6 - Math.sin(j * 2.3) * t) * scale,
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
