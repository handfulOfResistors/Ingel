/**
 * INGEL — zajedničke interakcije (sve stranice) i interakcije početne strane.
 * Čist JavaScript, bez framework-a. Jedina biblioteka je lottie-web (CDN) za animaciju čipa.
 * Svaki modul proverava da li njegov deo stranice postoji, pa se isti fajl učitava svuda.
 * Interakcije podstranica (meni, pretraga, lista za upit, filteri) su u site.js.
 *
 * Sadržaj:
 *  1. Pomoćne funkcije
 *  2. Ikonice (ubacivanje + iscrtavanje)
 *  3. Header i mobilni meni
 *  4. Geometrija čipa (deli se sa Lottie animacijom) + footprint
 *  5. Hero: proceduralne veze, reflektor, koordinate
 *  6. Lottie pratilac: čip izlazi iz ležišta i prati skrol po šini
 *  7. Interaktivna ploča (Mogućnosti)
 *  8. Proces
 *  9. Forma
 * 10. Pojavljivanje, sjaj, marquee
 * 11. Modeli proizvoda (opis uz čip, "+N")
 * 12. Brojači u hero sekciji
 * 13. Hronologija, pokretanje
 */
(() => {
  'use strict';

  /* ======================================================================
     1. Pomoćne funkcije
     ====================================================================== */
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }

  const toD = (pts) => 'M' + pts.map((p) => `${+p[0].toFixed(2)} ${+p[1].toFixed(2)}`).join('L');

  /** Deterministički generator slučajnih brojeva — isti raspored veza pri svakom učitavanju. */
  function mulberry32(seed) {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const smooth = () => (reduced ? 'auto' : 'smooth');

  /* ======================================================================
     2. Ikonice
     ====================================================================== */
  function renderIcons(root = document) {
    const set = window.INGEL_ICONS || {};
    $$('i[data-icon]', root).forEach((ph) => {
      const name = ph.dataset.icon;
      const body = set[name];
      if (!body) return;
      const svg = svgEl('svg', {
        viewBox: '0 0 48 48',
        class: `ico ico--${name}`,
        'aria-hidden': 'true',
        focusable: 'false',
      });
      svg.innerHTML = body;
      let i = 0;
      svg.querySelectorAll('path, circle, rect, line, polyline, polygon').forEach((n) => {
        if (n.classList.contains('dot')) return;
        n.setAttribute('pathLength', '1');
        n.style.setProperty('--i', i++);
      });
      ph.replaceWith(svg);
    });
  }

  const DRAW_HOSTS =
    '.svc, .ind, .tl__item, .cinfo li, .proc__step, .ccard, .duo__list li, .ptile, .pcard, .pcard-hero, .pnote, .alist li, .ktoc li, .iso, .mega__progs li, .award';

  /** Ponovo "iscrtava" ikonice unutar elementa, potez po potez. */
  function draw(host) {
    if (reduced || !host || host._drawing) return;
    host._drawing = true;
    host.classList.remove('draw');
    void host.offsetWidth;
    host.classList.add('draw');
    setTimeout(() => (host._drawing = false), 900);
  }

  function initDraw() {
    $$(DRAW_HOSTS).forEach((h) => {
      h.addEventListener('pointerenter', () => draw(h));
      h.addEventListener('focusin', () => draw(h));
    });
  }

  /* ======================================================================
     3. Header i mobilni meni
     ====================================================================== */
  function initHeader() {
    const hdr = $('[data-hdr]');
    const burger = $('[data-burger]');
    const mnav = $('[data-mnav]');

    const setOpen = (open) => {
      hdr.classList.toggle('is-open', open);
      document.documentElement.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Zatvori meni' : 'Otvori meni');
    };
    burger.addEventListener('click', () => setOpen(!hdr.classList.contains('is-open')));
    $$('a', mnav).forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setOpen(false);
    });
    // Meni postoji samo do 960px; pri širenju prozora se zatvara (i otključava skrol).
    window.matchMedia('(min-width: 961px)').addEventListener('change', (e) => {
      if (e.matches) setOpen(false);
    });

    return () => hdr.classList.toggle('is-scrolled', window.scrollY > 8);
  }

  /* ======================================================================
     4. Geometrija čipa — ista kao u tools/build-lottie.mjs
     ====================================================================== */
  const CHIP = (() => {
    const C = 100;
    const rot = (p, q) => {
      let [x, y] = p;
      for (let i = 0; i < q; i++) [x, y] = [C - (y - C), C + (x - C)];
      return [x, y];
    };
    const TOP_TRACES = [
      [[68, 46], [68, 34], [56, 22], [56, 13]],
      [[100, 46], [100, 13]],
      [[132, 46], [132, 34], [144, 22], [144, 13]],
    ];
    const TOP_VIAS = [[56, 10], [100, 10], [144, 10]];
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const traces = [];
    const vias = [];
    const dirs = [];
    const pins = [];
    for (let q = 0; q < 4; q++) {
      TOP_TRACES.forEach((t) => traces.push(t.map((p) => rot(p, q))));
      TOP_VIAS.forEach((v) => {
        vias.push(rot(v, q));
        dirs.push(DIRS[q]);
      });
      [-32, -16, 0, 16, 32].forEach((o) =>
        pins.push({ c: rot([C + o, 51], q), w: q % 2 ? 12 : 5, h: q % 2 ? 5 : 12 })
      );
    }
    return { traces, vias, dirs, pins };
  })();

  /** Crta footprint (ležište) čipa; withBody = statična zamena ako Lottie ne može da se učita. */
  function drawChipArt(svg, withBody) {
    if (!svg) return;
    svg.textContent = '';
    if (!withBody) svgEl('rect', { x: 40, y: 40, width: 120, height: 120, rx: 10, class: 'fp-court' }, svg);
    CHIP.traces.forEach((t) => svgEl('path', { d: toD(t), class: 'fp-trace' }, svg));
    CHIP.pins.forEach((p) =>
      svgEl('rect', { x: p.c[0] - p.w / 2 - 1, y: p.c[1] - p.h / 2 - 1, width: p.w + 2, height: p.h + 2, rx: 1.2, class: 'fp-pad' }, svg)
    );
    CHIP.vias.forEach((v) => svgEl('circle', { cx: v[0], cy: v[1], r: 3.25, class: 'fp-via' }, svg));

    if (withBody) {
      svgEl('rect', { x: 56, y: 56, width: 88, height: 88, rx: 9, fill: '#0d1117', stroke: '#f2a65a', 'stroke-width': 1.4 }, svg);
      svgEl('rect', { x: 82, y: 82, width: 36, height: 36, rx: 3, fill: 'rgba(92,225,230,.08)', stroke: '#5ce1e6', 'stroke-width': 1.1 }, svg);
      svgEl('circle', { cx: 73, cy: 73, r: 2.25, fill: '#f2a65a' }, svg);
    } else {
      // izloženi termalni pad sa vijama i sitotisak
      svgEl('rect', { x: 78, y: 78, width: 44, height: 44, rx: 3, class: 'fp-pad' }, svg);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) svgEl('circle', { cx: 88 + i * 12, cy: 88 + j * 12, r: 2, class: 'fp-ep-via' }, svg);
      svgEl('circle', { cx: 50, cy: 50, r: 1.8, class: 'fp-silk-dot' }, svg);
      const t = svgEl('text', { x: 157, y: 36, class: 'fp-silk' }, svg);
      t.textContent = 'U1';
    }
  }

  /* ======================================================================
     5. Hero: proceduralne bakarne veze + reflektor + koordinate
     ====================================================================== */
  /** Rutira vezu pod 0°/45° (kao u PCB alatima) od tačke prema spolja. */
  function route(start, dir, bias, rnd, W, H, maxLen) {
    let [x, y] = start;
    const [dx, dy] = dir;
    const pts = [[x, y]];
    let len = 0;
    let seg = 16 + rnd() * 40;
    x += dx * seg;
    y += dy * seg;
    pts.push([x, y]);
    len += seg;
    let guard = 0;
    while (len < maxLen && x > -40 && x < W + 40 && y > -40 && y < H + 40 && guard++ < 12) {
      const side = bias || (rnd() < 0.5 ? -1 : 1);
      const jog = bias ? 14 + rnd() * 34 : 8 + rnd() * 16;
      const px = -dy * side;
      const py = dx * side;
      x += (dx + px) * jog;
      y += (dy + py) * jog;
      pts.push([x, y]);
      len += jog * Math.SQRT2;
      seg = 40 + rnd() * 130;
      x += dx * seg;
      y += dy * seg;
      pts.push([x, y]);
      len += seg;
    }
    return pts;
  }

  function initHero() {
    const hero = $('.hero');
    const slot = $('[data-chip-slot]');
    if (!hero || !slot) return { build() {} };

    const base = $('[data-traces-base]');
    const lit = $('[data-traces-lit]');
    const litWrap = $('[data-hero-lit]');
    const cross = $('[data-cross]');
    const rx = $('[data-rx]');
    const ry = $('[data-ry]');

    let anims = [];
    let geo = null;
    let lastSize = '';

    function build(force) {
      const hr = hero.getBoundingClientRect();
      const sr = slot.getBoundingClientRect();
      const W = hr.width;
      const H = hr.height;
      const size = `${Math.round(W)}x${Math.round(H / 100)}`;
      if (!force && size === lastSize) return;
      lastSize = size;

      anims.forEach((a) => a.cancel());
      anims = [];

      const k = sr.width / 200;
      const ox = sr.left - hr.left;
      const oy = sr.top - hr.top;
      geo = { k, cx: ox + sr.width / 2, cy: oy + sr.height / 2 };

      [base, lit].forEach((s) => {
        s.textContent = '';
        s.setAttribute('viewBox', `0 0 ${W} ${H}`);
      });

      const rnd = mulberry32(1337);
      const routes = [];

      // Veze koje izlaze iz vija čipa
      CHIP.vias.forEach((v, i) => {
        const bias = [-1, 0, 1][i % 3];
        routes.push({
          pts: route([ox + v[0] * k, oy + v[1] * k], CHIP.dirs[i], bias, rnd, W, H, 220 + rnd() * 700),
          chip: true,
        });
      });

      // Pozadinske veze sa vijama na oba kraja
      const keep = { x0: ox - 40, y0: oy - 40, x1: ox + sr.width + 40, y1: oy + sr.height + 40 };
      const inKeep = ([x, y]) => x > keep.x0 && x < keep.x1 && y > keep.y0 && y < keep.y1;
      const count = Math.round((W * H) / 52000);
      const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let tries = 0;
      while (routes.length < CHIP.vias.length + count && tries++ < count * 8) {
        const s = [Math.round((rnd() * W) / 24) * 24, Math.round((rnd() * H) / 24) * 24];
        if (inKeep(s)) continue;
        const pts = route(s, DIRS4[Math.floor(rnd() * 4)], rnd() < 0.5 ? -1 : 1, rnd, W, H, 90 + rnd() * 260);
        if (pts.some(inKeep)) continue;
        routes.push({ pts, startVia: true });
      }

      const inside = ([x, y]) => x > 4 && y > 4 && x < W - 4 && y < H - 4;
      routes.forEach((r) => {
        const d = toD(r.pts);
        const end = r.pts[r.pts.length - 1];
        [base, lit].forEach((s) => {
          svgEl('path', { d, class: 't' }, s);
          if (inside(end)) svgEl('circle', { cx: end[0], cy: end[1], r: 3.5, class: 'v' }, s);
          if (r.startVia) svgEl('circle', { cx: r.pts[0][0], cy: r.pts[0][1], r: 3.5, class: 'v' }, s);
        });

        // Signal koji putuje od čipa ka ivici
        if (r.chip && !reduced && typeof Element.prototype.animate === 'function') {
          const p = svgEl('path', { d, class: 'p' }, base);
          const L = p.getTotalLength();
          const seg = 34;
          p.style.strokeDasharray = `${seg}px ${L + seg}px`;
          p.style.strokeDashoffset = `${seg}px`;
          anims.push(
            p.animate(
              [
                { strokeDashoffset: `${seg}px` },
                { strokeDashoffset: `${-L}px`, offset: 0.55 },
                { strokeDashoffset: `${-L}px` },
              ],
              { duration: 2600 + L * 4, delay: rnd() * 4000, iterations: Infinity, easing: 'linear' }
            )
          );
        }
      });

      if (!cur.x) {
        cur.x = tgt.x = geo.cx;
        cur.y = tgt.y = geo.cy;
        paintLight();
      }
    }

    // Reflektor koji otkriva bakarne veze + nišan sa koordinatama (kao u EDA alatu)
    let pointerIn = false;
    let visible = true;
    let raf = 0;
    const cur = { x: 0, y: 0 };
    const tgt = { x: 0, y: 0 };
    const t0 = performance.now();

    const fmt = (v) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2).padStart(6, '0');

    function paintLight() {
      litWrap.style.setProperty('--mx', `${cur.x.toFixed(1)}px`);
      litWrap.style.setProperty('--my', `${cur.y.toFixed(1)}px`);
    }

    function loop(now) {
      raf = 0;
      if (!visible || !geo) return;
      if (!pointerIn) {
        const t = ((now - t0) / 1000) * 0.45;
        tgt.x = geo.cx + Math.cos(t) * geo.k * 160;
        tgt.y = geo.cy + Math.sin(t * 1.3) * geo.k * 120;
      }
      cur.x = lerp(cur.x, tgt.x, 0.12);
      cur.y = lerp(cur.y, tgt.y, 0.12);
      paintLight();
      raf = requestAnimationFrame(loop);
    }
    const start = () => {
      if (!reduced && !raf) raf = requestAnimationFrame(loop);
    };

    document.addEventListener(
      'pointermove',
      (e) => {
        if (!visible) return;
        const r = hero.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        pointerIn = x >= 0 && y >= 0 && x <= r.width && y <= r.height && e.pointerType === 'mouse';
        if (!pointerIn) {
          cross.classList.remove('is-on');
          return;
        }
        tgt.x = x;
        tgt.y = y;
        const g = 12;
        const sx = Math.round(x / g) * g;
        const sy = Math.round(y / g) * g;
        cross.style.setProperty('--cx', `${sx}px`);
        cross.style.setProperty('--cy', `${sy}px`);
        cross.classList.add('is-on');
        if (geo) {
          rx.textContent = fmt(((sx - geo.cx) / geo.k) * 0.1);
          ry.textContent = fmt(((geo.cy - sy) / geo.k) * 0.1);
        }
        if (reduced) {
          cur.x = x;
          cur.y = y;
          paintLight();
        }
      },
      { passive: true }
    );
    document.addEventListener('pointerleave', () => {
      pointerIn = false;
      cross.classList.remove('is-on');
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) start();
      }).observe(hero);
    }
    start();

    return { build };
  }

  /* ======================================================================
     6. Lottie pratilac
     U hero sekciji čip sedi u svom ležištu. Skrolovanjem "izleće" i smešta se
     na šinu sa desne strane (desktop) ili kao plutajuće dugme (mobilni),
     a zatim prati napredak kroz stranicu. Brzina animacije raste sa brzinom skrola.
     ====================================================================== */
  function initChip() {
    const chip = $('[data-chip]');
    const holder = $('[data-chip-lottie]');
    const slot = $('[data-chip-slot]');
    const hero = $('.hero');
    const home = !!(slot && hero);
    const megaBtn = $('[data-mega-btn]');
    if (!chip) return { measure() {}, update() {} };
    const label = $('[data-chip-label]');
    const ring = $('[data-chip-ring]');
    const rail = $('[data-rail-el]');
    const railFill = $('[data-rail-fill]');
    const railNodes = $('[data-rail-nodes]');
    const sections = $$('[data-rail]');
    const navLinks = $$('[data-nav] a');

    let anim = null;
    if (window.lottie && window.INGEL_CHIP) {
      anim = window.lottie.loadAnimation({
        container: holder,
        renderer: 'svg',
        loop: true,
        autoplay: !reduced,
        animationData: window.INGEL_CHIP,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
      });
      if (reduced) anim.addEventListener('DOMLoaded', () => anim.goToAndStop(100, true));
    } else {
      drawChipArt(svgEl('svg', { viewBox: '0 0 200 200' }, holder), true);
    }

    // Čvorovi na šini (test tačke TP1…TP7)
    const nodes = sections.map((sec) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.innerHTML = `<span><b>${sec.dataset.rail}</b>${sec.dataset.railLabel}</span>`;
      b.addEventListener('click', () => sec.scrollIntoView({ behavior: smooth() }));
      li.appendChild(b);
      railNodes.appendChild(li);
      return li;
    });

    const RAIL_X = 34; // razmak centra šine od desne ivice (isto kao .rail u CSS-u)
    const DOCK = 48; // veličina čipa na šini
    let docMax = 1;
    let secTops = [];
    let mode = 'rail';
    let railTop = 0;
    let railH = 0;
    let labelRoom = 0;

    function measure() {
      docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      secTops = sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
      nodes.forEach((li, i) => (li.style.top = `${clamp(secTops[i] / docMax, 0, 1) * 100}%`));
      mode = window.innerWidth >= 1240 ? 'rail' : 'float';
      railTop = window.innerHeight * 0.22;
      railH = window.innerHeight * 0.56;
      chip.classList.toggle('is-float', mode === 'float');
      // Oznaka sekcije se sama pojavljuje samo ako ima mesta između sadržaja i šine
      const box = ($('.hero .container') || $('main .container') || document.body).getBoundingClientRect();
      labelRoom = document.documentElement.clientWidth - RAIL_X - DOCK / 2 - 22 - box.right;
    }

    // Brzina Lottie animacije prati brzinu skrola
    let speed = 1;
    let targetSpeed = 1;
    let hover = false;
    let speedRaf = 0;
    let idleTimer = 0;
    function stepSpeed() {
      const goal = hover ? Math.max(targetSpeed, 2.4) : targetSpeed;
      speed = lerp(speed, goal, 0.08);
      if (Math.abs(speed - goal) < 0.01) {
        speed = goal;
        speedRaf = 0;
      } else {
        speedRaf = requestAnimationFrame(stepSpeed);
      }
      anim.setSpeed(speed);
    }
    function runSpeed() {
      if (anim && !reduced && !speedRaf) speedRaf = requestAnimationFrame(stepSpeed);
    }

    let lastActive = -1;
    let labelTimer = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let docked = null;

    function update() {
      const y = window.scrollY;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      // Na podstranicama nema ležišta: čip je odmah na šini (ili plutajuće dugme)
      const p = home ? clamp(y / (hero.offsetHeight * 0.55), 0, 1) : 1;
      const e = easeInOut(p);
      const prog = clamp(y / docMax, 0, 1);
      const sr = home ? slot.getBoundingClientRect() : null;

      let tx;
      let ty;
      let ts;
      if (mode === 'rail') {
        ts = DOCK;
        tx = vw - RAIL_X;
        ty = railTop + railH * prog;
      } else {
        ts = 50;
        tx = vw - 22 - ts / 2;
        ty = vh - 22 - ts / 2;
      }
      const s = sr ? lerp(sr.width, ts, e) : ts;
      const x = (sr ? lerp(sr.left + sr.width / 2, tx, e) : tx) - s / 2;
      const yy = (sr ? lerp(sr.top + sr.height / 2, ty, e) : ty) - s / 2;
      chip.style.width = `${s.toFixed(2)}px`;
      chip.style.height = `${s.toFixed(2)}px`;
      chip.style.transform = `translate3d(${x.toFixed(2)}px, ${yy.toFixed(2)}px, 0)`;

      const isDocked = p >= 1;
      if (isDocked !== docked) {
        docked = isDocked;
        chip.classList.toggle('is-docked', docked);
        chip.setAttribute('aria-label', docked ? 'Nazad na vrh' : 'Pređite na proizvode');
      }

      rail.classList.toggle('is-on', p > 0.6);
      railFill.style.height = `${prog * 100}%`;
      ring.style.strokeDashoffset = String(1 - prog);
      nodes.forEach((li, i) => li.classList.toggle('is-passed', secTops[i] / docMax <= prog + 0.002));

      // Aktivna sekcija → oznaka pored čipa + navigacija
      let active = 0;
      for (let i = 0; i < secTops.length; i++) if (secTops[i] <= y + vh * 0.4) active = i;
      if (active !== lastActive) {
        lastActive = active;
        const sec = sections[active];
        label.innerHTML = `<b>${sec.dataset.rail}</b>${sec.dataset.railLabel}`;
        navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${sec.id}`));
        if (megaBtn && home) megaBtn.classList.toggle('is-active', sec.id === 'proizvodi');
        if (docked && mode === 'rail' && labelRoom > label.offsetWidth + 8) {
          chip.classList.add('show-label');
          clearTimeout(labelTimer);
          labelTimer = setTimeout(() => chip.classList.remove('show-label'), 1700);
        }
      }

      // Brzina skrola → brzina animacije
      const now = performance.now();
      const v = Math.abs(y - lastY) / Math.max(16, now - lastT);
      lastY = y;
      lastT = now;
      targetSpeed = clamp(1 + v * 2.2, 1, 3.4);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        targetSpeed = 1;
        runSpeed();
      }, 140);
      runSpeed();
    }

    chip.addEventListener('click', () => {
      const target = $('#proizvodi');
      if (docked || !target) window.scrollTo({ top: 0, behavior: smooth() });
      else target.scrollIntoView({ behavior: smooth() });
    });
    chip.addEventListener('pointerenter', () => {
      hover = true;
      runSpeed();
    });
    chip.addEventListener('pointerleave', () => {
      hover = false;
      runSpeed();
    });

    // Podstranice: čip "sleće" na šinu pri učitavanju
    if (!home && !reduced) {
      chip.classList.add('is-landing');
      chip.addEventListener('animationend', () => chip.classList.remove('is-landing'), { once: true });
    }

    measure();
    update();
    return { measure, update };
  }

  /* ======================================================================
     7. Interaktivna ploča
     ====================================================================== */
  const PARTS = {
    mcu: {
      ref: 'U1',
      name: 'Mikroprocesorsko upravljanje',
      text: 'Mikroprocesorski automati, takteri i vremenska relea sa preciznim podešavanjem vremena i digitalnim prikazom.',
      tags: ['MC-VR', 'MC-VT', 'MC-U', 'DBF-53'],
    },
    pwr: {
      ref: 'PWR',
      name: 'Napajanje i konverzija',
      text: 'Stabilisani izvori, punjači akumulatora i pretvarači napona, od laboratorijskih izvora do DC-DC konvertora od 1200 W i čopera za lokomotive.',
      tags: ['ILSI serija', 'DC-DC 1200 W', 'APA serija', 'GTO-11M'],
    },
    rel: {
      ref: 'K1',
      name: 'Relejni izlazi',
      text: 'Relejni pojačavači i izlazni stepeni koji pouzdano upravljaju potrošačima i signalizacijom, od pomoćnih relea do relea zvezda-trougao i dvoručne komande.',
      tags: ['IL ZI 303X', 'IL TER 4101', 'RZT', 'RDK'],
    },
    afe: {
      ref: 'U4',
      name: 'Merenje i zaštita',
      text: 'Merenje napona, struje, temperature i stanja faza: davači mernih vrednosti, detektori asimetrije i redosleda faza, termo i prekostrujna zaštita.',
      tags: ['IL RYUC / RYIM', 'DAF · DRF', 'TZR', 'IR-1'],
    },
    conn: {
      ref: 'J1',
      name: 'Priključci za teške uslove',
      text: 'Uređaji za 72 V i 110 V DC sisteme na voznim sredstvima i za trofazne mreže niskog napona, sa zaštitom od podnapona i nadnapona.',
      tags: ['72 / 110 V DC', 'Trofazna mreža', 'PR · NR'],
    },
    dbg: {
      ref: 'J2',
      name: 'Ispitivanje i atesti',
      text: 'Kvalitet potvrđuju atesti akreditovanih laboratorija, EPS-a, ŽTP-a i Zajednice JŽ. Za železnicu proizvodimo i automatsku elektronsku probnicu IAEP-96010.',
      tags: ['IAEP-96010', 'ISO 9001', 'Atest ŽTP', 'Atest EPS'],
    },
  };
  const PART_ORDER = ['mcu', 'pwr', 'rel', 'afe', 'conn', 'dbg'];

  const BOARD_TRACES = [
    // J1 → MCU (lepeza sa paralelnim dijagonalama)
    ...[[196, 187.5], [220, 198.5], [244, 209.5], [268, 220.5]].map(([yj, ym]) => ({
      net: ['conn', 'mcu'],
      pts: [[47, yj], [250 - (yj - ym), yj], [250, ym], [281, ym]],
    })),
    // J1 → napajanje
    { net: ['conn', 'pwr'], w: 'thick', pts: [[40, 299], [40, 330], [62, 352], [96, 352]] },
    // unutar napajanja
    { net: ['pwr'], w: 'thick', pts: [[160, 356], [174, 356]] },
    { net: ['pwr'], w: 'thick', pts: [[224, 348], [233, 348]] },
    { net: ['pwr'], w: 'thick', pts: [[246, 361], [246, 379]] },
    // napajanje → MCU, napajanje → AFE
    { net: ['pwr', 'mcu'], w: 'mid', pts: [[259, 348], [291.5, 348], [305.5, 334], [305.5, 289]] },
    { net: ['pwr', 'afe'], w: 'thick', pts: [[259, 392], [512, 392]] },
    // J2 (debug) → MCU
    { net: ['dbg', 'mcu'], pts: [[260, 76], [293.5, 76], [305.5, 88], [305.5, 141]] },
    { net: ['dbg', 'mcu'], pts: [[260, 65], [304.5, 65], [316.5, 77], [316.5, 141]] },
    { net: ['dbg', 'mcu'], pts: [[260, 54], [315.5, 54], [327.5, 66], [327.5, 141]] },
    // MCU → relej
    { net: ['mcu', 'rel'], pts: [[382.5, 141], [382.5, 100], [394.5, 88], [516, 88]] },
    { net: ['mcu', 'rel'], pts: [[393.5, 141], [393.5, 111], [405.5, 99], [516, 99]] },
    { net: ['mcu', 'rel'], pts: [[404.5, 141], [404.5, 122], [416.5, 110], [516, 110]] },
    // MCU → AFE
    { net: ['mcu', 'afe'], pts: [[429, 231.5], [456.5, 231.5], [480, 255], [512, 255]] },
    { net: ['mcu', 'afe'], pts: [[429, 242.5], [459.5, 242.5], [480, 263], [512, 263]] },
    { net: ['mcu', 'afe'], pts: [[429, 253.5], [462.5, 253.5], [480, 271], [512, 271]] },
    { net: ['mcu', 'afe'], pts: [[429, 264.5], [438.5, 264.5], [495, 321], [512, 321]] },
    // unutar AFE
    { net: ['afe'], pts: [[584, 263], [598, 263], [611, 276]] },
    { net: ['afe'], pts: [[584, 329], [596, 329], [610, 315]] },
    { net: ['afe'], pts: [[548, 286], [548, 306]] },
    // MCU → memorija
    ...[338.5, 349.5, 360.5, 371.5].map((x) => ({ net: ['mcu'], pts: [[x, 289], [x, 319]] })),
  ];

  const BOARD_VIAS = [
    [200, 128], [232, 128], [120, 110], [470, 200], [470, 312], [110, 300],
    [150, 300], [600, 200], [660, 200], [300, 420], [450, 420], [560, 420],
  ];

  function buildBoard() {
    const svg = $('[data-board]');
    if (!svg) return;

    const defs = svgEl('defs', null, svg);
    const pat = svgEl('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 7, class: 'b-hatch' }, pat);

    const text = (g, str, x, y, cls, anchor) => {
      const t = svgEl('text', { x, y, class: cls }, g);
      if (anchor) t.setAttribute('text-anchor', anchor);
      t.textContent = str;
      return t;
    };
    const line = (g, x1, y1, x2, y2, cls = 'p-pin') => svgEl('line', { x1, y1, x2, y2, class: cls }, g);
    const rect = (g, x, y, width, height, rx, cls) => svgEl('rect', { x, y, width, height, rx, class: cls }, g);
    const circle = (g, cx, cy, r, cls) => svgEl('circle', { cx, cy, r, class: cls }, g);

    // Ploča
    rect(svg, 10, 10, 700, 440, 22, 'b-pcb');
    rect(svg, 22, 22, 676, 416, 14, 'b-pour');
    [[40, 40], [680, 40], [40, 420], [680, 420]].forEach(([x, y]) => circle(svg, x, y, 10, 'b-hole'));
    text(svg, 'INGEL  ·  ING-0247  ·  REV B', 64, 441, 'b-silk');

    // Veze
    const gT = svgEl('g', null, svg);
    const gF = svgEl('g', null, svg);
    const traceEls = BOARD_TRACES.map((t) => {
      const d = toD(t.pts);
      const a = svgEl('path', { d, class: `b-trace${t.w ? ` is-${t.w}` : ''}` }, gT);
      const b = svgEl('path', { d, class: `b-flow${t.w === 'thick' ? ' is-thick' : ''}` }, gF);
      return { net: t.net, els: [a, b] };
    });
    BOARD_VIAS.forEach(([x, y]) => circle(svg, x, y, 4.5, 'b-via'));

    // Komponente
    const gParts = svgEl('g', null, svg);
    const partEls = {};
    const part = (id, court) => {
      const d = PARTS[id];
      const g = svgEl('g', { class: 'part', 'data-part': id, tabindex: '0', role: 'button', 'aria-label': `${d.ref}: ${d.name}` }, gParts);
      rect(g, court[0], court[1], court[2], court[3], 8, 'p-court');
      partEls[id] = g;
      return g;
    };

    // Memorija (dekorativna)
    const mem = svgEl('g', { class: 'deco' }, gParts);
    for (let i = 0; i < 6; i++) {
      const x = 338.5 + i * 11;
      line(mem, x, 319, x, 326);
      line(mem, x, 370, x, 377);
    }
    rect(mem, 330, 326, 70, 44, 3, 'p-body');
    text(mem, 'U2', 365, 352, 'p-label', 'middle');

    // U1 — MCU
    const mcu = part('mcu', [276, 136, 158, 158]);
    for (let i = 0; i < 10; i++) {
      const c = 165.5 + i * 11;
      line(mcu, 281, c, 290, c);
      line(mcu, 420, c, 429, c);
      line(mcu, c, 141, c, 150);
      line(mcu, c, 280, c, 289);
    }
    rect(mcu, 290, 150, 130, 130, 6, 'p-body');
    rect(mcu, 314, 174, 82, 82, 3, 'p-dash');
    circle(mcu, 302, 162, 3, 'p-mark');
    text(mcu, 'U1', 355, 212, 'p-label', 'middle');
    text(mcu, 'MCU', 355, 230, 'p-sub', 'middle');

    // PWR — napajanje
    const pwr = part('pwr', [88, 318, 182, 102]);
    rect(pwr, 96, 330, 64, 64, 10, 'p-body');
    circle(pwr, 128, 362, 20, 'p-detail');
    circle(pwr, 128, 362, 8, 'p-detail');
    [348, 356, 364].forEach((y) => {
      line(pwr, 174, y, 180, y);
      line(pwr, 218, y, 224, y);
    });
    rect(pwr, 180, 340, 38, 32, 3, 'p-body');
    [[246, 348], [246, 392]].forEach(([x, y]) => {
      circle(pwr, x, y, 13, 'p-body');
      circle(pwr, x, y, 8, 'p-detail');
      svgEl('path', { d: `M${x - 3} ${y}h6M${x} ${y - 3}v6`, class: 'p-detail' }, pwr);
    });
    rect(pwr, 180, 384, 16, 9, 2, 'p-body');
    rect(pwr, 200, 384, 16, 9, 2, 'p-body');
    text(pwr, 'PWR', 96, 412, 'p-label');
    text(pwr, '110V DC', 134, 412, 'p-sub');

    // K1 — relej (namotaj, mehanička veza, preklopni kontakt)
    const rel = part('rel', [508, 28, 190, 140]);
    [88, 99, 110].forEach((y) => rect(rel, 512, y - 3, 12, 6, 1, 'p-pad'));
    rect(rel, 520, 36, 170, 124, 6, 'p-body');
    rect(rel, 532, 74, 30, 64, 2, 'p-detail');
    svgEl('path', { d: 'M532 138L562 74', class: 'p-detail' }, rel);
    svgEl('path', { d: 'M562 106H600', class: 'p-dash' }, rel);
    svgEl('path', { d: 'M612 146V126L636 104M630 96H652M641 96V80', class: 'p-ant' }, rel);
    circle(rel, 612, 126, 2.5, 'p-mark');
    text(rel, 'K1', 536, 60, 'p-label');
    text(rel, '110V DC', 562, 60, 'p-sub');

    // U4 — analogni front-end i senzor
    const afe = part('afe', [502, 228, 196, 176]);
    [[248, [255, 263, 271, 279]], [306, [313, 321, 329, 337]]].forEach(([top, ys]) => {
      ys.forEach((y) => {
        line(afe, 512, y, 520, y);
        line(afe, 576, y, 584, y);
      });
      rect(afe, 520, top, 56, 38, 3, 'p-body');
    });
    circle(afe, 642, 298, 36, 'p-body');
    circle(afe, 642, 298, 24, 'p-dash');
    circle(afe, 642, 298, 4, 'p-mark');
    [520, 540, 560, 580].forEach((x) => rect(afe, x, 364, 14, 8, 2, 'p-body'));
    rect(afe, 508, 388, 10, 8, 1, 'p-pad');
    text(afe, 'U4', 520, 242, 'p-label');
    text(afe, 'MERENJE', 546, 242, 'p-sub');

    // J1 — konektor
    const conn = part('conn', [12, 142, 62, 176]);
    rect(conn, 16, 150, 48, 160, 6, 'p-body');
    for (let i = 0; i < 6; i++) {
      circle(conn, 40, 172 + i * 24, 7, 'p-pad');
      circle(conn, 40, 172 + i * 24, 3, 'p-hole');
    }
    text(conn, 'J1', 82, 168, 'p-label');
    text(conn, '72/110V', 82, 182, 'p-sub');

    // J2 — debug konektor
    const dbg = part('dbg', [142, 32, 126, 62]);
    rect(dbg, 150, 40, 110, 46, 4, 'p-body');
    for (let i = 0; i < 5; i++) {
      [52, 74].forEach((y, row) => {
        const x = 165 + i * 20;
        if (i === 0 && row === 0) rect(dbg, x - 5, y - 5, 10, 10, 1, 'p-pad');
        else circle(dbg, x, y, 5, 'p-pad');
        circle(dbg, x, y, 2, 'p-hole');
      });
    }
    text(dbg, 'J2', 150, 112, 'p-label');
    text(dbg, 'TEST', 176, 112, 'p-sub');

    // Lista i kartica
    const list = $('[data-parts-list]');
    const card = $('[data-part-card]');
    card.id = 'part-card';
    card.setAttribute('role', 'tabpanel');
    const btns = {};
    PART_ORDER.forEach((id) => {
      const d = PARTS[id];
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" role="tab" aria-selected="false" aria-controls="part-card" data-part="${id}"><span class="ref">${d.ref}</span>${d.name}<i data-icon="arrow-right"></i></button>`;
      list.appendChild(li);
      btns[id] = li.firstElementChild;
    });
    renderIcons(list);

    let active = null;
    let auto = !reduced;
    let autoTimer = 0;

    function setPart(id) {
      if (id === active) return;
      active = id;
      svg.classList.add('has-active');
      Object.entries(partEls).forEach(([k, g]) => g.classList.toggle('is-active', k === id));
      traceEls.forEach((t) => {
        const on = t.net.includes(id);
        t.els.forEach((el) => el.classList.toggle('is-lit', on));
      });
      Object.entries(btns).forEach(([k, b]) => {
        b.setAttribute('aria-selected', String(k === id));
        b.tabIndex = k === id ? 0 : -1;
      });
      const d = PARTS[id];
      card.classList.remove('is-in');
      card.innerHTML = `<p class="part-card__ref"><b>${d.ref}</b><span>Blok ${PART_ORDER.indexOf(id) + 1} / ${PART_ORDER.length}</span></p><h3>${d.name}</h3><p>${d.text}</p><ul class="tags">${d.tags.map((t) => `<li>${t}</li>`).join('')}</ul>`;
      void card.offsetWidth;
      card.classList.add('is-in');
    }

    const userPick = (id) => {
      auto = false;
      clearInterval(autoTimer);
      setPart(id);
    };

    Object.entries(partEls).forEach(([id, g]) => {
      g.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && userPick(id));
      g.addEventListener('click', () => userPick(id));
      g.addEventListener('focus', () => userPick(id));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          userPick(id);
        }
      });
    });
    Object.entries(btns).forEach(([id, b]) => b.addEventListener('click', () => userPick(id)));
    list.addEventListener('keydown', (e) => {
      if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      const dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      const next = PART_ORDER[(PART_ORDER.indexOf(active) + dir + PART_ORDER.length) % PART_ORDER.length];
      userPick(next);
      btns[next].focus();
    });

    setPart('mcu');

    // Dok korisnik ne preuzme kontrolu, ploča sama prolazi kroz blokove
    if ('IntersectionObserver' in window && auto) {
      new IntersectionObserver(
        ([e]) => {
          clearInterval(autoTimer);
          if (e.isIntersecting && auto) {
            autoTimer = setInterval(() => {
              const next = PART_ORDER[(PART_ORDER.indexOf(active) + 1) % PART_ORDER.length];
              setPart(next);
            }, 3400);
          }
        },
        { threshold: 0.35 }
      ).observe(svg);
    }
  }

  /* ======================================================================
     8. Proces
     ====================================================================== */
  const STEPS = [
    {
      icon: 'schematic',
      title: 'Projektovanje',
      text: 'Uređaj projektujemo prema zahtevima primene i važećim standardima, bilo da je reč o sopstvenom proizvodu ili o inženjeringu po zahtevu.',
      out: ['Električna šema i štampana ploča', 'Dizajnerski i ergonomski oblikovano kućište', 'Tehnička dokumentacija'],
    },
    {
      icon: 'scope',
      title: 'Prototip i ispitivanje',
      text: 'Izrađujemo prototip i ispitujemo ga pre nego što uređaj uđe u serijsku proizvodnju.',
      out: ['Funkcionalni prototip', 'Ispitivanje funkcija i zaštita', 'Korekcije pre serije'],
    },
    {
      icon: 'shield',
      title: 'Atestiranje',
      text: 'Proizvode atestiraju međunarodne akreditovane laboratorije, a uređaje za železnicu i energetiku i ŽTP Beograd, Zajednica JŽ i EPS „Elektroistok“.',
      out: ['Atesti akreditovanih laboratorija', 'Rešenja o primeni na voznim sredstvima', 'Atest EPS-a'],
    },
    {
      icon: 'factory',
      title: 'Serijska proizvodnja',
      text: 'Serijsku proizvodnju organizujemo u skladu sa sistemom kvaliteta ISO 9001, koji primenjujemo od 1998. godine.',
      out: ['Serijska proizvodnja', 'Kontrola kvaliteta po ISO 9001', 'Katalozi i prospekti'],
    },
    {
      icon: 'cycle',
      title: 'Servis i podrška',
      text: 'Servisiramo uređaje koje proizvodimo i ostajemo na raspolaganju kupcima tokom radnog veka uređaja.',
      out: ['Servis uređaja', 'Tehnička podrška', 'Inženjering po zahtevu'],
    },
  ];

  function initProcess() {
    const root = $('[data-proc]');
    if (!root) return;
    const track = $('.proc__track', root);
    const fill = $('[data-proc-fill]', root);
    const panel = $('[data-proc-panel]', root);
    panel.id = 'proc-panel';
    panel.setAttribute('role', 'tabpanel');

    const items = STEPS.map((s, i) => {
      const li = document.createElement('li');
      li.className = 'proc__step';
      li.innerHTML = `<button type="button" role="tab" aria-selected="false" aria-controls="proc-panel"><span class="proc__node"><svg class="proc__ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="38" pathLength="1"/></svg><i data-icon="${s.icon}"></i></span><span class="proc__num">0${i + 1}</span><span class="proc__name">${s.title}</span></button>`;
      track.appendChild(li);
      return li;
    });
    renderIcons(track);

    let cur = -1;
    let auto = !reduced;
    let inView = false;

    function go(i) {
      cur = i;
      items.forEach((li, k) => {
        li.classList.toggle('is-active', k === i);
        li.classList.toggle('is-done', k < i);
        li.classList.remove('is-timing');
        const b = li.firstElementChild;
        b.setAttribute('aria-selected', String(k === i));
        b.tabIndex = k === i ? 0 : -1;
      });
      fill.style.width = `${(i / (STEPS.length - 1)) * 100}%`;

      const s = STEPS[i];
      panel.classList.remove('is-in');
      panel.innerHTML = `<div><p class="proc__big"><span>FAZA 0${i + 1} / 0${STEPS.length}</span></p><h3>${s.title}</h3><p>${s.text}</p></div><div class="proc__out"><h4>Rezultat faze</h4><ul>${s.out.map((o) => `<li><i data-icon="check"></i>${o}</li>`).join('')}</ul></div>`;
      renderIcons(panel);
      void panel.offsetWidth;
      panel.classList.add('is-in');
      draw(items[i]);
      draw(panel);

      if (auto && inView) {
        void items[i].offsetWidth;
        items[i].classList.add('is-timing');
      }
    }

    items.forEach((li, i) => {
      li.firstElementChild.addEventListener('click', () => {
        auto = false;
        go(i);
      });
      $('.proc__ring circle', li).addEventListener('animationend', () => {
        if (auto && cur === i) go((i + 1) % STEPS.length);
      });
    });

    track.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      auto = false;
      const next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + STEPS.length) % STEPS.length;
      go(next);
      items[next].firstElementChild.focus();
    });

    root.addEventListener('pointerenter', () => root.classList.add('is-paused'));
    root.addEventListener('pointerleave', () => root.classList.remove('is-paused'));

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        ([e]) => {
          inView = e.isIntersecting;
          root.classList.toggle('is-paused', !inView);
          if (inView && auto && !items[cur].classList.contains('is-timing')) items[cur].classList.add('is-timing');
        },
        { threshold: 0.4 }
      ).observe(root);
    }

    go(0);
  }

  /* ======================================================================
     9. Forma
     ====================================================================== */
  /** mailto: adresa sa temom, modelima, porukom i podacima pošiljaoca. */
  function mailtoFrom(form) {
    const fd = new FormData(form);
    const v = (k) => String(fd.get(k) || '').trim();
    const teme = fd.getAll('tema').join(', ');
    const head = [teme && `Tema: ${teme}`, v('modeli') && `Modeli: ${v('modeli')}`].filter(Boolean);
    const who = [v('ime'), v('kompanija'), v('telefon') && `Tel: ${v('telefon')}`, v('email')].filter(Boolean);
    const body = [...head, ...(head.length ? [''] : []), v('poruka'), '', '—', ...who].join('\n');
    const to = form.dataset.mailto || 'info@ingel.biz';
    const subject = `Upit sa sajta${teme ? ` — ${teme}` : ''}`;
    return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function initForm() {
    const form = $('[data-form]');
    if (!form) return;
    const done = $('[data-form-done]', form);
    const note = $('.cform__note', form);
    const btn = $('button[type="submit"]', form);
    const fields = $$('input[required], textarea[required]', form);

    const validate = (el) => {
      const v = el.value.trim();
      const ok = el.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) : v.length > 1;
      el.closest('.field').classList.toggle('is-invalid', !ok);
      return ok;
    };

    fields.forEach((el) => {
      el.addEventListener('blur', () => el.value && validate(el));
      el.addEventListener('input', () => el.closest('.field').classList.contains('is-invalid') && validate(el));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bad = fields.filter((el) => !validate(el));
      if (bad.length) {
        bad[0].focus();
        return;
      }
      btn.disabled = true;
      try {
        // Kada backend bude spreman: <form data-endpoint="https://…">
        if (form.dataset.endpoint) {
          const res = await fetch(form.dataset.endpoint, { method: 'POST', body: new FormData(form) });
          if (!res.ok) throw new Error(String(res.status));
          form.reset();
          document.dispatchEvent(new CustomEvent('ingel:sent'));
        } else {
          // Bez servera upit se ne gubi: otvara se popunjen u email programu posetioca.
          // Forma i lista za upit ostaju sačuvani dok poruka zaista ne ode.
          window.location.href = mailtoFrom(form);
          $('h3', done).textContent = 'Upit je pripremljen.';
          $('p', done).textContent =
            'Otvorili smo ga u vašem email programu. Pošaljite poruku da bismo je primili. Ako se program nije otvorio, pišite nam na info@ingel.biz.';
          btn.disabled = false;
          if (!$('[data-done-back]', done)) {
            const back = document.createElement('button');
            back.type = 'button';
            back.className = 'btn btn--ghost btn--sm';
            back.dataset.doneBack = '';
            back.textContent = 'Nazad na formu';
            back.addEventListener('click', () => {
              done.hidden = true;
              btn.focus();
            });
            done.appendChild(back);
          }
        }
        done.hidden = false;
        draw(done);
      } catch (err) {
        note.textContent = 'Slanje nije uspelo. Pokušajte ponovo ili nam pišite na info@ingel.biz.';
        btn.disabled = false;
      }
    });
  }

  /* ======================================================================
     10. Pojavljivanje, sjaj, marquee
     ====================================================================== */
  function initReveal() {
    const els = $$('[data-reveal]');
    els.forEach((el) => {
      const sibs = Array.from(el.parentElement.children).filter((c) => c.hasAttribute('data-reveal'));
      const idx = sibs.indexOf(el);
      if (idx > 0) el.style.setProperty('--d', `${Math.min(idx * 0.08, 0.4)}s`);
    });

    const reveal = (el) => {
      el.classList.add('is-in');
      $$('[data-count]', el).forEach(countUp);
      const delay = (parseFloat(el.style.getPropertyValue('--d')) || 0) * 1000;
      const hosts = el.matches(DRAW_HOSTS) ? [el] : $$(DRAW_HOSTS, el);
      hosts.forEach((h, i) => setTimeout(() => draw(h), delay + 250 + i * 120));
    };

    if (!('IntersectionObserver' in window)) {
      els.forEach(reveal);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          reveal(e.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    els.forEach((el) => io.observe(el));
  }

  function initGlow() {
    if (!finePointer) return;
    $$('.glow').forEach((el) => {
      el.addEventListener(
        'pointermove',
        (e) => {
          const r = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${e.clientX - r.left}px`);
          el.style.setProperty('--my', `${e.clientY - r.top}px`);
        },
        { passive: true }
      );
    });
  }

  function initMarquee() {
    const track = $('.marquee__track');
    if (!track) return;
    Array.from(track.children).forEach((li) => {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
  }

  /* ======================================================================
     11. Modeli proizvoda: opis na prelaz + "+N" za ostatak liste
     ====================================================================== */
  function initModels() {
    const LIMIT = 6;
    $$('[data-models]').forEach((ul) => {
      const items = Array.from(ul.children);
      items.forEach((li, k) => {
        li.style.setProperty('--k', k);
        if (!li.dataset.name) return;
        const a = li.querySelector('a');
        if (a) a.setAttribute('aria-label', `${a.textContent}: ${li.dataset.name}`);
        else {
          li.tabIndex = 0;
          li.setAttribute('aria-label', `${li.textContent}: ${li.dataset.name}`);
        }
      });
      if (items.length <= LIMIT + 1) return;
      const hidden = items.length - LIMIT;
      items.slice(LIMIT).forEach((li, k) => {
        li.classList.add('is-extra');
        li.style.setProperty('--k', k);
      });
      const more = document.createElement('li');
      more.className = 'models__more';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `+${hidden}`;
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', `Prikaži još ${hidden} modela`);
      btn.addEventListener('click', () => {
        const open = ul.classList.toggle('is-open');
        btn.textContent = open ? 'Manje' : `+${hidden}`;
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? 'Prikaži manje modela' : `Prikaži još ${hidden} modela`);
      });
      more.appendChild(btn);
      ul.appendChild(more);
    });
    initModelTip();
  }

  // Jedan opis za sve čipove modela: iznad čipa (ili ispod, ako nema mesta),
  // uvek unutar ekrana. Za čitače ekrana opis je već u aria-label čipa.
  function initModelTip() {
    const SEL = '.models li[data-name]';
    if (!document.querySelector(SEL)) return;
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);
    let cur = null;

    const show = (li) => {
      if (cur === li) return;
      hide();
      cur = li;
      li.classList.add('is-tip');
      tip.textContent = li.dataset.name;
      place();
      tip.classList.add('is-on');
    };
    const place = () => {
      const r = cur.getBoundingClientRect();
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const mid = r.left + r.width / 2;
      const x = clamp(mid - w / 2, 12, window.innerWidth - w - 12);
      const above = r.top - h - 10 > 84;
      tip.style.left = `${Math.round(x)}px`;
      tip.style.top = `${Math.round(above ? r.top - h - 10 : r.bottom + 10)}px`;
      tip.style.setProperty('--ax', `${Math.round(clamp(mid - x, 12, w - 12))}px`);
      tip.classList.toggle('is-below', !above);
    };
    const hide = () => {
      if (!cur) return;
      cur.classList.remove('is-tip');
      cur = null;
      tip.classList.remove('is-on');
    };
    const chipOf = (t) => (t instanceof Element ? t.closest(SEL) : null);

    document.addEventListener('pointerover', (e) => {
      const li = chipOf(e.target);
      if (li) show(li);
    });
    document.addEventListener('pointerout', (e) => {
      if (cur && chipOf(e.target) === cur && !cur.contains(e.relatedTarget) && !cur.contains(document.activeElement)) hide();
    });
    document.addEventListener('focusin', (e) => {
      const li = chipOf(e.target);
      if (li) show(li);
      else hide();
    });
    document.addEventListener('focusout', (e) => {
      if (chipOf(e.target) === cur) hide();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hide();
    });
    // Fokusiran čip (tastatura, dodir) vodi opis sa sobom; prelaz mišem se gasi.
    const follow = () => {
      if (cur && cur.contains(document.activeElement)) place();
      else hide();
    };
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
  }

  /* ======================================================================
     12. Brojači u hero sekciji
     ====================================================================== */
  function countUp(el) {
    const to = Number(el.dataset.count);
    if (reduced || !to) return;
    const t0 = performance.now();
    const dur = 1400;
    const tick = (now) => {
      const t = clamp((now - t0) / dur, 0, 1);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    requestAnimationFrame(tick);
  }

  /* ======================================================================
     13. Hronologija: bakarna veza se puni dok se skroluje
     ====================================================================== */
  function initTimeline() {
    const tl = $('[data-timeline]');
    if (!tl) return () => {};
    const track = $('.tl__fill', tl);
    const fill = $('[data-tl-fill]', tl);
    const nodes = $$('.tl__item', tl).map((it) => ({ it, node: $('.tl__node', it) }));
    return () => {
      const r = tl.getBoundingClientRect();
      if (r.bottom < -200 || r.top > window.innerHeight + 200) return;
      const line = window.innerHeight * 0.62;
      const centers = nodes.map(({ node }) => {
        const b = node.getBoundingClientRect();
        return b.top + b.height / 2;
      });
      const start = centers[0];
      const end = centers[centers.length - 1];
      track.style.top = `${start - r.top}px`;
      track.style.height = `${end - start}px`;
      fill.style.transform = `scaleY(${clamp((line - start) / (end - start), 0, 1)})`;
      nodes.forEach(({ it }, i) => it.classList.toggle('is-lit', centers[i] <= line));
    };
  }

  /* ======================================================================
     Pokretanje
     ====================================================================== */
  window.INGEL = { renderIcons, draw, reduced, smooth };
  renderIcons();
  initModels();
  const updateHeader = initHeader();
  initMarquee();
  buildBoard();
  initProcess();
  drawChipArt($('[data-footprint]'), false);
  const hero = initHero();
  hero.build(true);
  const chip = initChip();
  initReveal();
  initDraw();
  initGlow();
  initForm();
  const updateTimeline = initTimeline();
  const year = $('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateHeader();
        chip.update();
        updateTimeline();
      });
    },
    { passive: true }
  );

  const relayout = (force) => {
    hero.build(force);
    chip.measure();
    chip.update();
    updateTimeline();
  };
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    chip.measure();
    chip.update();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => relayout(false), 160);
  });
  window.addEventListener('load', () => relayout(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => relayout(true));

  updateHeader();
  updateTimeline();
})();
