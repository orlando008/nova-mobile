import {
  SPECIES,
  TANKS,
  TILL,
  DOCK,
  ROPE,
  KELP_DOCK,
  BOARD,
  star,
  fishList,
  porterPosition,
  sum,
} from '../../carts/sunbeam-aquarium/code.js';
import { modelList } from './render.mjs';
const ivory = '#fff0cc',
  teal = '#267c72',
  wood = '#bb754a',
  orange = '#ec7446',
  ink = '#253f47',
  gold = '#f7c554',
  foam = '#a5eee0';
const sin = Math.sin,
  cos = Math.cos;
function parts(m, x, y, z, a = 0, k = 1) {
  const make =
    (kind) =>
    (u, v, w, sx, sy, sz, color, turn = 0, tilt = 0, alpha = 1) => {
      m[kind](
        x + k * (u * cos(a) - w * sin(a)),
        y + k * v,
        z + k * (u * sin(a) + w * cos(a)),
        k * sx,
        k * sy,
        k * sz,
        color,
        a + turn,
        tilt,
        alpha,
      );
    };
  return { ball: make('ball'), box: make('box'), tube: make('tube'), cone: make('cone') };
}
function shadow(m, x, y, z, w, d, color = '#c59464') {
  m.ball(x, y, z, w, 0.025, d, color);
}
function fish(m, x, y, z, type, a, k, t) {
  const p = parts(m, x, y, z, a, k),
    tail = sin(t * 6) * 0.12;
  const col = SPECIES[type].color;
  if (type === 3) {
    p.ball(-0.04, -0.01, 0, 0.32, 0.64, 0.29, col, 0, 0.18);
    p.ball(0.02, 0.31, 0, 0.28, 0.46, 0.25, col, 0, -0.31);
    p.ball(0.12, 0.48, 0, 0.37, 0.31, 0.28, col, 0, -0.23);
    p.ball(0.34, 0.44, 0, 0.35, 0.105, 0.15, '#fbd373', 0, -0.1);
    p.cone(0.04, 0.69, 0, 0.18, 0.23, 0.18, '#e29241', 0, 0.22);
    for (let j = 0; j < 4; j++) p.cone(-0.18, 0.13 - j * 0.1, 0, 0.11, 0.105, 0.14, '#e99845', 0, 0.67);
    for (let j = 0; j < 10; j++) {
      const a = j * 0.49;
      const r = 0.21 - j * 0.012;
      p.ball(
        0.1 - r * cos(a),
        -0.29 - r * sin(a),
        0,
        0.13 - j * 0.006,
        0.14 - j * 0.006,
        0.14 - j * 0.006,
        col,
      );
    }
    for (const side of [-1, 1]) {
      p.ball(0.18, 0.51, side * 0.125, 0.088, 0.091, 0.04, ink);
      p.ball(0.197, 0.53, side * 0.14, 0.027, 0.03, 0.016, ivory);
      p.ball(-0.17, 0.07, side * 0.1, 0.22, 0.22, 0.05, '#efd685', side * 0.3, -0.45);
    }
    return;
  }
  if (type === 4) {
    p.ball(0.02, 0.02, 0, 1.65, 0.45, 0.52, col);
    p.ball(0.18, -0.065, 0, 1.35, 0.31, 0.48, '#c9d6c1');
    p.ball(-0.8, 0.02, tail, 0.58, 0.21, 0.25, col, tail);
    p.ball(-1.06, 0.15, tail, 0.17, 0.58, 0.11, col, 0, -0.46);
    p.ball(-1.03, -0.11, tail, 0.16, 0.32, 0.1, col, 0, 0.58);
    p.cone(-0.15, 0.36, 0, 0.37, 0.48, 0.13, col, 0, 0.3);
    for (const side of [-1, 1]) {
      p.ball(0.09, -0.07, side * 0.31, 0.51, 0.09, 0.28, col, side * 0.54);
      p.ball(0.62, 0.08, side * 0.16, 0.083, 0.069, 0.05, ink);
      for (let j = 0; j < 3; j++)
        p.ball(0.37 - j * 0.06, -0.015, side * 0.24, 0.019, 0.12, 0.023, '#536e6d', 0, 0.15);
    }
    for (let j = 0; j < 5; j++) {
      const u = -0.57 + j * 0.24;
      p.ball(
        u,
        0.185 - Math.abs(u) * 0.06,
        0,
        0.097,
        0.096,
        0.37 * (1 - Math.abs(u) * 0.55),
        '#53645d',
        j % 2 ? 0.2 : -0.23,
      );
    }
    return;
  }
  if (type === 2) {
    p.ball(0, 0, 0, 1.02, 0.27, 0.94, col);
    for (const sign of [-1, 1]) {
      p.ball(-0.13, -0.02, sign * 0.44, 0.65, 0.12, 0.71, col, sign * 0.48, sign * 0.1);
      p.ball(0.26, 0.13, sign * 0.17, 0.11, 0.1, 0.11, ink);
      for (let j = 0; j < 4; j++)
        p.ball(-0.28 + j * 0.14, 0.125, sign * (0.1 + (j % 2) * 0.14), 0.067, 0.029, 0.062, ivory);
    }
    p.ball(-0.8, -0.01, tail, 0.98, 0.075, 0.09, '#67749d', tail);
    return;
  }
  p.ball(-0.54, 0, tail, 0.38, 0.5, 0.13, col, tail * 2, -0.18);
  p.ball(0, 0, 0, 1.04, type === 1 ? 0.85 : 0.6, 0.45, col);
  if (type === 0) {
    for (const u of [-0.28, 0.2]) {
      const r = Math.sqrt(1 - (u / 0.54) ** 2);
      p.ball(u, 0, 0, 0.2, 0.62 * r, 0.467 * r, ink);
      p.ball(u + 0.015, 0, 0, 0.14, 0.637 * r, 0.479 * r, ivory);
    }
  } else {
    p.ball(0.23, 0.05, 0, 0.13, 0.7, 0.404, '#344954', 0, 0.13);
    p.ball(-0.1, 0.29, 0, 0.55, 0.32, 0.1, '#f9d953', 0, 0.24);
  }
  p.ball(-0.1, 0.26, 0, 0.42, 0.17, 0.16, col, 0, 0.12);
  for (const side of [-1, 1]) {
    p.ball(0.33, 0.08, side * 0.167, 0.145, 0.145, 0.068, ivory);
    p.ball(0.35, 0.085, side * 0.195, 0.103, 0.108, 0.041, ink);
    p.ball(0.372, 0.107, side * 0.209, 0.033, 0.034, 0.022, '#ffffff');
    p.ball(-0.02, -0.08, side * 0.22, 0.29, 0.19, 0.13, col, side * 0.42, -0.3);
  }
}
function person(m, x, y, z, a, t, look, swim = false, bag = 0, move = true, staff = null) {
  const p = parts(m, x, y, z, a, look === -1 ? 1 : 0.86);
  const hero = look === -1,
    skin = ['#bb7954', '#e1a478', '#885b47', '#f0bc8b', '#ba8761'][(look + 5) % 5];
  const shirt = staff
    ? ivory
    : hero
      ? teal
      : ['#ed8a76', '#81abbf', '#bd9ec7', '#e9b851', '#79b399'][look % 5];
  const stride = move ? sin(t * 8) * 0.18 : 0;
  p.ball(0, 0.79, 0, 0.62, 0.77, 0.58, shirt);
  for (const s of [-1, 1]) {
    p.ball(stride * s, 0.3, s * 0.15, 0.24, 0.5, 0.23, hero ? '#376c69' : '#4f787c', 0, stride * s);
    p.ball(0.055 + stride * s, 0.105, s * 0.15, swim ? 0.57 : 0.33, 0.18, 0.24, swim ? gold : '#76503f');
    p.ball(-stride * s, 0.78, s * 0.29, 0.21, 0.48, 0.18, skin, 0, -stride * s);
  }
  p.ball(0.01, 1.4, 0, 0.59, 0.62, 0.58, skin);
  p.ball(0.295, 1.36, 0, 0.15, 0.14, 0.15, skin);
  if (hero) {
    p.ball(0, 1.65, 0, 0.68, 0.31, 0.66, gold);
    p.ball(0.2, 1.57, 0, 0.53, 0.09, 0.63, gold);
    p.box(-0.03, 0.96, 0, 0.48, 0.1, 0.55, ivory);
    p.box(-0.24, 0.73, 0, 0.28, 0.53, 0.48, swim ? gold : '#bd7648');
    if (swim) {
      p.ball(0.25, 1.43, 0, 0.2, 0.28, 0.54, ink);
      p.ball(0.32, 1.45, 0, 0.12, 0.18, 0.46, '#79ddd8');
      // The keeper carries a shallow, open-mouthed hand net beside the air tank.
      p.ball(0.29, 0.73, 0.31, 0.8, 0.067, 0.067, wood, 0, 0.08);
      for (let j = 0; j < 12; j++) {
        const turn = (j * Math.PI) / 6;
        p.box(
          0.84 + 0.24 * cos(turn),
          0.77,
          0.31 + 0.23 * sin(turn),
          0.14,
          0.057,
          0.049,
          ivory,
          turn + Math.PI / 2,
        );
      }
      p.ball(0.84, 0.65, 0.31, 0.46, 0.28, 0.43, '#9fe7da', 0, 0, 0.4);
    } else
      for (let i = 0; i < Math.min(4, bag); i++)
        p.ball(-0.28, 0.97 + i * 0.12, 0, 0.33, 0.2, 0.29, i % 2 ? gold : orange);
  } else {
    p.ball(
      -0.07,
      1.57,
      0,
      0.58,
      0.35,
      0.6,
      ['#715141', '#483e36', '#885a41', '#61504b', '#875640'][look % 5],
    );
  }
  if (staff) {
    const cashier = staff === 'cashier',
      apron = cashier ? teal : '#5f83a2';
    p.box(0.23, 0.76, 0, 0.13, 0.55, 0.44, apron);
    for (const side of [-1, 1]) p.box(0.2, 1.03, side * 0.15, 0.12, 0.23, 0.085, apron);
    if (cashier) {
      p.ball(-0.22, 1.74, 0, 0.35, 0.36, 0.36, '#513829');
      p.tube(0, 1.6, 0, 0.65, 0.1, 0.64, orange);
      p.ball(0.2, 1.59, 0, 0.56, 0.068, 0.59, orange);
      for (const side of [-1, 1]) {
        p.ball(0.25, 1.45, side * 0.16, 0.092, 0.16, 0.15, gold);
        p.ball(0.28, 1.45, side * 0.161, 0.088, 0.108, 0.108, '#70594b');
      }
    } else {
      p.ball(-0.02, 1.67, 0, 0.65, 0.37, 0.63, teal);
      p.tube(0, 1.59, 0, 0.65, 0.14, 0.64, '#438b7e');
    }
  }
  if (!swim) for (const s of [-1, 1]) p.ball(0.235, 1.45, s * 0.158, 0.061, 0.08, 0.058, ink);
  if (!hero && bag) p.ball(0.13, 0.54, 0.46, 0.34, 0.4, 0.3, '#9ce1d2');
}
function coral(m, x, y, z, k, col) {
  const p = parts(m, x, y, z, 0, k);
  p.ball(0, 0.35, 0, 0.19, 0.79, 0.19, col, 0, 0.09);
  for (const [u, v, h, r] of [
    [-0.2, 0.4, 0.62, 0.55],
    [0.2, 0.5, 0.66, -0.64],
    [-0.34, 0.65, 0.42, 0.14],
    [0.36, 0.77, 0.42, -0.08],
  ]) {
    p.ball(u, v, 0, 0.14, h, 0.15, col, 0, r);
  }
}
function weed(m, x, y, z, k) {
  for (let i = -1; i < 2; i++)
    m.ball(
      x + i * 0.19 * k,
      y + (0.4 - Math.abs(i) * 0.07) * k,
      z + i * 0.065,
      k * 0.15,
      k * (0.9 - 0.2 * Math.abs(i)),
      k * 0.12,
      i === 0 ? '#478f65' : '#78ac59',
      0,
      -i * 0.35,
    );
}
function palm(m, x, y, z, k) {
  const p = parts(m, x, y, z, 0.2, k);
  p.tube(0, 1.48, 0, 0.32, 3, 0.33, '#ae8059', 0, -0.07);
  for (let i = 0; i < 5; i++) p.tube(0.016 * i, 0.32 + i * 0.5, 0, 0.34, 0.075, 0.34, '#c79868', 0, -0.07);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    p.ball(
      0.13 + 0.78 * cos(a),
      2.99 + 0.1 * (i % 2),
      0.78 * sin(a),
      1.89,
      0.19,
      0.5,
      i % 2 ? '#6dae72' : '#388e73',
      a,
      -0.25,
    );
  }
  p.ball(0.12, 3.03, 0, 0.39, 0.42, 0.37, '#8e7351');
}
function ring(m, x, y, z, r, col) {
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    m.box(x + r * cos(a), y, z + r * sin(a), r * 0.405, 0.035, 0.065, col, a + Math.PI / 2);
  }
}
function tank(m, i, g, t) {
  const x = TANKS[i].x,
    z = -3.34,
    k = i === 2 ? 1.09 : 1;
  const col = SPECIES[i].color;
  if (i >= g.exhibits) {
    m.box(x, 0.06, z, 3.76, 0.13, 2.47, '#d3ac83');
    for (const u of [-1.55, 1.55])
      for (const w of [-0.92, 0.92]) {
        m.tube(x + u, 0.25, z + w, 0.14, 0.48, 0.14, ivory);
        m.tube(x + u, 0.38, z + w, 0.15, 0.06, 0.15, orange);
      }
    for (let j = 0; j < 3; j++)
      m.box(x - 0.43 + j * 0.42, 0.22, z + 0.06, 0.35, 0.33, 0.72, j % 2 ? '#dbad71' : '#c18f61', j * 0.12);
    return;
  }
  m.box(x, 0.2, z, 4.0, 0.38, 2.62, '#c18e67');
  m.box(x, 0.45, z, 3.89, 0.16, 2.58, ivory);
  m.box(x, 0.59, z, 3.7, 0.16, 2.4, '#e8cca0');
  m.box(x, 0.72, z - 1.03, 3.66, 0.48, 0.13, '#76c3b2');
  for (let j = 0; j < 5; j++) {
    const u = (j - 2) * 0.62,
      w = ((j % 2) - 0.5) * 0.65;
    m.ball(x + u, 0.72, z + w, 0.44, 0.27, 0.42, j % 2 ? '#caa687' : '#e4b999');
    if (j % 2 === 0) weed(m, x + u, 0.71, z + w, 0.69);
  }
  if (i >= 3) kelpStalk(m, x - 1.22, 0.69, z - 0.26, 1.12, t, 2);
  else coral(m, x - 1.05, 0.69, z + 0.12, 0.82, orange);
  const n = 1 + Math.min(4, g.stock[i]);
  for (let j = 0; j < n; j++) {
    const phase = t * (0.55 + j * 0.035) + i + j * 1.9;
    fish(
      m,
      x + sin(phase) * 1.18,
      1.28 + 0.17 * sin(phase * 1.4 + j),
      z + cos(phase) * 0.54,
      i,
      Math.atan2(-0.54 * sin(phase), 1.18 * cos(phase)),
      (0.8 - j * 0.038) * k,
      t + j,
    );
  }
  for (let j = 0; j < 4; j++) {
    const u = (t * 0.3 + j * 0.25) % 1;
    m.ball(
      x + 1.42 + 0.07 * sin(u * 9),
      0.75 + 1.48 * u,
      z + 0.25,
      0.07 + u * 0.09,
      0.07 + u * 0.09,
      0.07 + u * 0.09,
      '#c4f3e4',
    );
  }
  m.box(x, 1.48, z, 3.72, 1.63, 2.38, '#58dcd6', 0, 0, 0.105);
  for (const u of [-1.85, 1.85])
    for (const w of [-1.18, 1.18]) m.box(x + u, 1.48, z + w, 0.068, 1.72, 0.068, '#8dd9c8');
  for (const w of [-1.18, 1.18]) m.box(x, 2.33, z + w, 3.8, 0.09, 0.1, '#c5f1de');
  for (const u of [-1.85, 1.85]) m.box(x + u, 2.33, z, 0.1, 0.09, 2.4, '#c5f1de');
  m.box(x, 0.42, z + 1.33, 0.92, 0.28, 0.08, teal);
  m.ball(x, 0.43, z + 1.39, 0.29, 0.13, 0.04, col);
}
function booth(m) {
  const x = -5.7,
    z = 3.86;
  m.box(x, 0.47, z, 2.12, 0.95, 1.2, '#ef9261');
  m.box(x, 0.98, z, 2.35, 0.14, 1.37, ivory);
  for (const u of [-0.94, 0.94]) m.tube(x + u, 1.62, z + 0.2, 0.1, 1.45, 0.1, '#875a42');
  for (let j = 0; j < 7; j++) {
    const c = j % 2 ? ivory : orange;
    m.box(x + (j - 3) * 0.34, 2.35, z, 0.345, 0.14, 1.62, c);
    m.ball(x + (j - 3) * 0.34, 2.23, z + 0.75, 0.345, 0.35, 0.14, c);
  }
  m.box(x + 0.39, 1.18, z, 0.5, 0.32, 0.37, teal);
}
function pierCrew(m, g, t) {
  const c = g.crew;
  if (c.cashier) {
    shadow(m, -4.52, 0.071, 3.44, 0.72, 0.44);
    person(m, -4.52, 0.075, 3.44, 1.87, t, 2, false, 0, false, 'cashier');
  }
  if (!c.porter) return;
  for (const [d, dock] of [DOCK, KELP_DOCK].entries()) {
    if (d === 1 && g.exhibits < 4) continue;
    const volume = sum(c.crates[d]) + (c.trip?.dock === d && g.tick < c.trip.pickup ? c.trip.count : 0);
    const x = dock.x - 0.85,
      z = dock.z + 1.1;
    for (let i = 0; i < Math.min(3, Math.ceil(volume / 3)); i++) {
      const y = 0.29 + i * 0.34;
      m.box(x, y, z, 0.74, 0.35, 0.53, wood);
      m.box(x - 0.24, y, z, 0.08, 0.37, 0.55, ivory);
      m.box(x + 0.24, y, z, 0.08, 0.37, 0.55, ivory);
      m.box(x, y + 0.18, z, 0.57, 0.04, 0.4, '#7ecdb9');
    }
  }
  const { x, z, angle, load } = porterPosition(g);
  const laneZ = z + 0.56;
  shadow(m, x, 0.073, laneZ, 0.85, 0.53);
  person(m, x, 0.08, laneZ, angle, t, 0, false, 0, !!c.trip, 'porter');
  const cart = parts(m, x, 0.08, laneZ, angle);
  for (const side of [-1, 1]) {
    for (const u of [0.55, 1.1]) cart.ball(u, 0.14, 0.27 * side, 0.25, 0.25, 0.11, ink);
    cart.box(0.45, 0.6, 0.24 * side, 0.63, 0.059, 0.06, teal, 0, -0.26);
  }
  cart.box(0.83, 0.33, 0, 0.9, 0.15, 0.68, teal);
  cart.box(0.83, 0.5, 0, 0.8, 0.24, 0.58, wood);
  cart.box(0.83, 0.63, 0, 0.72, 0.045, 0.5, load ? '#83c9be' : '#907151');
  for (let i = 0; i < load; i++) {
    const u = 0.59 + i * 0.21;
    fish(m, x + u * cos(angle), 0.77, laneZ + u * sin(angle), c.trip.type, angle + 1.4, 0.25, t + i);
  }
}
function pier(m, g, t) {
  m.box(0, -0.62, 0, 90, 0.16, 90, '#59c9c4', 0, 0, 1, 1);
  m.box(0, -0.2, 0.1, 15.9, 0.38, 10.7, '#b37b59');
  for (let i = 0; i < 24; i++)
    m.box(0, 0.005, -4.98 + i * 0.442, 15.9, 0.09, 0.431, ['#f1cca0', '#edc594', '#f4cf9d'][i % 3]);
  const east = star(g);
  if (east) {
    m.box(12.58, -0.2, 0.1, 9.28, 0.38, 10.7, '#916f52');
    for (let j = 0; j < 24; j++)
      m.box(12.58, 0.005, -4.98 + j * 0.442, 9.28, 0.09, 0.431, j % 2 ? '#dfbc8e' : '#edcda0');
  }
  // The software painter draws the entire pier foundation before the exhibits standing on it.
  for (const part of m.items) part.floor = true;
  for (let x = -7.5; x <= 7.6; x += 2.5) {
    m.tube(x, -0.27, 5.28, 0.24, 1.6, 0.24, wood);
    m.tube(x, 0.47, -5.05, 0.14, 0.9, 0.14, teal);
  }
  m.box(0, 0.77, -5.05, 15.2, 0.12, 0.11, ivory);
  if (east) {
    for (const x of [8.1, 11.7, 15.3, 17]) {
      m.tube(x, 0.4, -5.04, 0.17, 0.85, 0.17, teal);
      m.tube(x, -0.22, 5.22, 0.23, 1.2, 0.23, wood);
    }
    m.box(12.48, 0.77, -5.05, 9.42, 0.12, 0.11, ivory);
    ring(m, KELP_DOCK.x, 0.074, KELP_DOCK.z, 0.89, '#d4f5b2');
    for (const u of [-0.53, 0.53]) m.tube(KELP_DOCK.x + u, 0.48, 4.91, 0.13, 0.98, 0.13, teal);
    for (let j = 0; j < 3; j++)
      m.box(KELP_DOCK.x, -0.12 + j * 0.19, 5.23 - j * 0.11, 1.17, 0.09, 0.2, ivory);
    const x = BOARD.x,
      z = 3.68;
    m.box(x, 0.53, z, 1.75, 0.99, 1.05, '#487d70');
    m.box(x, 1.05, z, 1.93, 0.13, 1.18, ivory);
    for (const u of [-0.75, 0.75]) m.tube(x + u, 1.58, z - 0.35, 0.09, 1.16, 0.09, wood);
    m.box(x, 1.8, z - 0.32, 1.69, 0.76, 0.11, '#b89361');
    for (let j = 0; j < 3; j++) {
      m.box(x - 0.5 + j * 0.49, 1.82, z - 0.24, 0.35, 0.44, 0.035, ivory, 0, (j - 1) * 0.1);
      m.ball(x - 0.5 + j * 0.49, 1.94, z - 0.21, 0.06, 0.06, 0.05, orange);
    }
    m.box(x, 2.32, z - 0.15, 2.2, 0.14, 1.23, '#336d60');
    m.tube(16.35, 1.83, -4.2, 0.12, 3.65, 0.12, wood);
    m.box(16.63, 3.46, -4.2, 0.6, 0.35, 0.06, gold);
  }
  for (let i = 0; i < (east ? 5 : 3); i++) tank(m, i, g, t);
  booth(m);
  pierCrew(m, g, t);
  for (let i = 0; i < Math.min(12, Math.ceil(g.till / 4)); i++)
    m.tube(-6.1 + (i % 3) * 0.18, 1.12 + Math.floor(i / 3) * 0.07, 3.98, 0.23, 0.075, 0.23, gold);
  for (const x of [-2.6, 1.7]) {
    m.tube(x, 0.28, 4.81, 0.57, 0.46, 0.57, '#d17e54');
    weed(m, x, 0.47, 4.81, 0.87);
  }
  // Front railing, a seafoam bench, and an orange life ring by the ladder.
  for (const x of [-1.9, -0.65]) m.box(x, 0.22, 4.23, 0.13, 0.43, 0.51, teal);
  for (const z of [4.02, 4.22, 4.42]) m.box(-1.27, 0.47, z, 1.75, 0.12, 0.18, '#72a997');
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    m.ball(5.04 + 0.29 * cos(a), 0.58 + 0.29 * sin(a), 4.88, 0.2, 0.2, 0.14, i % 3 === 0 ? ivory : orange);
  }
  ring(m, DOCK.x, 0.073, DOCK.z, 0.91, '#fbf0d4');
  for (const u of [-0.48, 0.48]) m.tube(DOCK.x + u, 0.4, 4.87, 0.115, 0.8, 0.13, ivory);
  for (let i = 0; i < 3; i++) m.box(DOCK.x, -0.12 + i * 0.19, 5.25 - i * 0.13, 1.11, 0.09, 0.24, teal);
  palm(m, -7.24, 0.04, -3.1, 1.13);
  palm(m, 7.44, 0.04, -4.6, 0.94);
  // A striped channel marker and rocky islets frame the working pier.
  for (const [x, z, k] of [
    [-7, -8.1, 1.5],
    [6, -8.7, 1.15],
    [9.7, -0.7, 0.7],
  ]) {
    if (east && x === 9.7) continue;
    m.ball(x, -0.5, z, 3.4 * k, 1.55 * k, 2.8 * k, '#deb890');
    if (x !== 6) {
      palm(m, x, 0.1, z, k * 0.79);
      weed(m, x + 0.55, 0.08, z + 0.25, 0.84);
    } else {
      m.tube(x, 1.06, z, 0.66, 2.15, 0.66, ivory);
      m.tube(x, 1.24, z, 0.68, 0.46, 0.68, orange);
      m.tube(x, 2.25, z, 0.84, 0.18, 0.84, teal);
      m.tube(x, 2.53, z, 0.49, 0.46, 0.49, gold);
      m.cone(x, 2.91, z, 0.92, 0.48, 0.92, orange);
    }
  }
  const v = g.visitor;
  if (v) {
    const age = g.tick - v.start,
      ratio = Math.min(1, age / 48),
      back = Math.min(1, Math.max(0, (age - 63) / 47)),
      dest = TANKS[v.type];
    const u = ratio * (1 - back),
      entryX = v.type >= 3 ? 16.8 : -7.4,
      x = entryX + (dest.x - entryX) * u,
      z = 1.63 + (dest.z - 1.63) * u;
    shadow(m, x, 0.073, z, 0.7, 0.4);
    person(m, x, 0.08, z, age < 62 ? -0.4 : 2.82, t, v.look, false, v.paid, age < 48 || age > 63);
  }
  for (const [x, z, a, look] of [
    [-6.7, 0.82, 0, 3],
    [-7.13, 1.56, 0.2, 1],
  ])
    person(m, x, 0.08, z, a, t, look, false, 0, false);
  shadow(m, g.x, 0.078, g.z, 0.89, 0.59);
  person(m, g.x, 0.08, g.z, g.angle, t, -1, false, sum(g.bag), g.moving);
}
function coralFloor(m) {
  m.box(0, -0.46, 0, 85, 0.18, 85, '#91c0a6', 0, 0, 1, 2);
  for (let j = 0; j < 32; j++) {
    const x = sin(j * 29.5) * 11,
      z = cos(j * 13.13) * 10 - 1;
    m.ball(x, -0.28, z, 1.92, 0.45, 1.28, ['#aac4a4', '#91b5a6', '#c6c49f'][j % 3]);
    if (j % 3 === 0) coral(m, x, -0.12, z, 0.65 + (j % 4) * 0.13, j % 2 ? '#de8e78' : '#a78bb1');
    else weed(m, x, -0.16, z, 0.69 + (j % 4) * 0.11);
  }
  for (let j = 0; j < 21; j++) {
    const x = sin(j * 22.77) * 8,
      z = cos(j * 4.92) * 8 - 1;
    if (j % 3 === 0) {
      for (let n = 0; n < 5; n++) {
        const a = n * Math.PI * 0.4 + j;
        m.ball(x + 0.17 * cos(a), -0.302, z + 0.17 * sin(a), 0.48, 0.09, 0.15, '#e49b6a', a);
      }
    } else {
      m.ball(x, -0.31, z, 0.32, 0.11, 0.24, '#e7d6b2', j);
      m.ball(x + 0.25, -0.32, z + 0.17, 0.15, 0.067, 0.13, '#b4b28f');
    }
  }
  for (let j = 0; j < 7; j++) {
    const z = -6 + j * 1.72;
    coral(m, -6.2 + sin(j), -0.25, z, 1.3, j % 2 ? '#e58a65' : '#db9ba1');
    weed(m, 6.5 + cos(j), -0.2, z, 1.7);
  }
}
function kelpStalk(m, x, y, z, h, t, seed) {
  const p = parts(m, x, y, z),
    dx = (j) => sin(j * 0.7 + seed + t * 0.65) * h * 0.066 + j * h * 0.019;
  for (let j = 0; j < 6; j++) {
    const yy = (h * (j + 0.5)) / 6,
      xx = dx(j),
      side = j % 2 ? -1 : 1;
    p.ball(xx, yy, 0, 0.06 * h, 0.23 * h, 0.055 * h, '#7b8f40', 0, ((dx(j) - dx(j + 1)) * 4) / h);
    p.ball(
      xx + side * h * 0.093,
      yy + 0.055 * h,
      0.023 * j,
      0.12 * h,
      0.33 * h,
      0.041 * h,
      j % 3 ? '#9cab4d' : '#73974b',
      0.22 * sin(seed),
      -side * (0.55 + 0.14 * sin(t + seed + j)),
    );
    if (j > 2) p.ball(xx, yy + 0.04 * h, 0.045 * h, 0.075 * h, 0.1 * h, 0.072 * h, '#cbb74d');
  }
}
function kelpFloor(m, t) {
  m.box(0, -0.46, 0, 85, 0.18, 85, '#578c75', 0, 0, 1, 3);
  for (let i = 0; i < 40; i++) {
    const x = sin(i * 53.6 + 0.8) * 9.1,
      z = cos(i * 37.3) * 9.4 - 1,
      k = 0.65 + (i % 4) * 0.19;
    m.ball(x, -0.27, z, k * 1.55, k * 0.58, k, '#749485', i);
    if (i % 3 === 0 || Math.abs(x) > 5) kelpStalk(m, x, -0.19, z, 1.5 + (i % 4) * 0.47, t, i);
    else if (i % 3 === 1) {
      m.ball(x + 0.27, -0.13, z + 0.17, 0.32, 0.32, 0.33, '#887299');
      for (let n = 0; n < 6; n++) {
        const a = (n * Math.PI) / 3;
        m.ball(x + 0.27 + 0.15 * cos(a), -0.09, z + 0.17 + 0.15 * sin(a), 0.28, 0.048, 0.05, '#795e87', a);
      }
    }
  }
  // Taller fronds grow around the rim, leaving both fishing channels open.
  for (let i = 0; i < 9; i++) {
    const x = -6.9 + i * 1.62,
      z = -8.5 + 0.48 * sin(i * 2.8);
    kelpStalk(m, x, -0.29, z, 2.8 + 0.79 * sin(i * 0.87), t, i * 0.7);
  }
  // An old brass diving bell is the landmark in the shark channel.
  const p = parts(m, 2.55, -0.29, -6.55, 0.2, 1);
  p.tube(0, 0.72, 0, 1.63, 1.44, 1.63, '#aa884f');
  p.ball(0, 1.43, 0, 1.63, 0.9, 1.63, '#c7a565');
  p.tube(0, 0.14, 0, 1.87, 0.18, 1.87, '#708576');
  p.tube(0, 1.84, 0, 0.32, 0.2, 0.32, '#947644');
  p.ball(0, 0.93, 0.79, 0.79, 0.79, 0.16, '#e2c276');
  p.ball(0, 0.93, 0.87, 0.55, 0.56, 0.09, '#255455');
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    p.ball(0.34 * cos(a), 0.93 + 0.34 * sin(a), 0.89, 0.058, 0.058, 0.042, ivory);
  }
  kelpStalk(m, 1.76, -0.25, -6.35, 1.83, t, 0.3);
}
function reef(m, g, t) {
  if (g.zone === 'kelp') kelpFloor(m, t);
  else coralFloor(m);
  m.ball(ROPE.x, -0.12, ROPE.z, 1.65, 0.34, 1.18, '#ccbb91');
  m.tube(ROPE.x, 0.9, ROPE.z, 0.075, 2.16, 0.075, '#b68762');
  m.ball(ROPE.x, 2.09, ROPE.z, 0.61, 0.81, 0.61, orange);
  m.tube(ROPE.x, 2.11, ROPE.z, 0.62, 0.19, 0.62, ivory);
  ring(m, ROPE.x, -0.32, ROPE.z, 1.13, foam);
  for (const f of fishList(g)) {
    shadow(m, f.x, -0.342, f.z, 0.65, 0.32, g.zone === 'kelp' ? '#507365' : '#72ada4');
    fish(m, f.x, f.y, f.z, f.type, f.angle, 0.87, t + f.i);
    if (f.i === g.focus) ring(m, f.x, 0.12, f.z, 0.57 + 0.08 * sin(t * 5), ivory);
  }
  shadow(m, g.x, -0.34, g.z, 0.97, 0.6, '#74a99d');
  person(m, g.x, 0.08 + sin(t * 2.4) * 0.075, g.z, g.angle, t, -1, true, 0, g.moving);
  for (let j = 0; j < 4; j++) {
    const u = (t * 0.48 + j * 0.25) % 1;
    m.ball(
      g.x - 0.23 + 0.09 * sin(u * 8),
      1.65 + u * 1.4,
      g.z + 0.05,
      0.1 + u * 0.07,
      0.1 + u * 0.07,
      0.1 + u * 0.07,
      '#cff7dc',
      0,
      0,
      0.42,
    );
  }
}
export function scene(g) {
  const m = modelList(),
    t = g.tick / 30;
  if (g.zone === 'pier') pier(m, g, t);
  else reef(m, g, t);
  return m.items;
}
