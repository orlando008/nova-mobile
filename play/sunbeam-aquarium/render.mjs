// A small orthographic renderer. The scene shares a single camera and model list between both backends.
const RIGHT = 0.96,
  SIDE = 0.28,
  UP = 0.8,
  DOWN = 0.6;
const colors = new Map();
function rgb(hex) {
  if (!colors.has(hex))
    colors.set(
      hex,
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
    );
  return colors.get(hex);
}
export function camera(w, h, g) {
  const reef = g.zone !== 'pier';
  return {
    w,
    h,
    x: reef ? g.x * 0.76 : g.x - Math.max(-2.1, Math.min(2.1, g.x * 0.34)),
    z: reef ? g.z * 0.7 - 0.6 : -0.6 + g.z * 0.2,
    scale: Math.min(w / (reef ? 9.4 : 11.1), h / (reef ? 9.8 : 9.5)),
    cy: h * (reef ? 0.53 : 0.56),
  };
}
export function project(c, x, y, z) {
  const dx = x - c.x,
    dz = z - c.z;
  return {
    x: c.w / 2 + (dx * RIGHT - dz * SIDE) * c.scale,
    y: c.cy + ((dx * SIDE + dz * RIGHT) * DOWN - y * UP) * c.scale,
  };
}
export function ground(c, x, y) {
  const a = (x - c.w / 2) / c.scale,
    b = (y - c.cy) / (c.scale * DOWN);
  return { x: c.x + a * RIGHT + b * SIDE, z: c.z - a * SIDE + b * RIGHT };
}
export const direction = (x, y) => ({ x: x * RIGHT + y * SIDE, z: -x * SIDE + y * RIGHT });
export function modelList() {
  const items = [];
  function add(kind, x, y, z, w, h, d, color, yaw = 0, tilt = 0, alpha = 1, water = 0) {
    items.push({ kind, x, y, z, w, h, d, color, yaw, tilt, alpha, water });
  }
  return {
    items,
    box: (...a) => add('box', ...a),
    ball: (...a) => add('ball', ...a),
    tube: (...a) => add('tube', ...a),
    cone: (...a) => add('cone', ...a),
  };
}
function mesh(kind) {
  const v = [],
    vert = (p, n) => v.push(...p, ...n);
  const face = (a, b, c, d, n) => {
    for (const p of [a, b, c, a, c, d]) vert(p, n);
  };
  if (kind === 'box') {
    for (const [a, b, c] of [
      [0, 1, 2],
      [1, 2, 0],
      [2, 0, 1],
    ])
      for (const sign of [-1, 1]) {
        const pts = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([u, w]) => {
          const p = [0, 0, 0];
          p[a] = sign * 0.5;
          p[b] = u * 0.5;
          p[c] = w * 0.5;
          return p;
        });
        const n = [0, 0, 0];
        n[a] = sign;
        face(...pts, n);
      }
  } else if (kind === 'ball') {
    const point = (i, j) => {
      const a = (i * Math.PI) / 7 - Math.PI / 2,
        b = (j * Math.PI) / 8;
      return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)];
    };
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 16; j++)
        for (const n of [
          point(i, j),
          point(i + 1, j),
          point(i + 1, j + 1),
          point(i, j),
          point(i + 1, j + 1),
          point(i, j + 1),
        ])
          vert(
            n.map((c) => c * 0.5),
            n,
          );
  } else {
    const cone = kind === 'cone';
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8,
        b = ((j + 1) * Math.PI) / 8;
      const p = [Math.cos(a) * 0.5, -0.5, Math.sin(a) * 0.5],
        q = [Math.cos(b) * 0.5, -0.5, Math.sin(b) * 0.5];
      const top = (r) => [cone ? 0 : r[0], 0.5, cone ? 0 : r[2]];
      const normal = (r) => [r[0] * 2, cone ? 0.5 : 0, r[2] * 2];
      for (const [r, n] of [
        [p, p],
        [q, q],
        [top(q), q],
        [p, p],
        [top(q), q],
        [top(p), p],
      ])
        vert(r, normal(n));
      for (const r of [[0, -0.5, 0], p, q]) vert(r, [0, -1, 0]);
      if (!cone) for (const r of [[0, 0.5, 0], top(p), top(q)]) vert(r, [0, 1, 0]);
    }
  }
  return new Float32Array(v);
}
const vs = `#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 center;
layout(location=3) in vec3 size;
layout(location=4) in vec2 angles;
layout(location=5) in vec4 color;
layout(location=6) in float water;
uniform vec4 cam;
uniform float cy;
out vec3 norm; out vec4 tint; out vec3 world; flat out float liquid;
vec3 rot(vec3 v){
 float c=cos(angles.y),s=sin(angles.y),a=cos(angles.x),b=sin(angles.x);
 vec3 t=vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z);
 return vec3(a*t.x-b*t.z,t.y,b*t.x+a*t.z);
}
void main(){
 world=center+rot(pos*size);norm=rot(normal/max(size,vec3(.001)));tint=color;liquid=water;
 vec2 p=world.xz-cam.xy; float side=dot(p,vec2(.28,.96));
 gl_Position=vec4(dot(p,vec2(.96,-.28))*cam.z,cy+(world.y*.8-side*.6)*cam.w,-(side*.8+world.y*.6)/90.,1.);
}`;
const fs = `#version 300 es
precision highp float;
in vec3 norm; in vec4 tint; in vec3 world; flat in float liquid; uniform float time; out vec4 frag;
void main(){
 vec3 n=normalize(norm), l=normalize(vec3(-.45,.9,.28));
 float diffuse=dot(n,l);float sheen=pow(max(0.,dot(n,normalize(l+vec3(.224,.6,.768)))),21.);
 vec3 col=tint.rgb*(.80+.23*diffuse)+vec3(.09,.065,.03)*sheen;
 if(liquid>.5){
 vec2 p=world.xz;
 vec2 q=p*.79+vec2(.42*sin(p.y*.78+time*.29),.57*sin(p.x*.74-time*.2));
 float w=sin(q.x*2.72+sin(q.y*1.62+time*.32))+sin(q.y*3.05+q.x*.48-time*.43);
 float caustic=1.-smoothstep(.015,.14,abs(w));
 float warm=.5+.5*sin(p.x*.24+sin(p.y*.42)) * cos(p.y*.23);
 if(liquid>2.5){
   col=mix(vec3(.086,.32,.33),vec3(.47,.67,.42),warm);
   col+=vec3(.12,.13,.055)*caustic+.033*sin(p.y*1.6+p.x*2.9+sin(p.y*.9+time*.27));
 }else if(liquid>1.5){
   col=mix(vec3(.14,.53,.56),vec3(.72,.79,.58),smoothstep(.17,.94,warm));
   float grain=fract(sin(dot(floor(p*67.),vec2(127.1,311.7)))*43758.5);
   col+=(grain-.5)*.025+caustic*.045;
 }else{
   col=mix(vec3(.13,.59,.66),vec3(.37,.82,.74),warm)+caustic*vec3(.045,.080,.068);
   float wave=sin(p.y*6.+sin(p.x*1.55+time*.49)+time*.75);
   col+=vec3(.12)*smoothstep(.96,1.,wave)*smoothstep(.83,.99,sin(p.x*2.4+p.y*.72));
 }
 }
 frag=vec4(col,tint.a);
}`;
function gpu(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const cam = gl.getUniformLocation(prog, 'cam'),
    cy = gl.getUniformLocation(prog, 'cy'),
    time = gl.getUniformLocation(prog, 'time');
  const models = {};
  for (const kind of ['box', 'ball', 'tube', 'cone']) {
    const vertices = mesh(kind),
      vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    function attr(i, n, stride, offset, divisor) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(i, divisor);
    }
    attr(0, 3, 24, 0, 0);
    attr(1, 3, 24, 12, 0);
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    attr(2, 3, 52, 0, 1);
    attr(3, 3, 52, 12, 1);
    attr(4, 2, 52, 24, 1);
    attr(5, 4, 52, 32, 1);
    attr(6, 1, 52, 48, 1);
    models[kind] = { vao, instances, count: vertices.length / 6 };
  }
  const draw = (kind, items) => {
    if (!items.length) return;
    const m = models[kind],
      values = new Float32Array(items.length * 13);
    items.forEach((o, i) =>
      values.set([o.x, o.y, o.z, o.w, o.h, o.d, o.yaw, o.tilt, ...rgb(o.color), o.alpha, o.water], i * 13),
    );
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.instances);
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, items.length);
  };
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  return (c, items, t, reef) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...rgb(reef ? '#328e9c' : '#62ccc3'), 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(cam, c.x, c.z, (2 * c.scale) / c.w, (2 * c.scale) / c.h);
    gl.uniform1f(cy, 1 - (2 * c.cy) / c.h);
    gl.uniform1f(time, t);
    for (const kind in models)
      draw(
        kind,
        items.filter((o) => o.kind === kind && o.alpha === 1),
      );
    gl.depthMask(false);
    const glass = items.filter((o) => o.alpha < 1).sort((a, b) => depth(a) - depth(b));
    for (const o of glass) draw(o.kind, [o]);
  };
}
function depth(o) {
  return (o.x * SIDE + o.z * RIGHT) * UP + o.y * DOWN;
}
function fallback(canvas) {
  const ctx = canvas.getContext('2d');
  return (c, items, t, reef) => {
    ctx.setTransform(canvas.width / c.w, 0, 0, canvas.height / c.h, 0, 0);
    ctx.fillStyle = reef ? '#328e9c' : '#60c9c2';
    ctx.fillRect(0, 0, c.w, c.h);
    const poly = (pts, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
    };
    const tinted = (o, f) =>
      'rgb(' +
      rgb(o.color)
        .map((v) => Math.round(v * 255 * f))
        .join(',') +
      ')';
    const order = (o) => (o.water ? -1000 : o.floor ? -900 + o.y : depth(o));
    for (const o of [...items].sort((a, b) => order(a) - order(b))) {
      if (o.water) {
        const bg = ctx.createLinearGradient(0, 0, c.w * 0.45, c.h);
        bg.addColorStop(0, o.water === 3 ? '#205953' : reef ? '#519e9d' : '#329fae');
        bg.addColorStop(1, o.water === 3 ? '#97ad70' : reef ? '#9ac7a5' : '#76d6c2');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, c.w, c.h);
        ctx.strokeStyle = reef ? '#e5eabe48' : '#d0f4d77a';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = -14; i <= 14; i++)
          for (let j = -18; j <= 18; j++) {
            const p = project(
              c,
              i * 1.7 + Math.sin(j * 1.9 + i * 0.61 + t * 0.24) * 0.5,
              -0.4,
              j * 1.6 + 0.4 * Math.cos(i + j * 0.82),
            );
            if (p.x < 0 || p.x > c.w || p.y < 0 || p.y > c.h) continue;
            const w = (0.1 + 0.14 * (1 + Math.sin(i * j + t * 0.31))) * c.scale;
            ctx.moveTo(p.x - w, p.y);
            ctx.quadraticCurveTo(p.x, p.y + 2, p.x + w, p.y - 0.5);
          }
        ctx.stroke();
        continue;
      }
      const p = project(c, o.x, o.y, o.z);
      ctx.globalAlpha = o.alpha;
      if (o.kind === 'box') {
        const corners = (yy) =>
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([x, z]) => {
            const xx = x * o.w * 0.5,
              zz = z * o.d * 0.5;
            return project(
              c,
              o.x + xx * Math.cos(o.yaw) - zz * Math.sin(o.yaw),
              yy,
              o.z + xx * Math.sin(o.yaw) + zz * Math.cos(o.yaw),
            );
          });
        const top = corners(o.y + o.h / 2),
          bot = corners(o.y - o.h / 2);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          if (top[j].x < top[i].x) poly([bot[i], bot[j], top[j], top[i]], tinted(o, i === 2 ? 0.83 : 0.73));
        }
        poly(top, o.color);
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        const w = Math.max(0.4, c.scale * Math.hypot(o.w * Math.cos(o.yaw), o.d * Math.sin(o.yaw)) * 0.5);
        const h = Math.max(0.4, c.scale * (o.h * UP + o.d * DOWN * 0.55) * 0.5);
        ctx.rotate(-o.tilt * Math.cos(o.yaw));
        const grad = ctx.createLinearGradient(0, -h, 0, h);
        grad.addColorStop(0, o.color);
        grad.addColorStop(1, tinted(o, 0.77));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  };
}
export function renderer(canvas) {
  const render = gpu(canvas) || fallback(canvas);
  return (c, items, t, reef) => {
    const ratio = Math.min(devicePixelRatio || 1, 1.65);
    const w = Math.round(c.w * ratio),
      h = Math.round(c.h * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    render(c, items, t, reef);
  };
}
