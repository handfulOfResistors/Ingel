/**
 * INGEL — generator Lottie animacije "U1 čip".
 *
 * Pokretanje:  node tools/build-lottie.mjs
 * Izlaz:       assets/lottie/ingel-chip.json   (standardni Lottie / Bodymovin JSON)
 *              assets/js/ingel-chip-data.js    (isti podaci kao window.INGEL_CHIP,
 *                                               da bi sajt radio i otvoren direktno sa diska)
 *
 * Animacija (200×200, 60 fps, petlja od 4 s):
 *  - QFN čip sa pinovima, pin-1 oznakom i "die" jezgrom koje diše
 *  - 4 procesorska jezgra koja se pale redom
 *  - 12 bakarnih veza ka vijama; signal (cijan impuls) putuje od pina ka viji
 *  - vija bljesne kada signal stigne
 *  - dva "talasa" energije koji se šire od kućišta
 *
 * Geometrija veza i vija je ista kao u footprint-u u hero sekciji (main.js),
 * pa se veze sa čipa nastavljaju u veze na pozadini.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const FR = 60;
const OP = 240;
const W = 200;
const H = 200;
const C = 100;

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => +(v / 255).toFixed(4)).concat(1);
};

const COPPER = hex('#f2a65a');
const SIGNAL = hex('#5ce1e6');
const BODY = hex('#0d1117');
const PIN = hex('#c3cad4');
const TRACE = hex('#8a93a1');
const WHITE = hex('#ffffff');

/* ---------- Lottie helpers ---------- */
const K = (k) => ({ a: 0, k });

const EASES = {
  io: { o: [0.55, 0], i: [0.45, 1] },
  out: { o: [0.15, 0.6], i: [0.25, 1] },
  lin: { o: [0, 0], i: [1, 1] },
};

/** Animirano svojstvo iz liste [frame, vrednost]. */
function A(frames, ease = 'io') {
  const e = EASES[ease];
  return {
    a: 1,
    k: frames.map(([t, v], idx) => {
      const s = Array.isArray(v) ? v : [v];
      if (idx === frames.length - 1) return { t, s };
      const n = s.length;
      return {
        i: { x: Array(n).fill(e.i[0]), y: Array(n).fill(e.i[1]) },
        o: { x: Array(n).fill(e.o[0]), y: Array(n).fill(e.o[1]) },
        t,
        s,
      };
    }),
  };
}

const prop = (v) => (v && typeof v === 'object' && 'a' in v ? v : K(v));

const TR = (o = 100) => ({
  ty: 'tr',
  nm: 'Transform',
  p: K([0, 0]),
  a: K([0, 0]),
  s: K([100, 100]),
  r: K(0),
  o: prop(o),
  sk: K(0),
  sa: K(0),
});

const group = (nm, items, o = 100) => ({ ty: 'gr', nm, it: [...items, TR(o)] });

const path = (pts, closed = false) => ({
  ty: 'sh',
  nm: 'Path',
  d: 1,
  ks: K({ i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]), v: pts, c: closed }),
});

const rect = (size, pos, r = 0) => ({ ty: 'rc', nm: 'Rect', d: 1, s: prop(size), p: K(pos), r: prop(r) });
const ellipse = (size, pos) => ({ ty: 'el', nm: 'Ellipse', d: 1, s: K(size), p: K(pos) });
const stroke = (c, w, o = 100) => ({ ty: 'st', nm: 'Stroke', c: K(c), o: prop(o), w: K(w), lc: 2, lj: 2, ml: 4, bm: 0 });
const fill = (c, o = 100) => ({ ty: 'fl', nm: 'Fill', c: K(c), o: prop(o), r: 1, bm: 0 });
const trim = (s, e) => ({ ty: 'tm', nm: 'Trim', s: prop(s), e: prop(e), o: K(0), m: 1 });

let ind = 0;
const layer = (nm, shapes) => ({
  ddd: 0,
  ind: ++ind,
  ty: 4,
  nm,
  sr: 1,
  ks: { o: K(100), r: K(0), p: K([0, 0, 0]), a: K([0, 0, 0]), s: K([100, 100, 100]) },
  ao: 0,
  shapes,
  ip: 0,
  op: OP,
  st: 0,
  bm: 0,
});

/* ---------- Geometrija (gornja strana, ostale se dobijaju rotacijom) ---------- */
const r2 = (v) => Math.round(v * 100) / 100;

/** Rotacija tačke oko centra za q × 90° u smeru kazaljke. */
function rot([x, y], q) {
  let px = x;
  let py = y;
  for (let i = 0; i < q; i++) {
    const nx = C - (py - C);
    const ny = C + (px - C);
    px = nx;
    py = ny;
  }
  return [r2(px), r2(py)];
}

const BODY_SIZE = 88;
const PIN_OFFS = [-32, -16, 0, 16, 32];
const TOP_TRACES = [
  [[68, 46], [68, 34], [56, 22], [56, 13]],
  [[100, 46], [100, 13]],
  [[132, 46], [132, 34], [144, 22], [144, 13]],
];
const TOP_VIAS = [[56, 10], [100, 10], [144, 10]];

const traces = [];
const vias = [];
for (let q = 0; q < 4; q++) {
  TOP_TRACES.forEach((t) => traces.push(t.map((p) => rot(p, q))));
  TOP_VIAS.forEach((v) => vias.push(rot(v, q)));
}

const pins = [];
for (let q = 0; q < 4; q++) {
  PIN_OFFS.forEach((o) => {
    const c = rot([C + o, 51], q);
    pins.push({ pos: c, size: q % 2 ? [12, 5] : [5, 12] });
  });
}

/* Trenuci polaska signala po vezama (frame), raspoređeni da petlja bude čista. */
const T0 = [0, 92, 46, 138, 23, 115, 69, 150, 12, 104, 58, 132];

/* ---------- Slojevi (prvi u nizu je na vrhu) ---------- */
const layers = [];

// Procesorska jezgra
const cores = [
  [C - 7.5, C - 7.5],
  [C + 7.5, C - 7.5],
  [C + 7.5, C + 7.5],
  [C - 7.5, C + 7.5],
];
layers.push(
  layer('cores', [
    ...cores.map((p, k) =>
      group(`core-${k}`, [rect([11, 11], p, 1.5), fill(SIGNAL)], A([[k * 60, 10], [k * 60 + 12, 85], [k * 60 + 50, 10]]))
    ),
    group('core-outlines', [...cores.map((p) => rect([11, 11], p, 1.5)), stroke(SIGNAL, 0.6, 45)]),
  ])
);

// Die
layers.push(
  layer('die', [
    group('die', [rect([36, 36], [C, C], 3), stroke(SIGNAL, 1.1), fill(SIGNAL, 8)], A([[0, 60], [120, 100], [240, 60]])),
  ])
);

// Talasi energije
const ripple = (t) =>
  group(`ripple-${t}`, [
    rect(A([[t, [BODY_SIZE, BODY_SIZE]], [t + 110, [158, 158]]], 'out'), [C, C], A([[t, 9], [t + 110, 28]], 'out')),
    stroke(COPPER, 1, A([[t, 55], [t + 110, 0]], 'out')),
  ]);
layers.push(layer('ripples', [ripple(0), ripple(120)]));

// Kućište
layers.push(
  layer('body', [
    group('pin1', [ellipse([4.5, 4.5], [73, 73]), fill(COPPER, 90)]),
    group('bevel', [rect([78, 78], [C, C], 6), stroke(WHITE, 0.6, 9)]),
    group('package', [rect([BODY_SIZE, BODY_SIZE], [C, C], 9), stroke(COPPER, 1.4), fill(BODY)]),
  ])
);

// Pinovi
layers.push(layer('pins', [group('pins', [...pins.map((p) => rect(p.size, p.pos, 1)), fill(PIN, 85)])]));

// Bljesak vija kad signal stigne
layers.push(
  layer(
    'via-flash',
    vias.map((v, k) => group(`flash-${k}`, [ellipse([8, 8], v), fill(SIGNAL)], A([[T0[k] + 36, 0], [T0[k] + 46, 100], [T0[k] + 80, 0]])))
  )
);

// Vije
layers.push(layer('vias', [group('vias', [...vias.map((v) => ellipse([6.5, 6.5], v)), stroke(COPPER, 1.2), fill(BODY)])]));

// Signali
layers.push(
  layer(
    'pulses',
    traces.map((t, k) =>
      group(`pulse-${k}`, [
        path(t),
        trim(A([[T0[k] + 10, 0], [T0[k] + 52, 100]]), A([[T0[k], 0], [T0[k] + 42, 100]])),
        stroke(SIGNAL, 1.8),
      ])
    )
  )
);

// Veze
layers.push(layer('traces', [group('traces', [...traces.map((t) => path(t)), stroke(TRACE, 1.2, 45)])]));

const anim = {
  v: '5.9.0',
  fr: FR,
  ip: 0,
  op: OP,
  w: W,
  h: H,
  nm: 'INGEL U1 chip',
  ddd: 0,
  assets: [],
  layers,
  markers: [],
};

const json = JSON.stringify(anim);
mkdirSync(resolve(ROOT, 'assets/lottie'), { recursive: true });
mkdirSync(resolve(ROOT, 'assets/js'), { recursive: true });
writeFileSync(resolve(ROOT, 'assets/lottie/ingel-chip.json'), json);
writeFileSync(
  resolve(ROOT, 'assets/js/ingel-chip-data.js'),
  `/* Generisano: node tools/build-lottie.mjs — ne menjati ručno. */\nwindow.INGEL_CHIP = ${json};\n`
);
console.log(`Lottie: ${layers.length} slojeva, ${traces.length} veza, ${(json.length / 1024).toFixed(1)} KB`);
