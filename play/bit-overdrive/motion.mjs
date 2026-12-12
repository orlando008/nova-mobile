import { crew, flight, period, layout } from '../../carts/bit-overdrive/code.js';

// Each 8 x 8 sheet is rendered from one articulated model. The first
// six slide poses are played backward through the tuck on recovery.
export function poseFrame(g) {
  if (flight(g.d, g)) return 24 + Math.round((19 * ((g.d % period) - layout(g, g.d).ramp)) / 24);
  if (g.air) return 24 + Math.round((19 * (52 - g.air)) / 52);
  if (g.slide) {
    const age = Math.min(45, g.slideAge);
    return 44 + (age < 6 ? age : 6 + Math.floor(((age - 6) * 14) / 40));
  }
  if (g.recover) return 44 + g.recover - 1;
  const cadence = [26, 38, 29, 24][g.id];
  return Math.floor(((g.strideTick % cadence) * 24) / cadence);
}

// Sample in runner-local space. Time comes from simulation ticks so a pause
// freezes the particles and a replay draws the same trail.
function legendTrail(c, g) {
  const t = g.t,
    id = g.id,
    speed = g.boost || g.rush ? 1.5 : 1;
  const colors = [
    ['#00ed64', '#ffb713'],
    ['#ff640d', '#b33aff'],
    ['#0086ff', '#13eaff'],
    ['#e00024', '#ff3441'],
  ][id];
  c.save();
  c.scale(1, speed);
  c.lineJoin = 'round';
  c.transform(1, 0, (g.x - g.lane) * 0.52, 1, 0, 0);
  for (let side of [-1, 1]) {
    const color = colors[side === 1 ? 1 : 0];
    const fade = c.createLinearGradient(0, -6, 0, 155);
    fade.addColorStop(0, color);
    fade.addColorStop(0.48, color + 'cb');
    fade.addColorStop(1, color + '00');
    c.beginPath();
    for (let j = 0; j <= 20; j++) {
      const u = j / 20;
      let x = side * (14 + 25 * u);
      if (id === 1) x = side * (8 + u * 23) + Math.sin(6 * u - t * 0.072) * u * 43;
      if (id === 2) x += Math.sin(j * j * 1.73 + Math.floor(t / 4) * 2 + side) * 12;
      if (id === 3) x = side * (12 + 7 * u) + Math.sin(8 * u - t * 0.09) * u * 49;
      c.lineTo(x, 151 * u - 9);
    }
    c.strokeStyle = fade;
    c.lineWidth = id === 2 ? 9 : 14;
    c.globalAlpha = 0.55;
    c.stroke();
    c.lineWidth = id === 2 ? 4 : 6;
    c.globalAlpha = 1;
    c.stroke();
    if (id !== 0) {
      c.lineWidth = 1.9;
      c.globalAlpha = 0.95;
      const core = c.createLinearGradient(0, 0, 0, 132);
      core.addColorStop(0, 'white');
      core.addColorStop(1, color + '00');
      c.strokeStyle = core;
      c.stroke();
    }
  }
  for (let j = 0; j < 22; j++) {
    const u = ((t * 3 + j * 37) % 104) / 104;
    const x = Math.sin(j * 32.42) * (21 + u * 64);
    const y = 143 * u;
    c.globalAlpha = 1 - u * u;
    c.fillStyle = j % 3 ? colors[j % 2] : '#ffffff';
    if (id === 0) {
      const s = 5 + (j % 8);
      c.fillRect(x, y, s, s);
    } else if (id === 3) {
      if (j % 2) continue;
      c.save();
      c.translate(x, y);
      c.rotate(j + t * 0.056);
      c.fillStyle = j % 4 ? '#ee0027' : '#ae0026';
      c.beginPath();
      for (const [a, b] of [
        [0, 8],
        [-1, 4],
        [-7, 3],
        [-5, 1],
        [-9, -3],
        [-4, -2],
        [-5, -6],
        [-2, -4],
        [0, -10],
        [2, -4],
        [5, -6],
        [4, -2],
        [9, -3],
        [5, 1],
        [7, 3],
        [1, 4],
      ])
        c.lineTo(a, b);
      c.fill();
      c.restore();
    } else {
      c.fillRect(x - 1, y - 4, 2, 9);
      c.fillRect(x - 4, y - 1, 9, 2);
    }
  }
  c.restore();
}

// Floating trophies follow the pose without obscuring the visor.
function crown(c, g, frame) {
  const i = g.id,
    phase = g.t * 0.07;
  const tuck = frame < 44 ? 0 : Math.min(1, (frame - 43) / 7);
  const glow = ['#4dffef', '#ff82ff', '#fff06c', '#db9fff'][i];
  c.save();
  c.translate(0, -204 + 55 * tuck + 3 * Math.sin(phase));
  c.lineWidth = 3;
  c.strokeStyle = '#1b1038';
  c.lineJoin = 'round';
  const gold = c.createLinearGradient(0, -28, 0, 6);
  gold.addColorStop(0, '#ffffbd');
  gold.addColorStop(0.52, '#ffb52c');
  gold.addColorStop(0.73, '#ffef95');
  gold.addColorStop(1, '#cd5d00');
  function shape(points, fill) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.stroke();
  }
  if (i === 0) {
    shape(
      [
        [-30, -22],
        [-20, -22],
        [-20, -12],
        [-9, -12],
        [-9, -26],
        [9, -26],
        [9, -12],
        [20, -12],
        [20, -22],
        [30, -22],
        [26, 3],
        [-26, 3],
      ],
      gold,
    );
  } else if (i === 1) {
    c.rotate(-0.25);
    c.beginPath();
    c.ellipse(0, -6, 32, 9, 0, 0, Math.PI * 2);
    c.lineWidth = 9;
    c.stroke();
    c.strokeStyle = gold;
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#261442';
    c.lineWidth = 2;
    shape(
      [
        [0, -29],
        [5, -12],
        [17, -7],
        [5, -2],
        [0, 10],
        [-5, -2],
        [-17, -7],
        [-5, -12],
      ],
      gold,
    );
    c.fillStyle = glow;
    c.beginPath();
    c.arc(32 * Math.cos(phase), -6 + 9 * Math.sin(phase), 5, 0, Math.PI * 2);
    c.fill();
  } else if (i === 2) {
    shape(
      [
        [-36, -23],
        [-8, -12],
        [0, -21],
        [8, -12],
        [36, -23],
        [27, -10],
        [33, -10],
        [20, 4],
        [-20, 4],
        [-33, -10],
        [-27, -10],
      ],
      gold,
    );
    shape(
      [
        [2, -30],
        [13, -30],
        [4, -15],
        [14, -15],
        [-7, 8],
        [-2, -9],
        [-12, -9],
      ],
      glow,
    );
  } else {
    shape(
      [
        [-32, -26],
        [-13, -9],
        [0, -18],
        [13, -9],
        [32, -26],
        [26, -3],
        [0, 6],
        [-26, -3],
      ],
      gold,
    );
    shape(
      [
        [-15, -14],
        [0, -30],
        [15, -14],
        [0, 3],
      ],
      '#5f14ac',
    );
  }
  if (i !== 2)
    shape(
      [
        [0, -17],
        [7, -9],
        [0, -1],
        [-7, -9],
      ],
      glow,
    );
  c.fillStyle = 'white';
  const x = 23 * Math.sin(phase),
    y = -18 + 4 * Math.cos(phase);
  c.fillRect(x - 5, y - 1, 10, 2);
  c.fillRect(x - 1, y - 5, 2, 10);
  c.restore();
}

export function runnerPose(c, g, sheet, x, y, size, flips) {
  const frame = poseFrame(g);
  const shadow = g.id === 3 && g.until > g.t;
  c.save();
  c.translate(x, y);
  c.scale(size / 256, size / 256);
  if (g.legendary) legendTrail(c, g);
  else if (g.boost || g.rush || shadow || g.slide > 0) {
    const color = crew[g.id][3];
    const trail = c.createLinearGradient(0, -35, 0, 68);
    trail.addColorStop(0, color);
    trail.addColorStop(1, color + '00');
    c.fillStyle = trail;
    for (const side of [-1, 1]) {
      const jet = g.id === 2;
      const dx = side * (jet ? 24 : 31);
      c.globalAlpha = jet || g.boost || shadow ? 0.86 : 0.45;
      c.fillRect(dx - 5, -21, 10, 82);
      for (let j = 0; j < 5; j++) {
        const t = (g.t * 5 + j * 13) % 65;
        c.fillRect(dx + side * t * 0.22, t, 3, 7);
      }
    }
    c.globalAlpha = 1;
  }
  c.rotate((g.lane - g.x) * (g.slide ? 0.045 : 0.17));
  if (shadow) c.globalAlpha = 0.56;
  if (g.move && g.t - g.move.start < g.move.duration) {
    const u = (g.t - g.move.start) / g.move.duration;
    const index = Math.min(15, Math.floor(16 * u));
    const row = (g.legendary ? 8 : 0) + g.id * 2 + Math.floor(index / 8);
    c.save();
    c.translate(0, -94);
    c.rotate(2 * Math.PI * u);
    c.strokeStyle = crew[g.id][3];
    c.lineCap = 'round';
    c.globalAlpha = 0.8 * Math.sin(Math.PI * u);
    for (let k = 0; k < 2; k++) {
      c.beginPath();
      c.lineWidth = 5 - k * 2;
      c.arc(0, 0, 98 + k * 6, k * Math.PI, k * Math.PI + 1.6);
      c.stroke();
    }
    c.restore();
    c.drawImage(flips, (index % 8) * 192, row * 192, 192, 192, -135, -229, 270, 270);
  } else {
    if (g.crown) crown(c, g, frame);
    c.drawImage(sheet, (frame % 8) * 256, Math.floor(frame / 8) * 256, 256, 256, -128, -222, 256, 256);
  }
  c.restore();
}
