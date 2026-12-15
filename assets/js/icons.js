/**
 * INGEL — set ikonica (48×48, tanka linija).
 *
 * Upotreba u HTML-u:  <i data-icon="train"></i>
 * main.js zamenjuje placeholder inline SVG-om, svakom potezu dodaje pathLength="1"
 * i indeks (--i), pa CSS može da "iscrta" ikonicu potez po potez.
 *
 * Klase unutar ikonica:
 *   .ac   — akcenat (bakar)
 *   .dot  — popunjena tačka (bez linije)
 */
window.INGEL_ICONS = {
  /* ---------- Proizvodni program ---------- */
  train: `
    <rect x="11" y="7" width="26" height="30" rx="5"/>
    <path d="M19 7V4h10v3"/>
    <rect class="ac" x="15" y="11" width="18" height="9" rx="2"/>
    <circle cx="17.5" cy="29" r="2"/>
    <circle cx="30.5" cy="29" r="2"/>
    <path d="M21.5 29h5"/>
    <path d="M16 37l-4 6M32 37l4 6M7 43h34"/>`,

  relay: `
    <rect x="10" y="6" width="28" height="36" rx="3"/>
    <circle cx="17" cy="11.5" r="2"/>
    <circle cx="24" cy="11.5" r="2"/>
    <circle cx="31" cy="11.5" r="2"/>
    <circle cx="17" cy="36.5" r="2"/>
    <circle cx="24" cy="36.5" r="2"/>
    <circle cx="31" cy="36.5" r="2"/>
    <circle class="ac" cx="24" cy="24" r="5"/>
    <path class="ac" d="M24 24l3-3"/>
    <circle class="dot" cx="32" cy="20" r="1.3"/>`,

  psu: `
    <rect x="5" y="10" width="38" height="28" rx="3"/>
    <rect class="ac" x="10" y="15" width="17" height="8" rx="1.5"/>
    <circle cx="35" cy="19" r="3.5"/>
    <circle cx="35" cy="31" r="2.5"/>
    <circle cx="12" cy="31" r="2"/>
    <circle cx="20" cy="31" r="2"/>`,

  battery: `
    <rect x="6" y="14" width="32" height="20" rx="3"/>
    <path d="M38 20h3v8h-3"/>
    <path class="ac" d="M23 17l-5 8h6l-3 6 7-9h-6l3-5z"/>`,

  timer: `
    <circle cx="24" cy="27" r="15"/>
    <path d="M20 6h8M24 6v6M36 14l2.5-2.5"/>
    <path d="M24 14.5v2M36.5 27h-2M24 39.5v-2M11.5 27h2"/>
    <path class="ac" d="M24 27l6-6"/>
    <circle class="dot" cx="24" cy="27" r="1.6"/>`,

  protect: `
    <path d="M24 5l15 6v11c0 10-6.5 17-15 21-8.5-4-15-11-15-21V11z"/>
    <path class="ac" d="M26 13l-7 11h6l-3 9 8-12h-6l2-8z"/>`,

  building: `
    <path d="M10 42V12l14-6v36M24 18h14v24M6 42h36"/>
    <path d="M15 16h4M15 22h4M15 28h4M29 24h4M29 30h4"/>
    <circle class="dot" cx="36" cy="10" r="1.5"/>
    <path class="ac" d="M32.46 6.46A5 5 0 0 1 39.54 6.46"/>`,

  schematic: `
    <path d="M14 12v24l20-12z"/>
    <path d="M6 18h8M6 30h8M34 24h8"/>
    <path class="ac" d="M17.5 18h4M19.5 28v4M17.5 30h4"/>
    <path d="M38 24V8h-5M17 8h-7v10"/>
    <path class="ac" d="M17 8l2-3 3 6 3-6 3 6 3-6 2 3"/>
    <circle class="dot" cx="38" cy="24" r="1.6"/>
    <circle class="dot" cx="10" cy="18" r="1.6"/>`,

  /* ---------- Primena ---------- */
  pylon: `
    <path d="M24 4L14 44M24 4l10 40M10 44h28"/>
    <path d="M8 14h32"/>
    <path d="M19.75 21h8.5M17.5 30h13M15.75 37h16.5M19.75 21l10.75 9M28.25 21l-10.75 9"/>
    <path class="ac" d="M10 14v5M38 14v5"/>`,

  robot: `
    <path d="M8 42h18"/>
    <rect x="12" y="36" width="10" height="6" rx="1"/>
    <path d="M17 36l-4-14M15.3 20.9L31 13"/>
    <circle class="ac" cx="13" cy="21" r="2.5"/>
    <circle class="ac" cx="33" cy="12" r="2.5"/>
    <path d="M35 10l4-4M36 14l5 1"/>`,

  /* ---------- Proces ---------- */
  scope: `
    <rect x="5" y="8" width="38" height="27" rx="3"/>
    <path class="ac" d="M9 25h6l3-9 4 15 3-11 2 5h12"/>
    <path d="M18 35v5M30 35v5M14 40h20"/>`,

  shield: `
    <path d="M24 5l15 6v11c0 10-6.5 17-15 21-8.5-4-15-11-15-21V11z"/>
    <path class="ac" d="M17 24l5 5 9-10"/>`,

  factory: `
    <path d="M6 41V23l9 6v-6l9 6v-6l9 6V9h6v32z"/>
    <path d="M4 41h40"/>
    <path class="ac" d="M12 35h4M20 35h4M28 35h4"/>
    <path d="M33 14h6"/>`,

  cycle: `
    <path d="M38 24A14 14 0 1 1 33.9 14.1"/>
    <path d="M33.9 8.1v6h-6"/>
    <path class="ac" d="M24 16v8l5 4"/>`,

  /* ---------- Hronologija ---------- */
  chip: `
    <rect x="13" y="13" width="22" height="22" rx="3"/>
    <path d="M19 13V7M24 13V7M29 13V7M19 41v-6M24 41v-6M29 41v-6M13 19H7M13 24H7M13 29H7M41 19h-6M41 24h-6M41 29h-6"/>
    <rect class="ac" x="19" y="19" width="10" height="10" rx="1.5"/>`,

  medal: `
    <path d="M17 22L12 6h8l4 9M31 22l5-16h-8l-4 9"/>
    <circle cx="24" cy="31" r="11"/>
    <circle class="ac" cx="24" cy="31" r="6"/>`,

  trophy: `
    <path d="M15 7h18v9a9 9 0 0 1-18 0z"/>
    <path d="M15 10H9a6 6 0 0 0 6 8M33 10h6a6 6 0 0 1-6 8"/>
    <path d="M24 25v7"/>
    <path class="ac" d="M19 32h10l1 9H18z"/>
    <path d="M15 41h18"/>`,

  /* ---------- Kontakt i UI ---------- */
  pin: `
    <path d="M24 43s-13-12-13-22a13 13 0 0 1 26 0c0 10-13 22-13 22z"/>
    <circle class="ac" cx="24" cy="21" r="5"/>`,

  phone: `
    <path d="M14 6h6l3 8-4 3c2 5 6 9 11 11l3-4 8 3v6c0 2-2 4-4 4C20 37 11 28 10 10c0-2 2-4 4-4z"/>
    <path class="ac" d="M29 6a13 13 0 0 1 13 13M29 12a7 7 0 0 1 7 7"/>`,

  fax: `
    <rect x="8" y="18" width="32" height="20" rx="3"/>
    <path d="M14 18V7h15l5 5v6M29 7v5h5"/>
    <path class="ac" d="M13 25h9M13 30h9"/>
    <circle class="dot" cx="29" cy="25" r="1.4"/>
    <circle class="dot" cx="34" cy="25" r="1.4"/>
    <circle class="dot" cx="29" cy="30" r="1.4"/>
    <circle class="dot" cx="34" cy="30" r="1.4"/>
    <path d="M14 38v4h20v-4"/>`,

  mail: `
    <rect x="6" y="11" width="36" height="26" rx="3"/>
    <path class="ac" d="M7 13l17 13 17-13"/>`,

  'arrow-right': `<path d="M8 24h32M30 14l10 10-10 10"/>`,
  'arrow-left': `<path d="M40 24H8M18 14L8 24l10 10"/>`,
  'arrow-up': `<path d="M24 40V8M14 18L24 8l10 10"/>`,
  'chevron-down': `<path d="M12 18l12 12 12-12"/>`,
  check: `<path d="M10 25l9 9 19-20"/>`,
  plus: `<path d="M24 10v28M10 24h28"/>`,
  close: `<path d="M13 13l22 22M35 13L13 35"/>`,

  /* ---------- Katalog, pretraga, upit ---------- */
  search: `
    <circle cx="21" cy="21" r="13"/>
    <path class="ac" d="M30.5 30.5L41 41"/>`,

  list: `
    <rect x="10" y="8" width="28" height="34" rx="3"/>
    <rect class="ac" x="18" y="5" width="12" height="6" rx="1.5"/>
    <path d="M17 21h14M17 28h14M17 35h8"/>`,

  grid: `
    <rect x="7" y="7" width="14" height="14" rx="2"/>
    <rect x="27" y="7" width="14" height="14" rx="2"/>
    <rect x="7" y="27" width="14" height="14" rx="2"/>
    <rect class="ac" x="27" y="27" width="14" height="14" rx="2"/>`,

  rows: `
    <rect x="7" y="8" width="34" height="8" rx="2"/>
    <rect class="ac" x="7" y="20" width="34" height="8" rx="2"/>
    <rect x="7" y="32" width="34" height="8" rx="2"/>`,

  download: `
    <path class="ac" d="M24 6v25M14 21l10 10 10-10"/>
    <path d="M8 33v7h32v-7"/>`,

  doc: `
    <path d="M12 5h17l9 9v29H12z"/>
    <path d="M29 5v9h9"/>
    <path class="ac" d="M17 25h14M17 31h14M17 37h8"/>`,

  copy: `
    <rect x="17" y="17" width="24" height="24" rx="3"/>
    <path class="ac" d="M31 17v-7a2 2 0 0 0-2-2H10a2 2 0 0 0-2 2v19a2 2 0 0 0 2 2h7"/>`,

  external: `
    <path class="ac" d="M28 8h12v12M40 8L22 26"/>
    <path d="M34 28v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V16a2 2 0 0 1 2-2h10"/>`,

  certificate: `
    <rect x="6" y="8" width="36" height="26" rx="2"/>
    <path d="M13 16h22M13 22h12"/>
    <circle class="ac" cx="33" cy="30" r="6"/>
    <path class="ac" d="M29.5 35l-2 8 5.5-3 5.5 3-2-8"/>`,

  ruler: `
    <path d="M6 32L32 6l10 10-26 26z"/>
    <path class="ac" d="M13 25l4 4M18 20l3 3M23 15l4 4M28 10l3 3"/>`,

  bolt: `
    <circle cx="24" cy="24" r="18"/>
    <path class="ac" d="M26 11l-9 15h8l-3 11 10-16h-8z"/>`,

  info: `
    <circle cx="24" cy="24" r="18"/>
    <path class="ac" d="M24 22v12"/>
    <circle class="dot" cx="24" cy="15.5" r="1.6"/>`,

  map: `
    <path d="M6 12l11-4 14 4 11-4v28l-11 4-14-4-11 4z"/>
    <path d="M17 8v28M31 12v28"/>
    <circle class="ac" cx="24" cy="21" r="3"/>`,

  send: `
    <path d="M6 22L42 6 30 42l-7-14z"/>
    <path class="ac" d="M23 28L42 6"/>`,
};
