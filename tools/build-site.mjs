/**
 * INGEL — generator stranica (Node 18+, bez zavisnosti).
 *
 *   node tools/build-site.mjs
 *
 * Šta radi:
 *  1. Iz tools/site-data.mjs pravi katalog (proizvodi.html), 7 stranica programa,
 *     stranice svih proizvoda i preusmerenja sa starih adresa.
 *  2. U ručno pisanim stranicama (index, o-firmi, kontakt, katalog-download, 404)
 *     osvežava zajedničke delove između oznaka:
 *        <!-- @header --> … <!-- /@header -->
 *        <!-- @chip -->   … <!-- /@chip -->
 *        <!-- @footer --> … <!-- /@footer -->
 *        <!-- @scripts --> … <!-- /@scripts -->
 *     Sve van oznaka ostaje kako je napisano.
 *  3. Pravi assets/js/catalog-data.js (pretraga), sitemap.xml i robots.txt.
 *
 * Adrese stranica su iste kao na starom sajtu (npr. iaep-96010.html), pa postojeći
 * linkovi i rezultati pretrage nastavljaju da rade.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, AWARDS, PROGRAMS, PRODUCTS, REDIRECTS } from './site-data.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMG_DIR = 'assets/img/proizvodi';
const HAND_PAGES = ['index.html', 'o-firmi.html', 'kontakt.html', 'katalog-download.html', '404.html'];

/* ------------------------------------------------------------------------
   Pomoćne funkcije
   ------------------------------------------------------------------------ */
const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/č|ć/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/đ/g, 'dj')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Srpska množina: 1 model, 2 modela, 5 modela; 1 varijanta, 2 varijante, 5 varijanti. */
function plural(n, one, few, many) {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return one;
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return few;
  return many;
}
const pad2 = (n) => String(n).padStart(2, '0');

/** Dimenzije JPEG/GIF slike (width/height atributi sprečavaju pomeranje sadržaja). */
const sizeCache = {};
function imgSize(file) {
  if (sizeCache[file]) return sizeCache[file];
  const b = readFileSync(join(ROOT, IMG_DIR, file));
  let out = { w: 0, h: 0 };
  if (b[0] === 0x47 && b[1] === 0x49) out = { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  else {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
        out = { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        break;
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return (sizeCache[file] = out);
}

const PROG = Object.fromEntries(PROGRAMS.map((p, i) => [p.slug, { ...p, idx: i + 1 }]));
const programOf = (slug) => PROG[PRODUCTS[slug].program];
const shortName = (p) => p.short || p.name;
const ifxCount = PROG.ingelflex.families.reduce((n, f) => n + f.items.length, 0);
const progCount = (p) => (p.families ? ifxCount : p.products.length);
const progCountLabel = (p) =>
  p.families
    ? `${p.families.length} funkcija · ${ifxCount} ${plural(ifxCount, 'varijanta', 'varijante', 'varijanti')}`
    : `${pad2(p.products.length)} ${plural(p.products.length, 'model', 'modela', 'modela')}`;
const awardLine = (a) => `${a.title} · ${a.place.split(',')[0]} ${a.year}.`;

/* ------------------------------------------------------------------------
   Zajednički delovi
   ------------------------------------------------------------------------ */
const BRAND_SVG = `<svg class="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
          <rect x="7" y="7" width="18" height="18" rx="3.5"/>
          <path d="M3 12h4M3 16h4M3 20h4M25 12h4M25 16h4M25 20h4M12 3v4M16 3v4M20 3v4M12 25v4M16 25v4M20 25v4"/>
          <circle class="brand__dot" cx="16" cy="12.4" r="1.5"/>
          <path class="brand__i" d="M16 15.6v5.4"/>
        </svg>`;

/** Grupa stranice za aktivnu stavku menija. */
function navGroup(page) {
  if (page === 'proizvodi' || page.startsWith('program:') || page.startsWith('proizvod:')) return 'proizvodi';
  return page;
}

function megaModels(p) {
  if (p.families) {
    return p.families
      .map(
        (f) =>
          `<li><a href="ingelflex.html#if-${slugify(f.fn)}"><b>${esc(f.items[0][0])}</b><span>${esc(f.fn)}</span></a></li>`
      )
      .join('');
  }
  return p.products
    .map((s) => {
      const d = PRODUCTS[s];
      return `<li><a href="${s}.html"><b>${esc(d.model)}</b><span>${esc(shortName(d))}</span></a></li>`;
    })
    .join('');
}

function header(page) {
  const home = page === 'index';
  const g = navGroup(page);
  const cur = (k) => (g === k ? ' aria-current="page"' : '');
  const curProg = page.startsWith('program:') ? page.slice(8) : page.startsWith('proizvod:') ? programOf(page.slice(9)).slug : '';
  const primena = home ? '#primena' : 'index.html#primena';
  const kontakt = home ? '#kontakt' : 'kontakt.html';
  const total = catalogItems().length;

  const progLinks = PROGRAMS.map((p, i) => {
    const on = p.slug === curProg || (!curProg && i === 0);
    return `<li><a href="${p.slug}.html" data-mega-prog="${p.slug}"${on ? ' class="is-on"' : ''}${p.slug === curProg ? ' aria-current="page"' : ''}><span class="mega__ico"><i data-icon="${p.icon}"></i></span><span class="mega__txt"><b>${esc(p.name)}</b><small>${esc(progCountLabel(p))}</small></span></a></li>`;
  }).join('\n            ');

  const panes = PROGRAMS.map((p, i) => {
    const on = p.slug === curProg || (!curProg && i === 0);
    return `<div class="mega__pane${on ? ' is-on' : ''}" data-mega-pane="${p.slug}">
              <p class="mega__lead">${esc(p.lead)}</p>
              <ul class="mega__models">${megaModels(p)}</ul>
              <a class="mega__all" href="${p.slug}.html">${esc(p.name)} <i data-icon="arrow-right"></i></a>
            </div>`;
  }).join('\n            ');

  const mprog = PROGRAMS.map((p) => `<li><a href="${p.slug}.html"><i data-icon="${p.icon}"></i>${esc(p.name)}</a></li>`).join('');

  return `<header class="hdr" data-hdr>
    <div class="container hdr__in">
      <a href="${home ? '#pocetak' : 'index.html'}" class="brand" aria-label="INGEL — početna">
        ${BRAND_SVG}
        <span class="brand__word">INGEL</span>
      </a>

      <nav class="nav" aria-label="Glavna navigacija">
        <ul class="nav__list" data-nav>
          <li><button class="nav__btn${g === 'proizvodi' ? ' is-current' : ''}" type="button" aria-expanded="false" aria-controls="mega" data-mega-btn>Proizvodi <i data-icon="chevron-down"></i></button></li>
          <li><a href="${primena}">Primena</a></li>
          <li><a href="o-firmi.html"${cur('o-firmi')}>O firmi</a></li>
          <li><a href="katalog-download.html"${cur('katalog')}>Katalog</a></li>
        </ul>
      </nav>

      <div class="hdr__tools">
        <button class="hdr__tool" type="button" data-search-open aria-label="Pretraga proizvoda" title="Pretraga ( / )"><i data-icon="search"></i></button>
        <button class="hdr__tool" type="button" data-upit-open aria-label="Lista za upit" title="Lista za upit"><i data-icon="list"></i><span class="hdr__badge" data-upit-count hidden>0</span></button>
        <a class="btn btn--primary btn--sm hdr__cta" href="${kontakt}"${cur('kontakt')}>Kontakt <i data-icon="arrow-right"></i></a>
        <button class="burger" type="button" aria-expanded="false" aria-controls="mnav" aria-label="Otvori meni" data-burger>
          <span></span><span></span>
        </button>
      </div>
    </div>

    <div class="mega" id="mega" data-mega>
      <div class="container mega__in">
        <ul class="mega__progs" aria-label="Proizvodni programi">
            ${progLinks}
        </ul>
        <div class="mega__panes">
            ${panes}
        </div>
        <div class="mega__side">
          <a class="mega__card" href="proizvodi.html"><i data-icon="grid"></i><b>Svi proizvodi</b><small>${total} stavki · pretraga i filteri</small></a>
          <a class="mega__card" href="katalog-download.html"><i data-icon="doc"></i><b>Katalog u PDF-u</b><small>Ceo program na dve strane</small></a>
          <button class="mega__search" type="button" data-search-open><i data-icon="search"></i>Brza pretraga <kbd>/</kbd></button>
        </div>
      </div>
    </div>

    <div class="mnav" id="mnav" data-mnav>
      <ul>
        <li class="mnav__group">
          <button type="button" aria-expanded="false" aria-controls="mnav-prog" data-mnav-toggle><span>01</span>Proizvodi<i data-icon="chevron-down"></i></button>
          <ul class="mnav__sub" id="mnav-prog" hidden>
            ${mprog}
            <li><a href="proizvodi.html"><i data-icon="grid"></i>Svi proizvodi</a></li>
          </ul>
        </li>
        <li><a href="${primena}"><span>02</span>Primena</a></li>
        <li><a href="o-firmi.html"><span>03</span>O firmi</a></li>
        <li><a href="katalog-download.html"><span>04</span>Katalog</a></li>
        <li><a href="${kontakt}"><span>05</span>Kontakt</a></li>
      </ul>
      <div class="mnav__foot">
        <a href="tel:${SITE.phones[0].tel}">${SITE.phones[0].label}</a>
        <a href="mailto:${SITE.email}">${SITE.email}</a>
        <span>Unska 29, 18000 Niš</span>
      </div>
    </div>
  </header>`;
}

function chip() {
  return `<div class="rail" data-rail-el aria-hidden="true">
    <div class="rail__track"><div class="rail__fill" data-rail-fill></div></div>
    <ol class="rail__nodes" data-rail-nodes></ol>
  </div>

  <button class="chip" type="button" data-chip aria-label="Nazad na vrh">
    <svg class="chip__ring" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" pathLength="1"/>
      <circle class="chip__ring-fill" cx="32" cy="32" r="30" pathLength="1" data-chip-ring/>
    </svg>
    <span class="chip__lottie" data-chip-lottie></span>
    <span class="chip__label" data-chip-label></span>
  </button>`;
}

function footer(page) {
  const home = page === 'index';
  const progs = PROGRAMS.map((p) => `<li><a href="${p.slug}.html">${esc(p.name)}</a></li>`).join('\n              ');
  return `<footer class="ftr">
    <div class="container">
      <div class="ftr__top">
        <div class="ftr__brand">
          <a href="${home ? '#pocetak' : 'index.html'}" class="brand" aria-label="INGEL — početna">
            ${BRAND_SVG}
            <span class="brand__word">INGEL</span>
          </a>
          <p>INGEL d.o.o. Niš. Projektovanje, proizvodnja i servis profesionalne elektronike od 1991. godine.</p>
          <p class="ftr__iso"><i data-icon="certificate"></i>ISO 9001 · IQNet, ÖQS, EVROCERT</p>
        </div>
        <nav class="ftr__cols" aria-label="Podnožje">
          <div>
            <h4>Proizvodi</h4>
            <ul>
              ${progs}
              <li><a href="proizvodi.html">Svi proizvodi</a></li>
            </ul>
          </div>
          <div>
            <h4>Firma</h4>
            <ul>
              <li><a href="o-firmi.html">O firmi</a></li>
              <li><a href="${home ? '' : 'index.html'}#tehnologija">Tehnologija</a></li>
              <li><a href="${home ? '' : 'index.html'}#proces">Proces</a></li>
              <li><a href="${home ? '' : 'index.html'}#primena">Primena</a></li>
              <li><a href="katalog-download.html">Katalog (PDF)</a></li>
              <li><a href="kontakt.html">Kontakt</a></li>
            </ul>
          </div>
          <div>
            <h4>Kontakt</h4>
            <ul>
              <li>Unska 29, 18000 Niš</li>
              <li><a href="tel:${SITE.phones[0].tel}">${SITE.phones[0].label}</a>, <a href="tel:${SITE.phones[1].tel}">571-092</a></li>
              <li><a href="tel:${SITE.fax.tel}">${SITE.fax.label} (tel/fax)</a></li>
              <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
            </ul>
          </div>
        </nav>
      </div>
      <div class="ftr__bottom">
        <p>© 1991–<span data-year>${new Date().getFullYear()}</span> INGEL d.o.o. Sva prava zadržana.</p>
        <a href="#" class="ftr__top-link" data-to-top>Na vrh <i data-icon="arrow-up"></i></a>
      </div>
    </div>
  </footer>`;
}

function scripts() {
  return `<script src="https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js" defer></script>
  <script src="assets/js/ingel-chip-data.js" defer></script>
  <script src="assets/js/icons.js" defer></script>
  <script src="assets/js/catalog-data.js" defer></script>
  <script src="assets/js/main.js" defer></script>
  <script src="assets/js/site.js" defer></script>`;
}

function layout({ page, file, title, description, body, image, jsonld = [] }) {
  const url = `${SITE.url}/${file}`;
  const og = image ? `${SITE.url}/${image}` : `${SITE.url}/assets/img/og.png`;
  const ld = jsonld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n  ');
  return `<!DOCTYPE html>
<html lang="sr-Latn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="sr_RS">
  <meta property="og:site_name" content="INGEL Niš">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${og}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#07090c">
  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <script>document.documentElement.classList.add('js');</script>

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="assets/css/style.css">
  <link rel="stylesheet" href="assets/css/pages.css">
  ${ld}
</head>
<body data-page="${esc(page)}">
  <a class="skip" href="#main">Preskoči na sadržaj</a>

  <!-- @header -->
  ${header(page)}
  <!-- /@header -->

  <!-- @chip -->
  ${chip()}
  <!-- /@chip -->

  <main id="main">
${body}
  </main>

  <!-- @footer -->
  ${footer(page)}
  <!-- /@footer -->

  <!-- @scripts -->
  ${scripts()}
  <!-- /@scripts -->
</body>
</html>
`;
}

/* ------------------------------------------------------------------------
   Gradivni blokovi stranica
   ------------------------------------------------------------------------ */
function crumbs(items) {
  return `<nav class="crumbs" aria-label="Putanja" data-reveal>
        <ol>
          ${items
            .map(([label, href], i) =>
              i === items.length - 1 ? `<li aria-current="page">${esc(label)}</li>` : `<li><a href="${href}">${esc(label)}</a></li>`
            )
            .join('\n          ')}
        </ol>
      </nav>`;
}

function crumbsLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, href], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${SITE.url}/${href === '#' ? '' : href}`,
    })),
  };
}

function awardBadge(key, tag = 'p') {
  const a = AWARDS[key];
  return `<${tag} class="award award--${a.kind}"><i data-icon="medal"></i><span><b>${esc(a.title)}</b>${esc(a.what ? ` · ${a.what}` : '')}<small>${esc(a.place)}, ${a.year}.</small></span></${tag}>`;
}

function upitBtn(d, slug, cls = 'pcard__add', label = '') {
  return `<button class="${cls}" type="button" data-upit-add data-model="${esc(d.model)}" data-slug="${esc(slug)}" data-name="${esc(shortName(d))}" aria-pressed="false" aria-label="Dodaj ${esc(d.model)} u listu za upit"><i data-icon="plus"></i>${label}</button>`;
}

/** Normalizovan tekst za pretragu (bez dijakritika, mala slova). */
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/č|ć/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/đ/g, 'dj');

/** Crtež modula za Ingelflex stavke (nemaju fotografiju). */
function moduleSvg(model) {
  const t = model.split(' ').slice(0, 2).join(' ');
  return `<svg class="mod" viewBox="0 0 160 120" aria-hidden="true">
            <rect class="mod__rail" x="18" y="52" width="124" height="16" rx="2"/>
            <rect class="mod__body" x="46" y="10" width="68" height="100" rx="6"/>
            <circle class="mod__t" cx="60" cy="22" r="4"/><circle class="mod__t" cx="80" cy="22" r="4"/><circle class="mod__t" cx="100" cy="22" r="4"/>
            <circle class="mod__t" cx="60" cy="98" r="4"/><circle class="mod__t" cx="80" cy="98" r="4"/><circle class="mod__t" cx="100" cy="98" r="4"/>
            <rect class="mod__face" x="54" y="38" width="52" height="34" rx="3"/>
            <text class="mod__txt" x="80" y="59" text-anchor="middle">${esc(t)}</text>
            <circle class="mod__led" cx="98" cy="82" r="2.6"/>
          </svg>`;
}

/** Sve stavke kataloga: proizvodi (bez duplikata) + Ingelflex funkcije. */
let _items = null;
function catalogItems() {
  if (_items) return _items;
  const seen = new Set();
  const out = [];
  PROGRAMS.forEach((p) => {
    if (p.families) {
      p.families.forEach((f) => {
        const models = [...new Set(f.items.map((it) => it[0]))];
        out.push({
          kind: 'ifx',
          id: `if-${slugify(f.fn)}`,
          model: models.join(' · '),
          name: f.fn,
          progs: [p.slug],
          url: `ingelflex.html#if-${slugify(f.fn)}`,
          extra: f.items.map((it) => it.filter(Boolean).join(' ')).join(' '),
        });
      });
      return;
    }
    p.products.forEach((s) => {
      if (seen.has(s)) return;
      seen.add(s);
      const d = PRODUCTS[s];
      out.push({
        kind: 'product',
        id: s,
        model: d.model,
        name: d.name,
        short: shortName(d),
        progs: [d.program, ...(d.also || [])],
        url: `${s}.html`,
        img: d.img[0],
        extra: [...(d.desc || []), ...(d.features || [])].join(' '),
      });
    });
  });
  return (_items = out);
}

function productCard(it) {
  const p = PROG[it.progs[0]];
  const media =
    it.kind === 'product'
      ? (() => {
          const { w, h } = imgSize(it.img);
          return `<img src="${IMG_DIR}/${it.img}" alt="" width="${w}" height="${h}" loading="lazy" decoding="async">`;
        })()
      : moduleSvg(it.model.split(' · ')[0]);
  const search = norm([it.model, it.name, it.short || '', p.name, it.extra || ''].join(' '));
  const d = it.kind === 'product' ? PRODUCTS[it.id] : { model: it.model.split(' · ')[0], name: it.name };
  return `<article class="pcard${it.kind === 'ifx' ? ' pcard--ifx' : ''}" data-item data-prog="${it.progs.join(' ')}" data-search="${esc(search)}">
          <a class="pcard__link" href="${it.url}">
            <span class="pcard__media">${media}</span>
            <span class="pcard__body">
              <span class="pcard__prog"><i data-icon="${p.icon}"></i>${esc(p.short)}</span>
              <b class="pcard__model">${esc(it.model)}</b>
              <span class="pcard__name">${esc(it.kind === 'product' ? it.short : it.name)}</span>
            </span>
          </a>
          ${upitBtn(d, it.kind === 'product' ? it.id : it.url)}
        </article>`;
}

function ctaBand({ idx = 'TP4', title, text, href, label = 'Zatražite ponudu' }) {
  return `
    <section class="cta-band" data-rail="${idx}" data-rail-label="Upit">
      <div class="container">
        <div class="cta-band__in glow" data-reveal>
          <div class="cta-band__copy">
            <p class="sec-idx"><span>Upit</span>Odgovaramo u najkraćem roku</p>
            <h2>${title}</h2>
            <p>${text}</p>
          </div>
          <div class="cta-band__actions">
            <a class="btn btn--primary" href="${href}">${label} <i data-icon="arrow-right"></i></a>
            <a class="btn btn--ghost" href="tel:${SITE.phones[0].tel}"><i data-icon="phone"></i>${SITE.phones[0].label}</a>
          </div>
        </div>
      </div>
    </section>`;
}

/* ------------------------------------------------------------------------
   Stranica proizvoda
   ------------------------------------------------------------------------ */
function productPage(slug) {
  const d = PRODUCTS[slug];
  const p = programOf(slug);
  const list = p.products;
  const i = list.indexOf(slug);
  const prev = list[(i - 1 + list.length) % list.length];
  const next = list[(i + 1) % list.length];
  const trail = [
    ['Početna', 'index.html'],
    ['Proizvodi', 'proizvodi.html'],
    [p.name, `${p.slug}.html`],
    [d.model, `${slug}.html`],
  ];

  // Fotografije (prva je glavna) + šema povezivanja
  const imgs = d.img.map((f, k) => ({ f, ...imgSize(f), k }));
  const main = imgs[0];
  const thumbs =
    imgs.length > 1
      ? `<div class="plate__thumbs" role="group" aria-label="Fotografije">
              ${imgs
                .map(
                  (m) =>
                    `<button type="button" data-thumb="${IMG_DIR}/${m.f}" data-w="${m.w}" data-h="${m.h}" aria-pressed="${m.k === 0}" aria-label="Fotografija ${m.k + 1}"><img src="${IMG_DIR}/${m.f}" alt="" width="${m.w}" height="${m.h}" loading="lazy"></button>`
                )
                .join('')}
            </div>`
      : '';

  const dims = (d.specs || []).find((s) => s[0] === 'Dimenzije');
  const mass = (d.specs || []).find((s) => s[0] === 'Masa');
  const tblock = [
    ['Model', d.model],
    ['Program', p.short],
    ...(dims ? [['Dimenzije', dims[1]]] : []),
    ...(mass ? [['Masa', mass[1]]] : []),
    ['Proizvođač', 'INGEL Niš'],
  ];

  const award = d.award ? awardBadge(d.award) : '';
  const desc = (d.desc || []).map((t) => `<p>${esc(t)}</p>`).join('');
  const feats = d.features
    ? `<ul class="feat">${d.features.map((f) => `<li><i data-icon="check"></i>${esc(f)}</li>`).join('')}</ul>`
    : '';
  const attests = d.attests ? `<ul class="tags tags--atest">${d.attests.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '';
  const related = d.related
    ? `<p class="prod__related">Pogledajte i: ${d.related.map((r) => `<a href="${r}.html">${esc(PRODUCTS[r].model)} · ${esc(PRODUCTS[r].name)}</a>`).join(', ')}</p>`
    : '';
  const others = (d.also || []).map((s) => `<a href="${s}.html">${esc(PROG[s].name)}</a>`).join(', ');

  // Tehnički podaci
  const specRows = (d.specs || [])
    .map((s) => `<tr><th scope="row">${esc(s[0])}</th><td>${esc(s[1])}</td></tr>`)
    .join('\n              ');
  const specTable = specRows
    ? `<div class="spec" data-reveal>
            <p class="spec__head"><span>Tehnički podaci</span><span>${esc(d.model)}</span></p>
            <table class="specs">
              <caption class="sr-only">Tehnički podaci za ${esc(d.model)}</caption>
              <tbody>
              ${specRows}
              </tbody>
            </table>
          </div>`
    : '';
  const variants = d.variants
    ? `<div class="spec" data-reveal>
            <p class="spec__head"><span>${esc(d.variantsTitle || 'Izvedbe')}</span><span>${d.variants.length}</span></p>
            <table class="specs specs--variants">
              <caption class="sr-only">${esc(d.variantsTitle || 'Izvedbe')}</caption>
              <tbody>
              ${d.variants.map((v) => `<tr><th scope="row">${esc(v[0])}</th><td>${esc(v[1])}</td></tr>`).join('\n              ')}
              </tbody>
            </table>
          </div>`
    : '';
  const quote = d.quote
    ? `<figure class="pquote" data-reveal>
            <blockquote>„${esc(d.quote.text)}“</blockquote>
            <figcaption>${esc(d.quote.cite)}</figcaption>
          </figure>`
    : '';
  const schema = d.schema
    ? (() => {
        const s = imgSize(d.schema);
        return `<figure class="schema" data-reveal>
            <p class="spec__head"><span>Šema povezivanja i vremenski dijagram</span><span>FIG. 2</span></p>
            <div class="schema__img"><img src="${IMG_DIR}/${d.schema}" alt="Šema povezivanja i vremenski dijagram za ${esc(d.model)}" width="${s.w}" height="${s.h}" loading="lazy"></div>
          </figure>`;
      })()
    : '';
  const note = d.note
    ? `<div class="pnote" data-reveal>
            <span class="pnote__icon"><i data-icon="info"></i></span>
            <div><p>${esc(d.note)}</p><a class="svc__link" href="kontakt.html?model=${encodeURIComponent(d.model)}">Pošaljite upit za ${esc(d.model)} <i data-icon="arrow-right"></i></a></div>
          </div>`
    : '';

  // Ostali proizvodi iz programa: sledećih do 8 posle trenutnog (svaka stranica ima drugačije susede)
  const sib = [];
  for (let k = 1; k < list.length && sib.length < 8; k++) sib.push(list[(i + k) % list.length]);
  const sibCards = sib.map((s) => productCard(catalogItems().find((it) => it.id === s))).join('\n        ');

  const body = `
    <section class="pg-hero pg-hero--product" data-rail="TP1" data-rail-label="Pregled">
      <div class="pg-hero__bg" aria-hidden="true"></div>
      <div class="container">
      ${crumbs(trail)}
      <div class="prod">
        <div class="prod__media" data-reveal>
          <figure class="plate" data-gallery>
            <div class="plate__stage">
              <span class="plate__crop" aria-hidden="true"></span>
              <img class="plate__img" src="${IMG_DIR}/${main.f}" alt="${esc(d.model)} — ${esc(d.name)}" width="${main.w}" height="${main.h}" data-gallery-main fetchpriority="high">
              <span class="plate__fig" aria-hidden="true">FIG. 1</span>
            </div>
            ${thumbs}
            <figcaption class="tblock">
              <dl>
                ${tblock.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n                ')}
              </dl>
            </figcaption>
          </figure>
          ${d.imgNote ? `<p class="plate__note">${esc(d.imgNote)}</p>` : ''}
        </div>

        <div class="prod__info">
          <a class="ptag" href="${p.slug}.html" data-reveal><i data-icon="${p.icon}"></i>${esc(p.name)}</a>
          <h1 class="prod__model" data-reveal>${esc(d.model)}</h1>
          <p class="prod__name" data-reveal>${esc(d.name)}</p>
          <div class="prod__body" data-reveal>
            ${award}
            ${desc}
            ${feats}
            ${attests}
            ${related}
            ${others ? `<p class="prod__related">Nalazi se i u programu: ${others}</p>` : ''}
          </div>
          <div class="prod__actions" data-reveal>
            ${upitBtn(d, slug, 'btn btn--primary prod__add', '<span data-upit-label>Dodaj u upit</span>')}
            <a class="btn btn--ghost" href="kontakt.html?model=${encodeURIComponent(d.model)}">Zatražite ponudu <i data-icon="arrow-right"></i></a>
          </div>
          <div class="prod__pager" data-reveal>
            <a href="${prev}.html" rel="prev" data-pager="prev"><i data-icon="arrow-left"></i><span><small>Prethodni</small>${esc(PRODUCTS[prev].model)}</span></a>
            <span class="prod__keys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd></span>
            <a href="${next}.html" rel="next" data-pager="next"><span><small>Sledeći</small>${esc(PRODUCTS[next].model)}</span><i data-icon="arrow-right"></i></a>
          </div>
        </div>
      </div>
      </div>
    </section>

    <section class="section section--tight" id="podaci" data-rail="TP2" data-rail-label="Tehnički podaci">
      <div class="container">
        <header class="sec-head sec-head--row">
          <div>
            <p class="sec-idx" data-reveal><span>01</span>Tehnički podaci</p>
            <h2 class="sec-title sec-title--sm" data-reveal>${esc(d.model)} <span class="muted">· ${esc(shortName(d))}</span></h2>
          </div>
          <a class="svc__link" href="${SITE.catalogPdf}" download data-reveal><i data-icon="download"></i>Katalog (PDF, 1,4 MB)</a>
        </header>
        <div class="pdata${quote || schema ? '' : ' pdata--single'}">
          ${specTable}
          ${variants}
          ${quote}
          ${schema}
          ${note}
        </div>
      </div>
    </section>

    <section class="section section--deep section--tight" data-rail="TP3" data-rail-label="Iz programa">
      <div class="container">
        <header class="sec-head sec-head--row">
          <div>
            <p class="sec-idx" data-reveal><span>02</span>Iz istog programa</p>
            <h2 class="sec-title sec-title--sm" data-reveal>${esc(p.name)}</h2>
          </div>
          <a class="svc__link" href="${p.slug}.html" data-reveal>Ceo program · ${list.length} <i data-icon="arrow-right"></i></a>
        </header>
        ${sibCards ? `<div class="pgrid pgrid--row">\n        ${sibCards}\n        </div>` : `<p class="sec-lead">Ovo je jedini uređaj u programu. Pogledajte <a class="link" href="proizvodi.html">ceo katalog</a>.</p>`}
      </div>
    </section>
${ctaBand({
  title: `Treba vam ${esc(d.model)}?`,
  text: 'Pošaljite količinu i rok isporuke ili opišite primenu, a mi ćemo vam poslati ponudu i tehničke podatke.',
  href: `kontakt.html?model=${encodeURIComponent(d.model)}`,
})}`;

  const metaDesc = `${d.model}: ${d.name}. ${(d.desc && d.desc[0]) || (d.features || []).join('. ')}`.replace(/\s+/g, ' ').slice(0, 158);
  return layout({
    page: `proizvod:${slug}`,
    file: `${slug}.html`,
    title: `${d.model} — ${d.name} | INGEL Niš`,
    description: metaDesc,
    image: `${IMG_DIR}/${main.f}`,
    body,
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: `${d.model} — ${d.name}`,
        model: d.model,
        sku: d.model,
        category: p.name,
        description: ((d.desc && d.desc[0]) || d.name).slice(0, 300),
        image: `${SITE.url}/${IMG_DIR}/${main.f}`,
        brand: { '@type': 'Brand', name: 'INGEL' },
        manufacturer: { '@type': 'Organization', name: SITE.legal, url: SITE.url },
      },
      crumbsLd(trail),
    ],
  });
}

/* ------------------------------------------------------------------------
   Stranica programa
   ------------------------------------------------------------------------ */
function ifxTable(p) {
  const rows = p.families
    .map((f) => {
      const id = `if-${slugify(f.fn)}`;
      return `<tbody class="ifx__fam" id="${id}">
              ${f.items
                .map(([model, range, supply], k) => {
                  const sup = norm(supply);
                  const tags = [/72 v/.test(sup) && '72', /110 v/.test(sup) && '110', /30 v ac/.test(sup) && '30ac'].filter(Boolean).join(' ');
                  const d = { model, name: f.fn + (range ? ` · ${range}` : '') };
                  return `<tr data-ifx-row data-sup="${tags}" data-search="${esc(norm(`${model} ${f.fn} ${range}`))}">
                <th scope="row" class="ifx__fn">${k === 0 ? esc(f.fn) : `<span class="sr-only">${esc(f.fn)}</span>`}</th>
                <td class="ifx__model">${esc(model)}</td>
                <td>${range ? esc(range) : '<span class="ifx__na">—</span>'}</td>
                <td>${supply ? esc(supply) : '<span class="ifx__na">sopstveno</span>'}</td>
                <td class="ifx__act">${upitBtn(d, `ingelflex.html#${id}`, 'ifx__add')}</td>
              </tr>`;
                })
                .join('\n              ')}
            </tbody>`;
    })
    .join('\n            ');
  return `<div class="ifx" data-ifx data-reveal>
          <div class="ifx__bar">
            <label class="fsearch"><i data-icon="search"></i><input type="search" placeholder="Model ili funkcija, npr. TFI ili prekostrujno" data-ifx-q aria-label="Pretraga Ingelflex modela"></label>
            <div class="chips" role="group" aria-label="Napajanje">
              <button type="button" aria-pressed="true" data-ifx-sup="">Sva napajanja</button>
              <button type="button" aria-pressed="false" data-ifx-sup="72">72 V DC</button>
              <button type="button" aria-pressed="false" data-ifx-sup="110">110 V DC</button>
              <button type="button" aria-pressed="false" data-ifx-sup="30ac">30 V AC</button>
            </div>
          </div>
          <div class="ifx__wrap">
            <table class="ifx__table">
              <caption class="sr-only">Ingelflex relejni automati</caption>
              <thead><tr><th scope="col">Funkcija</th><th scope="col">Model</th><th scope="col">Opseg</th><th scope="col">Napajanje</th><th scope="col"><span class="sr-only">Upit</span></th></tr></thead>
            ${rows}
            </table>
          </div>
          <p class="ifx__empty" data-ifx-empty hidden>Nema modela za zadati filter.</p>
        </div>`;
}

function programPage(p) {
  const trail = [
    ['Početna', 'index.html'],
    ['Proizvodi', 'proizvodi.html'],
    [p.name, `${p.slug}.html`],
  ];
  const items = catalogItems().filter((it) => it.progs.includes(p.slug));
  const cards = p.families ? '' : p.products.map((s) => productCard(items.find((it) => it.id === s))).join('\n        ');
  const awards = p.awards.map((k) => awardBadge(k, 'li')).join('');
  const others = PROGRAMS.filter((o) => o.slug !== p.slug)
    .map(
      (o) => `<a class="ptile glow" href="${o.slug}.html" data-reveal>
            <span class="ptile__icon"><i data-icon="${o.icon}"></i></span>
            <span class="ptile__idx">${pad2(PROG[o.slug].idx)}</span>
            <b>${esc(o.name)}</b>
            <small>${esc(progCountLabel(o))}</small>
          </a>`
    )
    .join('\n          ');

  const facts = [
    [p.families ? 'Funkcija' : 'Modela', p.families ? String(p.families.length) : String(p.products.length)],
    ...(p.families ? [['Varijanti', String(ifxCount)]] : []),
    ...(p.awards.length ? [['Nagrade', p.awards.map((k) => AWARDS[k].year).join(', ')]] : []),
    ['Program', `${pad2(p.idx)} / ${pad2(PROGRAMS.length)}`],
  ];

  const body = `
    <section class="pg-hero" data-rail="TP1" data-rail-label="Program">
      <div class="pg-hero__bg" aria-hidden="true"></div>
      <div class="container">
      ${crumbs(trail)}
      <div class="pg-hero__grid">
        <div class="pg-hero__copy">
          <p class="eyebrow" data-reveal><span class="led"></span>Program ${pad2(p.idx)} / ${pad2(PROGRAMS.length)}</p>
          <h1 class="pg-title" data-reveal>${esc(p.title)}</h1>
          <p class="pg-lead" data-reveal>${esc(p.lead)}</p>
          ${awards ? `<ul class="awards" data-reveal>${awards}</ul>` : ''}
          <div class="pg-hero__ctas" data-reveal>
            <a class="btn btn--primary" href="#modeli">${p.families ? 'Pregled modela' : 'Pregled uređaja'} <i data-icon="arrow-right"></i></a>
            <a class="btn btn--ghost" href="kontakt.html?program=${encodeURIComponent(p.name)}">Zatražite ponudu</a>
          </div>
        </div>
        <aside class="pcard-hero glow" data-reveal>
          <span class="pcard-hero__icon"><i data-icon="${p.icon}"></i></span>
          <dl class="pcard-hero__facts">
            ${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n            ')}
          </dl>
          ${p.attests.length ? `<ul class="tags tags--atest">${p.attests.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
        </aside>
      </div>
      </div>
    </section>

    <section class="section section--tight" id="modeli" data-rail="TP2" data-rail-label="Modeli">
      <div class="container">
        <header class="sec-head sec-head--row">
          <div>
            <p class="sec-idx" data-reveal><span>01</span>${p.families ? 'Modeli' : 'Uređaji'}</p>
            <h2 class="sec-title sec-title--sm" data-reveal>${esc(progCountLabel(p))}</h2>
          </div>
          <p class="sec-lead" data-reveal>${esc(p.about.join(' '))}</p>
        </header>
        ${
          p.families
            ? ifxTable(p)
            : `<div class="pfilter" data-reveal>
          <label class="fsearch"><i data-icon="search"></i><input type="search" placeholder="Filtrirajte po modelu ili nazivu" data-pfilter aria-label="Filtriranje uređaja u programu"></label>
          <p class="pfilter__count" data-pfilter-count aria-live="polite">${p.products.length} ${plural(p.products.length, 'uređaj', 'uređaja', 'uređaja')}</p>
        </div>
        <div class="pgrid" data-pgrid>
        ${cards}
        </div>
        <p class="pgrid__empty" data-pgrid-empty hidden>Nijedan uređaj ne odgovara filteru. <a class="link" href="proizvodi.html">Pretražite ceo katalog</a>.</p>`
        }
      </div>
    </section>

    <section class="section section--deep section--tight" data-rail="TP3" data-rail-label="Ostali programi">
      <div class="container">
        <header class="sec-head sec-head--row">
          <div>
            <p class="sec-idx" data-reveal><span>02</span>Ostali programi</p>
            <h2 class="sec-title sec-title--sm" data-reveal>Proizvodni program INGEL-a</h2>
          </div>
          <a class="svc__link" href="proizvodi.html" data-reveal>Svi proizvodi <i data-icon="arrow-right"></i></a>
        </header>
        <div class="ptiles">
          ${others}
        </div>
      </div>
    </section>
${ctaBand({
  title: `Ponuda iz programa ${esc(p.short === 'Ingelflex' ? 'Ingelflex' : p.name.toLowerCase())}`,
  text: 'Navedite modele, količine i rok isporuke. Ako vam treba uređaj kog nema u katalogu, projektovaćemo ga po zahtevu.',
  href: `kontakt.html?program=${encodeURIComponent(p.name)}`,
})}`;

  return layout({
    page: `program:${p.slug}`,
    file: `${p.slug}.html`,
    title: `${p.name} — proizvodni program | INGEL Niš`,
    description: `${p.name}: ${p.lead}`.slice(0, 158),
    image: p.products.length ? `${IMG_DIR}/${PRODUCTS[p.products[0]].img[0]}` : '',
    body,
    jsonld: [crumbsLd(trail)],
  });
}

/* ------------------------------------------------------------------------
   Katalog (proizvodi.html)
   ------------------------------------------------------------------------ */
function catalogPage() {
  const items = catalogItems();
  const trail = [
    ['Početna', 'index.html'],
    ['Proizvodi', 'proizvodi.html'],
  ];
  const nProducts = Object.keys(PRODUCTS).length;
  const chips = PROGRAMS.map((p) => {
    const n = items.filter((it) => it.progs.includes(p.slug)).length;
    return `<button type="button" aria-pressed="false" data-cat-prog="${p.slug}"><i data-icon="${p.icon}"></i>${esc(p.short)}<span>${n}</span></button>`;
  }).join('\n            ');
  const tiles = PROGRAMS.map(
    (p) => `<a class="ptile ptile--lg glow" href="${p.slug}.html" data-reveal>
            <span class="ptile__icon"><i data-icon="${p.icon}"></i></span>
            <span class="ptile__idx">${pad2(PROG[p.slug].idx)}</span>
            <b>${esc(p.name)}</b>
            <span class="ptile__lead">${esc(p.lead)}</span>
            <small>${esc(progCountLabel(p))}</small>
          </a>`
  ).join('\n          ');

  const body = `
    <section class="pg-hero pg-hero--catalog" data-rail="TP1" data-rail-label="Katalog">
      <div class="pg-hero__bg" aria-hidden="true"></div>
      <div class="container">
      ${crumbs(trail)}
      <div class="pg-hero__grid pg-hero__grid--wide">
        <div class="pg-hero__copy">
          <p class="eyebrow" data-reveal><span class="led"></span>Proizvodni program</p>
          <h1 class="pg-title" data-reveal>Katalog proizvoda</h1>
          <p class="pg-lead" data-reveal>Svi uređaji koje INGEL projektuje i proizvodi, na jednom mestu. Pretražite po modelu ili nazivu, suzite izbor po programu i dodajte modele u listu za upit.</p>
        </div>
        <dl class="pg-stats" data-reveal>
          <div><dt>Uređaja</dt><dd>${nProducts}</dd></div>
          <div><dt>Ingelflex varijanti</dt><dd>${ifxCount}</dd></div>
          <div><dt>Programa</dt><dd>${PROGRAMS.length}</dd></div>
        </dl>
      </div>
      </div>
    </section>

    <section class="section section--catalog" data-rail="TP2" data-rail-label="Proizvodi">
      <div class="container">
        <div class="cat" data-catalog>
          <div class="cat__bar">
            <label class="cat__search"><i data-icon="search"></i><input type="search" placeholder="Model ili naziv, npr. ILSI, termo rele, punjač" data-cat-q aria-label="Pretraga kataloga" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>
            <div class="cat__views" role="group" aria-label="Prikaz">
              <button type="button" aria-pressed="true" data-view="grid" aria-label="Prikaz u mreži"><i data-icon="grid"></i></button>
              <button type="button" aria-pressed="false" data-view="rows" aria-label="Prikaz u listi"><i data-icon="rows"></i></button>
            </div>
          </div>
          <div class="cat__filters chips" role="group" aria-label="Program">
            <button type="button" aria-pressed="true" data-cat-prog="">Svi<span>${items.length}</span></button>
            ${chips}
          </div>
          <p class="cat__count" data-cat-count aria-live="polite">Prikazano ${items.length} od ${items.length}</p>
          <div class="pgrid" data-cat-grid>
        ${items.map(productCard).join('\n        ')}
          </div>
          <div class="cat__empty" data-cat-empty hidden>
            <span class="cat__empty-icon"><i data-icon="search"></i></span>
            <h3>Nema rezultata za <q data-cat-term></q></h3>
            <p>Možda uređaj postoji pod drugom oznakom ili ga možemo projektovati po zahtevu.</p>
            <a class="btn btn--primary btn--sm" href="kontakt.html" data-cat-ask>Pitajte nas <i data-icon="arrow-right"></i></a>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--deep section--tight" data-rail="TP3" data-rail-label="Programi">
      <div class="container">
        <header class="sec-head sec-head--row">
          <div>
            <p class="sec-idx" data-reveal><span>02</span>Programi</p>
            <h2 class="sec-title sec-title--sm" data-reveal>Sedam proizvodnih programa</h2>
          </div>
          <a class="svc__link" href="${SITE.catalogPdf}" download data-reveal><i data-icon="download"></i>Katalog (PDF, 1,4 MB)</a>
        </header>
        <div class="ptiles ptiles--lg">
          ${tiles}
        </div>
      </div>
    </section>
${ctaBand({
  title: 'Uređaj koji ne postoji u katalogu?',
  text: 'Projektujemo i proizvodimo po zahtevu: od šeme i štampane ploče do kućišta, atesta i serijske proizvodnje.',
  href: 'kontakt.html?tema=projektovanje',
  label: 'Pošaljite zahtev',
})}`;

  return layout({
    page: 'proizvodi',
    file: 'proizvodi.html',
    title: 'Katalog proizvoda | INGEL Niš',
    description: `Katalog INGEL uređaja: ${nProducts} uređaja i ${ifxCount} Ingelflex varijanti u ${PROGRAMS.length} programa, od opreme za železnicu do industrijskih automata i izvora napajanja.`,
    body,
    jsonld: [crumbsLd(trail)],
  });
}

/* ------------------------------------------------------------------------
   Preusmerenja, podaci za pretragu, sitemap
   ------------------------------------------------------------------------ */
function redirectPage(from, to) {
  const d = PRODUCTS[to];
  return `<!DOCTYPE html>
<html lang="sr-Latn">
<head>
  <meta charset="utf-8">
  <title>${esc(d.model)} — ${esc(d.name)} | INGEL Niš</title>
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${SITE.url}/${to}.html">
  <meta http-equiv="refresh" content="0; url=${to}.html">
</head>
<body>
  <p>Stranica je premeštena: <a href="${to}.html">${esc(d.model)} — ${esc(d.name)}</a></p>
</body>
</html>
`;
}

function catalogData() {
  const items = [];
  catalogItems().forEach((it) => {
    if (it.kind === 'product') {
      items.push({ m: it.model, n: it.short, p: it.progs[0], u: it.url, i: it.img });
    }
  });
  PROG.ingelflex.families.forEach((f) =>
    f.items.forEach(([model, range]) =>
      items.push({ m: model, n: f.fn + (range ? ` · ${range}` : ''), p: 'ingelflex', u: `ingelflex.html#if-${slugify(f.fn)}` })
    )
  );
  const programs = PROGRAMS.map((p) => ({ s: p.slug, n: p.name, sh: p.short, ic: p.icon, c: progCountLabel(p) }));
  return `/* Generisano: node tools/build-site.mjs — ne menjati ručno. */
window.INGEL_CATALOG = ${JSON.stringify({ programs, items })};
`;
}

function sitemap(files) {
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${files.map((f) => `  <url><loc>${SITE.url}/${f === 'index.html' ? '' : f}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
}

/* ------------------------------------------------------------------------
   Ručno pisane stranice: osvežavanje zajedničkih delova
   ------------------------------------------------------------------------ */
function refreshHandPage(file) {
  const path = join(ROOT, file);
  if (!existsSync(path)) {
    console.warn(`  ! nema ${file}`);
    return false;
  }
  let html = readFileSync(path, 'utf8');
  const m = html.match(/<body[^>]*data-page="([^"]+)"/);
  const page = m ? m[1] : 'index';
  const parts = { header: header(page), chip: chip(), footer: footer(page), scripts: scripts() };
  for (const [k, v] of Object.entries(parts)) {
    const re = new RegExp(`(<!-- @${k} -->)[\\s\\S]*?(<!-- /@${k} -->)`);
    if (!re.test(html)) {
      console.warn(`  ! ${file}: nema oznake @${k}`);
      continue;
    }
    html = html.replace(re, (_, a, b) => `${a}\n  ${v}\n  ${b}`);
  }
  writeFileSync(path, html);
  return true;
}

/* ------------------------------------------------------------------------
   Pokretanje
   ------------------------------------------------------------------------ */
const out = [];
const write = (file, html) => {
  writeFileSync(join(ROOT, file), html);
  out.push(file);
};

write('proizvodi.html', catalogPage());
PROGRAMS.forEach((p) => write(`${p.slug}.html`, programPage(PROG[p.slug])));
Object.keys(PRODUCTS).forEach((s) => write(`${s}.html`, productPage(s)));
Object.entries(REDIRECTS).forEach(([from, to]) => writeFileSync(join(ROOT, `${from}.html`), redirectPage(from, to)));

const hand = HAND_PAGES.filter(refreshHandPage);
writeFileSync(join(ROOT, 'assets/js/catalog-data.js'), catalogData());

const listed = [
  'index.html',
  'proizvodi.html',
  ...PROGRAMS.map((p) => `${p.slug}.html`),
  ...Object.keys(PRODUCTS).map((s) => `${s}.html`),
  ...hand.filter((f) => f !== 'index.html' && f !== '404.html'),
];
writeFileSync(join(ROOT, 'sitemap.xml'), sitemap(listed));
writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);

console.log(
  `Gotovo: ${out.length} generisanih stranica, ${Object.keys(REDIRECTS).length} preusmerenje, ${hand.length} ručnih stranica osveženo, sitemap sa ${listed.length} adresa.`
);
