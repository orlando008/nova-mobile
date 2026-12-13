import { runnerPose } from './motion.mjs';
import {
  period,
  layout,
  powers,
  length,
  height,
  flight,
  arc,
  droneLane,
  bosses,
  dangerZone,
} from '../../carts/bit-overdrive/code.js';
const { sin, cos, PI } = Math,
  turn = 2 * PI,
  R = length / turn;
// Sample a vertical loop with lateral separation between entry and exit.
const colors = [
  ['#fff1dd', '#e7d9d3', '#18ced7'],
  ['#212357', '#343d78', '#ff55df'],
  ['#483342', '#593b37', '#ffb43d'],
  ['#daf4ff', '#abd9fa', '#1481bd'],
  ['#281848', '#433874', '#9c93ff'],
  ['#342246', '#553355', '#ff9044'],
];
function path(d, g) {
  if (g.arena && d >= g.arena) {
    const n = g.arena / period;
    return { a: 0, bank: 0, x: n * 16 + 3 * sin(g.arena / 32), y: 0, z: d - n * length };
  }
  const { cycle, p, loop: start, ramp: lip, curve } = layout(g, d);
  const landing = lip + 24;
  const s = Math.max(0, Math.min(length, p - start)),
    a = s / R;
  const bend =
    p < start
      ? (PI * p) / start
      : p > start + length
        ? (turn * (p - start - length)) / (period - start - length)
        : 0;
  const rise =
    p >= lip - 8 && p < landing ? (p < lip ? ((p - lip + 8) / 8) ** 2 : (landing - p) / (landing - lip)) : 0;
  return {
    bank: 0.15 * curve * sin(2 * bend),
    a,
    x:
      curve *
        (p < start ? Math.min(start / 20, 5) : Math.min(9, (period - start - length) / 17)) *
        sin(bend) ** 3 +
      cycle * 16 +
      16 * (s / length - sin(a) / turn) +
      3 * sin(d / 32) +
      9 * (1 - cos(a)),
    y: rise + R * (1 - cos(a)),
    z: cycle * (period - length) + p - s + R * sin(a),
  };
}
// Keep a bounded ring of world geometry per run. The camera projects
// these samples afresh as it moves, without rebuilding every curve.
const routeSamples = new WeakMap();
function segment(g, z) {
  let cache = routeSamples.get(g);
  if (!cache) {
    cache = new Array(256);
    routeSamples.set(g, cache);
  }
  const slot = z & 255;
  if (cache[slot]?.z !== z) cache[slot] = { z, info: layout(g, z), near: path(z, g), far: path(z + 1.02, g) };
  return cache[slot];
}
export function draw(c, g, sky, runner, W, H, villain, props, flips, swarm) {
  const origin = path(g.d, g),
    a = origin.a,
    f = H * 0.49,
    h = H * 0.39;
  c.fillStyle = '#55cfff';
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, H / 2);
  c.rotate(a - origin.bank * 0.56);
  const k = 1 + 2.1 * Math.abs(sin(a - origin.bank * 0.56));
  const fade = g.changed ? Math.min(1, (g.t - g.changed) / 40) : 1;
  if (fade < 1)
    c.drawImage(
      sky[(g.world + sky.length - 1) % sky.length],
      -W * k * 0.54,
      -H * k * 0.51,
      W * k * 1.08,
      H * k * 1.06,
    );
  c.globalAlpha = fade;
  c.drawImage(sky[g.world], -W * k * 0.54, -H * k * 0.51, W * k * 1.08, H * k * 1.06);
  c.restore();
  const shift = g.x * 1.16;
  const ca = cos(a),
    sa = sin(a);
  function project(d, p = path(d, g)) {
    const z = p.z - origin.z,
      y = p.y - origin.y;
    const depth = 6 + ca * z + sa * y;
    const scale = f / Math.max(0.2, depth);
    return {
      x: W / 2 + (p.x - origin.x - shift) * scale,
      y: h + (4.35 - ca * y + sa * z) * scale,
      s: scale,
      bank: p.bank,
      depth,
    };
  }
  function surface(p, x) {
    return p.y + x * p.bank * p.s;
  }
  function strip(p, q, l, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p.x + l * p.s, surface(p, l));
    c.lineTo(q.x + l * q.s, surface(q, l));
    c.lineTo(q.x + r * q.s, surface(q, r));
    c.lineTo(p.x + r * p.s, surface(p, r));
    c.fill();
  }
  // Atlas rows contain obstacles, pickups and scenery. Origins align to the road.
  function prop(cell, size, pivot = 0) {
    c.drawImage(
      props,
      384 * (cell % 4),
      384 * Math.floor(cell / 4),
      384,
      384,
      -size / 2,
      -size / 2 - pivot,
      size,
      size,
    );
  }
  function shadow(r) {
    c.fillStyle = '#120f4344';
    c.beginPath();
    c.ellipse(0.03, 0.015, r, 0.19 * r, 0, 0, turn);
    c.fill();
  }
  function sprite(cell, x, y, size) {
    const w = swarm.height;
    c.drawImage(swarm, cell * w, 0, w, w, x - size / 2, y - size / 2, size, size);
  }
  function item(o) {
    const p = project(o.z);
    if (p.depth < 2 || (o.boss && (o.z !== g.waves[g.hits]?.z || o.z - g.d > 32))) return;
    c.save();
    const magnetic =
      o.type === 'coin' && (g.boost || g.magnet || g.rush || (g.id === 1 && Math.abs(o.lane - g.x) <= 1.01));
    const pull = magnetic ? Math.max(0, 1 - (o.z - g.d) / 10) ** 2 : 0;
    const lane = o.type === 'drone' ? droneLane(o, g.d) : o.lane + (g.x - o.lane) * pull;
    c.translate(
      p.x + lane * 2 * p.s,
      surface(p, lane * 2) - (1 - pull) * arc(o.z, g) * 2.7 * p.s - pull * height(g) * H * 0.19,
    );
    c.scale(p.s, p.s);
    const box = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    if (o.type === 'alien' || o.type === 'blaster') {
      const star = o.type === 'blaster';
      shadow(0.81);
      c.translate(0, -1.22 + 0.13 * sin(g.t * 0.12 + o.z + lane));
      c.rotate(0.085 * sin(g.t * 0.09 + lane));
      if (star) {
        c.shadowColor = '#4cffff';
        c.shadowBlur = 13;
        c.strokeStyle = '#bfffff';
        c.lineWidth = 0.05;
        c.beginPath();
        c.arc(0, 0, 0.94 + 0.07 * sin(g.t * 0.15), 0, turn);
        c.stroke();
      }
      sprite(star ? 2 : o.variant, 0, 0, star ? 1.85 : 2.17);
    } else if (powers[o.type]) {
      shadow(0.51);
      c.translate(0, -1 + 0.08 * sin(g.t / 10));
      prop({ guard: 5, magnet: 6, rush: 7 }[o.type], 1.62);
    } else if (o.type === 'drone') {
      shadow(0.72);
      c.translate(0, -1.16 + 0.09 * sin(g.t * 0.14));
      c.rotate(0.055 * sin(g.t * 0.1));
      prop(3, 2.5);
      for (const side of [-1, 1]) {
        const rotor = 0.32 * cos(g.t * 0.92);
        box(side * 0.765 - Math.abs(rotor), -0.414, 2 * Math.abs(rotor), 0.045, '#eaffffdd');
      }
    } else if (o.type === 'coin') {
      if (!pull && !flight(o.z, g)) shadow(0.29);
      const phase = g.t / 10 + o.z * 0.093;
      c.translate(0, -0.87 - 0.06 * sin(phase));
      const angle = sin(phase);
      const tilt = Math.abs(angle);
      if (tilt < 0.72) {
        c.scale(1 - 0.22 * tilt, 1);
        prop(4, 1.055);
      } else {
        c.scale(1.224 - 0.225 * tilt, 1);
        prop(15, 1.055);
      }
    } else {
      c.rotate(Math.atan(p.bank));
      shadow(0.99);
      const slide = o.type === 'slide',
        wall = o.type === 'wall';
      const top = slide ? -2.5 : wall ? -2.65 : -1.12;
      prop(slide ? 1 : wall ? 2 : 0, 3.2, 1.34);
      if (o.boss) {
        const tint = bosses[g.home][4],
          base = slide ? -1.32 : 0;
        c.shadowColor = tint;
        c.shadowBlur = 10;
        c.fillStyle = tint;
        c.strokeStyle = tint;
        c.lineWidth = 0.075;
        if (g.home === 0) {
          for (let k = -1; k <= 1; k++) {
            c.beginPath();
            c.arc(k * 0.68, top + 0.08, 0.34 + 0.07 * sin(g.t * 0.16 + k), PI, turn);
            c.fill();
          }
        } else if (g.home === 1) {
          c.beginPath();
          for (let k = 0; k <= 12; k++) c.lineTo(-1 + k / 6, base + 0.14 + 0.14 * sin(k * 2 + g.t * 0.44));
          c.stroke();
        } else if (g.home === 2 || g.home === 3) {
          for (let k = -2; k <= 2; k++) {
            const h = g.home === 2 ? 0.33 + 0.24 * sin(g.t * 0.21 + k) : 0.48 + 0.21 * cos(k * 5);
            const y = slide ? base : top;
            c.beginPath();
            c.moveTo(k * 0.4 - 0.2, y);
            c.lineTo(k * 0.4, y + (slide ? h : -h));
            c.lineTo(k * 0.4 + 0.2, y);
            c.fill();
          }
        } else {
          for (const side of [-1, 1]) {
            c.beginPath();
            for (let k = 0; k <= 18; k++)
              c.lineTo(side * 0.78 + 0.12 * sin(k * 0.58 + g.t * 0.17), top + ((base - top) * k) / 18);
            c.stroke();
          }
        }
        box(-1, top, 2, 0.095, tint);
        box(-1, base - 0.095, 2, 0.095, tint);
        c.shadowBlur = 0;
      }
    }
    c.restore();
  }
  function scenery(p, z, side, world) {
    const landmark = z % 36 === 0;
    const off = side * (landmark ? 5.5 : 3.26);
    c.save();
    c.translate(p.x + off * p.s, surface(p, off));
    c.scale(p.s, p.s);
    if (!landmark) {
      c.scale(side, 1);
      prop(z % 24 === 0 ? 13 : 14, 2.8, 0.65);
    } else if (world === dangerZone) {
      prop(10, 6, 1.8);
    } else if (world === 4) prop(12, 5, 2 + 0.15 * sin(g.t / 25 + z));
    else prop(8 + world, 8, 2);
    c.restore();
  }
  // Draw distant sections first, including the return side of each loop.
  const drones = g.items.filter((o) => o.type === 'drone');
  let j = g.items.length - 1;
  for (let z = Math.floor(g.d) + 245; z >= Math.floor(g.d) - 3; z--) {
    const sample = segment(g, z);
    const p = project(z, sample.near),
      q = project(z + 1.02, sample.far);
    while (j >= 0 && g.items[j].z >= z + 1) j--;
    if (Math.min(p.depth, q.depth) < 1) continue;
    const { p: section, loop: start, ramp: lip, world } = sample.info;
    if (section >= lip && section < lip + 24) {
      while (j >= 0 && g.items[j].z === z) item(g.items[j--]);
      continue;
    }

    const [base, stripe, edge] = colors[world];
    // Cull only the deck. A tall landmark or overhead obstacle may
    // remain visible after the road beneath it leaves the viewport.
    const outside =
      (p.x + 3.38 * p.s < 0 && q.x + 3.38 * q.s < 0) ||
      (p.x - 3.38 * p.s > W && q.x - 3.38 * q.s > W) ||
      (p.y + 0.52 * p.s < 0 && q.y + 0.52 * q.s < 0) ||
      (p.y - 0.52 * p.s > H && q.y - 0.52 * q.s > H);
    if (!outside) {
      if (Math.max(p.s, q.s) < 6) {
        strip(p, q, -3.38, 3.38, edge);
        strip(p, q, -3.1, 3.1, z % 4 === 0 ? stripe : base);
      } else {
        strip(p, q, -3.38, 3.38, '#304569');
        strip(p, q, -3.22, 3.22, edge);
        const panel = z % 4 === 0;
        let paint = panel ? stripe : base;
        // Fade the side gutters into the deck, using flat colors at distance.
        if (p.s > 9) {
          const light = c.createLinearGradient(p.x - 3.1 * p.s, p.y, p.x + 3.1 * p.s, p.y);
          light.addColorStop(0, '#394166');
          light.addColorStop(0.035, stripe);
          light.addColorStop(0.105, paint);
          light.addColorStop(0.895, paint);
          light.addColorStop(0.965, stripe);
          light.addColorStop(1, '#394166');
          paint = light;
        }
        strip(p, q, -3.1, 3.1, paint);
        if (panel && p.s > 12) {
          const seam = project(z + 0.09);
          strip(p, seam, -3.05, 3.05, '#ffffff65');
          for (const side of [-1, 1]) {
            strip(p, q, side * 2.88 - 0.056, side * 2.88 + 0.056, '#ffffffae');
          }
        }
        for (const x of [-1, 1]) strip(p, q, x - 0.026, x + 0.026, edge);
        for (const x of [-3.28, 3.28]) strip(p, q, x - 0.065, x + 0.065, z % 5 ? '#f6ffff' : '#20c9e9');
      }
    }
    if (section >= lip - 8 && section < lip) {
      strip(p, q, -3.08, 3.08, '#ff9c00');
      if (z % 2 === 0)
        for (const lane of [-2, 0, 2]) {
          c.beginPath();
          for (const [point, offset] of [
            [p, -0.9],
            [q, 0],
            [p, 0.9],
            [p, 0.43],
            [project(z + 0.5), 0],
            [p, -0.43],
          ]) {
            const side = lane + offset;
            c.lineTo(point.x + point.s * side, surface(point, side));
          }
          c.fillStyle = '#fffce0';
          c.fill();
        }
    }
    {
      const drone = drones.find((o) => o.z >= z && o.z <= z + 11);
      if (drone) strip(p, q, drone.lane * 2 - 0.94, drone.lane * 2 + 0.94, z % 2 ? '#ff595a99' : '#ff3a5070');
    }
    const attack = g.waves?.[g.hits];
    if (g.bossTicks && attack && z <= attack.z && z > attack.z - 14 && attack.z - g.d <= 32) {
      for (let lane = -1; lane <= 1; lane++) {
        const tint =
          lane === attack.safe
            ? '#32ff9ccc'
            : attack.type === 'slide'
              ? '#971df47a'
              : attack.type === 'jump'
                ? '#ffb73088'
                : '#ff214783';
        strip(p, q, lane * 2 - 0.96, lane * 2 + 0.96, tint);
      }
    }
    if (g.finish && z >= g.finish - 2 && z < g.finish) {
      for (let k = -6; k < 6; k++) strip(p, q, k * 0.5, k * 0.5 + 0.5, (z + k) % 2 ? '#111436' : '#fff');
    }
    if (z === g.finish && z - g.d < 95) {
      c.save();
      c.translate(p.x, p.y);
      c.scale(p.s, p.s);
      c.fillStyle = '#151336';
      for (const side of [-1, 1]) c.fillRect(side * 3 - 0.11, -4.4, 0.22, 4.4);
      c.fillRect(-3.15, -4.6, 6.3, 1.15);
      c.fillStyle = '#ffda54';
      c.fillRect(-3.15, -4.66, 6.3, 0.1);
      c.font = 'italic 900 .75px sans-serif';
      c.textAlign = 'center';
      c.fillText('FINISH', 0, -3.76);
      c.restore();
    }
    if (z % 12 === 0 && z - g.d < 95 && (section < start || section > start + length)) {
      for (const side of [-1, 1]) scenery(p, z, side, g.world);
    }
    if (z % period >= start - 10 && z % period < start && z % 2 === 0) {
      for (let i = -1; i <= 1; i++) strip(p, q, 2 * i - 0.9, 2 * i + 0.9, '#06e6ed');
    }
    while (j >= 0 && g.items[j].z === z) item(g.items[j--]);
  }
  const p = project(g.d),
    x = p.x + g.x * 2 * p.s,
    y = surface(p, g.x * 2);
  const jump = height(g) * H * 0.19;
  const size = Math.min(W * 0.38, H * 0.203);
  c.fillStyle = flight(g.d, g) ? 'transparent' : '#34285855';
  c.beginPath();
  c.ellipse(x, y, size * 0.32, size * 0.068, 0, 0, turn);
  c.fill();
  if (g.bossTicks && villain) {
    const age = g.t - (g.pulse ?? -500);
    const defeated = g.hits === g.waves.length;
    const alpha = defeated ? Math.max(0, 1 - (age - 15) / 33) : 1;
    const color = bosses[g.home][4];
    const bx = W * (0.5 + 0.15 * sin(g.bossTicks * 0.037)),
      by = H * 0.295 + H * 0.014 * sin(g.bossTicks * 0.085);
    const side =
      Math.min(H * 0.211, W * 0.43) * Math.min(1, g.bossTicks / 23) * (0.95 + 0.05 * cos(g.bossTicks * 0.09));
    const incoming = g.waves[g.hits];
    if (incoming && incoming.z - g.d < 32 && incoming.z - g.d > 24) {
      const goal = project(incoming.z);
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.globalAlpha = 0.7;
      for (let lane = -1; lane <= 1; lane++) {
        if (lane === incoming.safe) continue;
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(goal.x + 2 * lane * goal.s, goal.y - goal.s);
        c.stroke();
      }
      c.restore();
    }
    c.save();
    c.globalAlpha = alpha;
    c.translate(bx, by - (1 - alpha) * H * 0.14);
    c.rotate(0.09 * sin(g.bossTicks * 0.056));
    c.shadowBlur = 17;
    c.shadowColor = color;
    if (age >= 12 && age < 20) c.filter = 'brightness(2.6)';
    c.drawImage(villain, -side / 2, -side / 2, side, side);
    c.restore();
    if (age < 12) {
      const t = age / 12;
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.shadowBlur = 13;
      c.shadowColor = color;
      c.beginPath();
      for (const u of [Math.max(0, t - 0.28), t])
        c.lineTo(x + (bx - x) * u, (y - jump - size * 0.55) * (1 - u) + by * u);
      c.stroke();
      c.restore();
    }
    if (age >= 12 && age < 44) {
      c.save();
      const t = (age - 12) / 32;
      c.globalAlpha = 1 - t;
      for (let j = 0; j < 28; j++) {
        const r = (0.16 + 0.05 * (j % 5)) * W * t;
        c.fillStyle = j % 2 ? color : '#ffdf57';
        c.fillRect(bx + sin(j * 2.4) * r, by + cos(j * 2.4) * r + t * t * 50, 5, 7);
      }
      c.restore();
    }
  }
  if (g.guard) {
    c.strokeStyle = '#36f5ff';
    c.lineWidth = 2;
    c.fillStyle = '#00bbff30';
    c.beginPath();
    c.arc(x, y - jump - size * 0.39, size * 0.5, 0, turn);
    c.fill();
    c.stroke();
  }
  if (g.world === dangerZone && !g.bossTicks) {
    const muzzleX = x + size * 0.34,
      muzzleY = y - jump - size * 0.72;
    const age = g.t - (g.burstFx?.t ?? -100);
    if (age < 22) {
      c.save();
      c.globalAlpha = 1 - age / 22;
      c.shadowColor = '#1aefff';
      c.shadowBlur = 9;
      for (const foe of g.burstFx.pack) {
        const dest = project(Math.max(g.d + 4, foe.z));
        const tx = dest.x + foe.lane * 2 * dest.s,
          ty = surface(dest, foe.lane * 2) - 1.22 * dest.s;
        if (age < 11) {
          c.beginPath();
          c.moveTo(muzzleX, muzzleY);
          c.lineTo(tx, ty);
          c.strokeStyle = '#08dafa';
          c.lineWidth = 7;
          c.stroke();
          c.strokeStyle = 'white';
          c.lineWidth = 3;
          c.stroke();
        }
        c.fillStyle = age < 5 ? '#fff' : '#ffdc50';
        for (let j = 0; j < 9; j++) {
          const radius = dest.s * (0.3 + age * 0.09);
          c.beginPath();
          c.arc(tx + radius * cos((j * turn) / 9), ty + radius * sin((j * turn) / 9), dest.s * 0.13, 0, turn);
          c.fill();
        }
      }
      c.restore();
    }
    if (g.blasts || age < 11) sprite(2, muzzleX, muzzleY + sin(g.t * 0.14) * 3, size * 0.33);
  }
  runnerPose(c, g, runner, x, y - jump, size, flips);
  if (g.spark) {
    const u = (g.t - g.spark) / 23;
    if (u < 1) {
      c.save();
      c.globalAlpha = 1 - u;
      c.fillStyle = '#ffbf10';
      for (let i = 0; i < 10; i++)
        c.fillRect(
          x + cos(i * 2.4) * u * size * 0.62,
          y - jump - size * 0.44 + sin(i * 2.4) * u * size * 0.62,
          4,
          4,
        );
      c.restore();
    }
  }
}
