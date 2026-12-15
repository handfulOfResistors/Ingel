/**
 * INGEL — interakcije podstranica i zajedničkih delova sajta.
 * Čist JavaScript, bez framework-a. Učitava se posle main.js (koristi window.INGEL).
 *
 * Sadržaj:
 *  1. Pomoćne funkcije, obaveštenja (toast)
 *  2. Mega meni (Proizvodi) i mobilni podmeni
 *  3. Brza pretraga ( / ili Ctrl+K )
 *  4. Lista za upit: dugmad, brojač u zaglavlju, fioka, polje u formi
 *  5. Kontakt: popunjavanje iz adrese (?model, ?program, ?tema, ?trazim), kopiranje
 *  6. Katalog: pretraga, filter po programu, prikaz mreža/lista, adresa sa filterom
 *  7. Program: filter uređaja; Ingelflex tabela
 *  8. Proizvod: galerija, merni krst preko fotografije, strelice ← →
 *  9. Katalog PDF: strane, poglavlja i oznake na strani
 * 10. O firmi: medalje
 * 11. Ostalo: "Na vrh", sidra na stranici sa <base>
 */
(() => {
  'use strict';

  /* ======================================================================
     1. Pomoćne funkcije
     ====================================================================== */
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const G = window.INGEL || { renderIcons() {}, draw() {}, reduced: false, smooth: () => 'smooth' };
  const smooth = () => G.smooth();
  const IMG = 'assets/img/proizvodi/';

  const norm = (s = '') =>
    String(s)
      .toLowerCase()
      .replace(/[čć]/g, 'c')
      .replace(/š/g, 's')
      .replace(/ž/g, 'z')
      .replace(/đ/g, 'dj');
  const compact = (s) => s.replace(/[^a-z0-9]+/g, '');
  const tokens = (q) => norm(q).trim().split(/\s+/).filter(Boolean);
  /** Svaka reč upita mora da postoji u tekstu (dozvoljeno i bez crtica/razmaka: "iaep96010"). */
  const matches = (hay, toks) =>
    toks.every((t) => {
      if (hay.includes(t)) return true;
      const tc = compact(t);
      return tc.length > 1 && compact(hay).includes(tc);
    });

  const esc = (s = '') =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function plural(n, one, few, many) {
    const d = n % 10;
    const dd = n % 100;
    if (d === 1 && dd !== 11) return one;
    if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return few;
    return many;
  }

  const typing = (el) =>
    el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  const store = {
    get(k, def) {
      try {
        const v = localStorage.getItem(k);
        return v === null ? def : JSON.parse(v);
      } catch (e) {
        return def;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {
        /* privatni režim: lista važi do zatvaranja stranice */
      }
    },
  };

  const icon = (name) => `<i data-icon="${name}"></i>`;
  const paint = (root) => G.renderIcons(root);

  /** Zaključavanje skrola dok je otvoren prozor (pretraga, fioka). */
  let locks = 0;
  const lockScroll = (on) => {
    locks = Math.max(0, locks + (on ? 1 : -1));
    document.documentElement.classList.toggle('is-locked', locks > 0);
  };

  /* ---------- Obaveštenja ---------- */
  let toastEl = null;
  let toastTimer = 0;
  function toast(html, action) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = `<span class="toast__dot" aria-hidden="true"></span><span class="toast__msg">${html}</span>`;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'toast__act';
      b.textContent = action.label;
      b.addEventListener('click', () => {
        hideToast();
        action.run();
      });
      toastEl.appendChild(b);
    }
    toastEl.classList.remove('is-on');
    void toastEl.offsetWidth;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 4200);
  }
  const hideToast = () => toastEl && toastEl.classList.remove('is-on');

  /* ======================================================================
     2. Mega meni i mobilni podmeni
     ====================================================================== */
  function initMega() {
    const hdr = $('[data-hdr]');
    const btn = $('[data-mega-btn]');
    const mega = $('[data-mega]');
    if (!hdr || !btn || !mega) return { close() {} };
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let openT = 0;
    let closeT = 0;

    const isOpen = () => hdr.classList.contains('mega-open');
    const setOpen = (open, focusFirst) => {
      clearTimeout(openT);
      clearTimeout(closeT);
      if (open === isOpen()) return;
      hdr.classList.toggle('mega-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open) {
        const on = $('[data-mega-pane].is-on', mega);
        if (on) G.draw(on);
        if (focusFirst) {
          const first = $('[data-mega-prog].is-on', mega) || $('[data-mega-prog]', mega);
          if (first) first.focus();
        }
      }
    };

    btn.addEventListener('click', () => setOpen(!isOpen()));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true, true);
      }
    });

    // Prelaz mišem: kratka zadrška pri otvaranju i zatvaranju (da se ne trza pri prolasku)
    const enter = () => {
      if (!fine.matches) return;
      clearTimeout(closeT);
      if (!isOpen()) openT = setTimeout(() => setOpen(true), 110);
    };
    const leave = () => {
      if (!fine.matches) return;
      clearTimeout(openT);
      closeT = setTimeout(() => setOpen(false), 260);
    };
    [btn, mega].forEach((el) => {
      el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && enter());
      el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && leave());
    });

    // Program pod kursorom/fokusom bira desni panel sa modelima
    const progs = $$('[data-mega-prog]', mega);
    const panes = $$('[data-mega-pane]', mega);
    const pick = (slug) => {
      progs.forEach((a) => a.classList.toggle('is-on', a.dataset.megaProg === slug));
      panes.forEach((p) => {
        const on = p.dataset.megaPane === slug;
        if (on && !p.classList.contains('is-on')) {
          p.classList.add('is-on');
          G.draw(p);
        } else if (!on) p.classList.remove('is-on');
      });
    };
    progs.forEach((a) => {
      a.addEventListener('pointerenter', () => pick(a.dataset.megaProg));
      a.addEventListener('focus', () => pick(a.dataset.megaProg));
    });
    $('.mega__progs', mega).addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const i = progs.indexOf(document.activeElement);
      const n = progs[(i + (e.key === 'ArrowDown' ? 1 : -1) + progs.length) % progs.length];
      n.focus();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) {
        const inside = mega.contains(document.activeElement);
        setOpen(false);
        if (inside) btn.focus();
      }
    });
    document.addEventListener('pointerdown', (e) => {
      if (isOpen() && !mega.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    // Fokus napušta meni (Tab) → zatvori
    mega.addEventListener('focusout', (e) => {
      if (e.relatedTarget && !mega.contains(e.relatedTarget) && e.relatedTarget !== btn) setOpen(false);
    });
    mega.addEventListener('click', (e) => {
      if (e.target.closest('a')) setOpen(false);
    });
    window.matchMedia('(max-width: 960px)').addEventListener('change', (e) => e.matches && setOpen(false));

    return { close: () => setOpen(false) };
  }

  function initMnav() {
    $$('[data-mnav-toggle]').forEach((b) => {
      const sub = document.getElementById(b.getAttribute('aria-controls'));
      if (!sub) return;
      b.addEventListener('click', () => {
        const open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(open));
        sub.hidden = !open;
        if (open) G.draw(sub);
      });
    });
  }

  /* ======================================================================
     3. Brza pretraga
     ====================================================================== */
  const CAT = window.INGEL_CATALOG || { programs: [], items: [] };
  const PROGS = Object.fromEntries(CAT.programs.map((p) => [p.s, p]));
  const PAGES = [
    { m: 'Svi proizvodi', n: 'Katalog sa pretragom i filterima', u: 'proizvodi.html', ic: 'grid' },
    { m: 'Katalog u PDF-u', n: 'Ceo program na dve strane · 1,4 MB', u: 'katalog-download.html', ic: 'doc' },
    { m: 'O firmi', n: 'Istorijat, nagrade, atesti i ISO 9001', u: 'o-firmi.html', ic: 'medal' },
    { m: 'Kontakt', n: 'Unska 29, Niš · 018/571-091 · info@ingel.biz', u: 'kontakt.html', ic: 'phone' },
  ];
  const FEATURED = ['IAEP-96010', 'EDB-1M', 'ILSI-8716', 'APA-24', 'IR-1', 'MC-VR'];

  CAT.items.forEach((it) => {
    const pr = PROGS[it.p];
    it._m = norm(it.m);
    it._h = norm(`${it.m} ${it.n} ${pr ? pr.n + ' ' + pr.sh : ''}`);
  });

  function initPalette(mega) {
    const openers = $$('[data-search-open]');
    if (!openers.length && !CAT.items.length) return;

    let root = null;
    let input = null;
    let list = null;
    let opts = [];
    let active = -1;
    let opener = null;

    function build() {
      root = document.createElement('div');
      root.className = 'pal';
      root.hidden = true;
      root.innerHTML = `
        <div class="pal__scrim" data-pal-close></div>
        <div class="pal__box" role="dialog" aria-modal="true" aria-label="Pretraga proizvoda">
          <div class="pal__field">
            ${icon('search')}
            <input type="text" placeholder="Model, naziv ili program, npr. ILSI ili punjač" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" aria-label="Pretraga proizvoda">
            <button type="button" class="pal__esc" data-pal-close aria-label="Zatvori pretragu">Esc</button>
          </div>
          <div class="pal__body">
            <ul class="pal__list" id="pal-list" role="listbox" aria-label="Rezultati"></ul>
          </div>
          <div class="pal__foot">
            <span><kbd>↑</kbd><kbd>↓</kbd> izbor</span>
            <span><kbd>↵</kbd> otvori</span>
            <span class="pal__hide-sm"><kbd>Esc</kbd> zatvori</span>
            <a href="proizvodi.html">Ceo katalog ${icon('arrow-right')}</a>
          </div>
        </div>`;
      document.body.appendChild(root);
      paint(root);
      input = $('input', root);
      list = $('.pal__list', root);

      $$('[data-pal-close]', root).forEach((el) => el.addEventListener('click', close));
      input.addEventListener('input', render);
      input.addEventListener('keydown', onKey);
      list.addEventListener('pointermove', (e) => {
        const li = e.target.closest('[role="option"]');
        if (li) setActive(opts.indexOf(li), false);
      });
      // Fokus ostaje u prozoru
      root.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const f = $$('input, a[href], button', $('.pal__box', root)).filter((el) => el.offsetParent !== null);
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0].focus();
        }
      });
    }

    function hl(text, toks) {
      const n = norm(text);
      if (n.length !== text.length || !toks.length) return esc(text);
      const marks = new Array(text.length).fill(false);
      toks.forEach((t) => {
        const i = n.indexOf(t);
        if (i >= 0) for (let k = i; k < i + t.length; k++) marks[k] = true;
      });
      let out = '';
      let open = false;
      for (let k = 0; k < text.length; k++) {
        if (marks[k] && !open) {
          out += '<mark>';
          open = true;
        } else if (!marks[k] && open) {
          out += '</mark>';
          open = false;
        }
        out += esc(text[k]);
      }
      return out + (open ? '</mark>' : '');
    }

    function row(o, toks, k) {
      const thumb = o.i
        ? `<img src="${IMG}${esc(o.i)}" alt="" loading="lazy" width="44" height="44">`
        : icon(o.ic || (PROGS[o.p] && PROGS[o.p].ic) || 'chip');
      const tag = o.tag || (PROGS[o.p] ? PROGS[o.p].sh : '');
      return `<li role="option" id="pal-o-${k}" aria-selected="false"><a href="${esc(o.u)}" tabindex="-1">
          <span class="pal__thumb${o.i ? ' has-img' : ''}">${thumb}</span>
          <span class="pal__txt"><b>${hl(o.m, toks)}</b><small>${hl(o.n, toks)}</small></span>
          ${tag ? `<span class="pal__tag">${esc(tag)}</span>` : ''}
          <span class="pal__go" aria-hidden="true">${icon('arrow-right')}</span>
        </a></li>`;
    }

    function group(title, rows) {
      return rows.length ? `<li class="pal__group" role="presentation">${title}</li>${rows.join('')}` : '';
    }

    function render() {
      const q = input.value;
      const toks = tokens(q);
      let k = 0;
      let html = '';

      if (!toks.length) {
        const feat = FEATURED.map((m) => CAT.items.find((it) => it.m === m)).filter(Boolean);
        html += group('Često traženo', feat.map((o) => row(o, [], k++)));
        html += group(
          'Programi',
          CAT.programs.map((p) => row({ m: p.n, n: p.c, u: `${p.s}.html`, ic: p.ic, tag: 'Program' }, [], k++))
        );
        html += group('Stranice', PAGES.map((p) => row(p, [], k++)));
      } else {
        const t0 = toks[0];
        const found = CAT.items
          .filter((it) => matches(it._h, toks))
          .map((it) => {
            let s = 0;
            if (it._m.startsWith(t0) || compact(it._m).startsWith(compact(t0))) s += 4;
            else if (it._m.includes(t0)) s += 2;
            if (norm(it.n).includes(t0)) s += 1;
            if (it.i) s += 0.5;
            return { it, s };
          })
          .sort((a, b) => b.s - a.s || a.it.m.localeCompare(b.it.m, 'sr'))
          .slice(0, 24)
          .map((r) => r.it);
        const progs = CAT.programs.filter((p) => matches(norm(`${p.n} ${p.sh}`), toks));
        const pages = PAGES.filter((p) => matches(norm(`${p.m} ${p.n}`), toks));
        html += group(`Proizvodi · ${found.length}${found.length === 24 ? '+' : ''}`, found.map((o) => row(o, toks, k++)));
        html += group(
          'Programi',
          progs.map((p) => row({ m: p.n, n: p.c, u: `${p.s}.html`, ic: p.ic, tag: 'Program' }, toks, k++))
        );
        html += group('Stranice', pages.map((p) => row(p, toks, k++)));
        if (!k) {
          html = `<li class="pal__none" role="presentation">
              <span class="pal__none-ico">${icon('search')}</span>
              <b>Nema rezultata za „${esc(q.trim())}“</b>
              <span>Možda postoji pod drugom oznakom ili ga možemo projektovati po zahtevu.</span>
              <a class="btn btn--primary btn--sm" href="kontakt.html?trazim=${encodeURIComponent(q.trim())}">Pitajte nas ${icon('arrow-right')}</a>
            </li>`;
        }
      }
      list.innerHTML = html;
      paint(list);
      opts = $$('[role="option"]', list);
      setActive(opts.length ? 0 : -1, false);
    }

    function setActive(i, scroll = true) {
      if (i === active && opts[i] && opts[i].getAttribute('aria-selected') === 'true') return;
      if (opts[active]) opts[active].setAttribute('aria-selected', 'false');
      active = i;
      if (opts[i]) {
        opts[i].setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', opts[i].id);
        if (scroll) opts[i].scrollIntoView({ block: 'nearest' });
      } else input.removeAttribute('aria-activedescendant');
    }

    function onKey(e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!opts.length) return;
        setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length);
      } else if (e.key === 'Enter') {
        const a = opts[active] && $('a', opts[active]);
        if (a) {
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) window.open(a.href, '_blank', 'noopener');
          else window.location.href = a.href;
        }
      }
    }

    function open(from) {
      if (!root) build();
      if (!root.hidden) return;
      mega.close();
      opener = from || document.activeElement;
      root.hidden = false;
      lockScroll(true);
      render();
      requestAnimationFrame(() => {
        root.classList.add('is-on');
        input.focus();
        input.select();
      });
    }
    function close() {
      if (!root || root.hidden) return;
      root.classList.remove('is-on');
      lockScroll(false);
      setTimeout(() => (root.hidden = true), G.reduced ? 0 : 180);
      if (opener && opener.focus) opener.focus();
    }

    openers.forEach((b) => b.addEventListener('click', () => open(b)));
    document.addEventListener('keydown', (e) => {
      if (root && !root.hidden && e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'k') {
        e.preventDefault();
        open();
      } else if (e.key === '/' && !typing(document.activeElement) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Na stranici kataloga "/" vodi u njegovu pretragu
        const catQ = $('[data-cat-q]');
        e.preventDefault();
        if (catQ) {
          catQ.focus();
          catQ.select();
        } else open();
      }
    });
  }

  /* ======================================================================
     4. Lista za upit
     ====================================================================== */
  const UPIT_KEY = 'ingel-upit';
  const upit = {
    list: store.get(UPIT_KEY, []).filter((x) => x && x.m),
    subs: [],
    has(m) {
      return this.list.some((x) => x.m === m);
    },
    add(it) {
      if (!this.has(it.m)) this.list.push(it);
      this.save();
    },
    remove(m) {
      this.list = this.list.filter((x) => x.m !== m);
      this.save();
    },
    clear() {
      this.list = [];
      this.save();
    },
    save() {
      store.set(UPIT_KEY, this.list);
      this.emit();
    },
    emit() {
      this.subs.forEach((fn) => fn(this.list));
    },
    on(fn) {
      this.subs.push(fn);
      fn(this.list);
    },
  };
  const upitHref = (s) => (!s ? 'proizvodi.html' : s.includes('.html') ? s : `${s}.html`);
  const upitLabel = (x) => (x.n ? `${x.m} (${x.n})` : x.m);

  function initUpit() {
    // Sinhronizacija između otvorenih kartica
    window.addEventListener('storage', (e) => {
      if (e.key !== UPIT_KEY) return;
      upit.list = store.get(UPIT_KEY, []);
      upit.emit();
    });

    /* ---------- Brojač u zaglavlju ---------- */
    const badge = $('[data-upit-count]');
    const opener = $('[data-upit-open]');
    let lastN = upit.list.length;
    upit.on((l) => {
      if (!badge) return;
      badge.textContent = String(l.length);
      badge.hidden = !l.length;
      if (opener) opener.setAttribute('aria-label', l.length ? `Lista za upit: ${l.length} ${plural(l.length, 'model', 'modela', 'modela')}` : 'Lista za upit je prazna');
      if (l.length > lastN && !G.reduced) {
        badge.classList.remove('is-bump');
        void badge.offsetWidth;
        badge.classList.add('is-bump');
      }
      lastN = l.length;
    });

    /* ---------- Dugmad "Dodaj u upit" ---------- */
    const btns = $$('[data-upit-add]');
    btns.forEach((b) => {
      // Ikonica potvrde pored "+"; CSS prikazuje jednu od njih prema aria-pressed
      if (!$('.ico--check', b)) {
        const ph = document.createElement('i');
        ph.dataset.icon = 'check';
        const plus = $('.ico--plus', b);
        if (plus) plus.after(ph);
        else b.prepend(ph);
        paint(b);
      }
      b.addEventListener('click', () => {
        const m = b.dataset.model;
        if (upit.has(m)) {
          upit.remove(m);
          toast(`<b>${esc(m)}</b> je uklonjen iz liste za upit.`);
        } else {
          upit.add({ m, s: b.dataset.slug, n: b.dataset.name });
          const n = upit.list.length;
          toast(`<b>${esc(m)}</b> je u listi za upit · ${n} ${plural(n, 'model', 'modela', 'modela')}`, {
            label: 'Pogledajte listu',
            run: () => drawer.open(),
          });
          G.draw(b);
        }
      });
    });
    upit.on(() =>
      btns.forEach((b) => {
        const on = upit.has(b.dataset.model);
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', `${on ? 'Uklonite' : 'Dodajte'} ${b.dataset.model} ${on ? 'iz liste' : 'u listu'} za upit`);
        const lbl = $('[data-upit-label]', b);
        if (lbl) lbl.textContent = on ? 'U listi za upit' : 'Dodaj u upit';
      })
    );

    /* ---------- Fioka sa listom ---------- */
    const drawer = initDrawer(opener);

    /* ---------- Polje sa modelima u kontakt formi ---------- */
    const field = $('[data-upit-field]');
    if (field) {
      const chips = $('[data-upit-chips]', field);
      const input = $('[data-upit-input]', field);
      const count = $('[data-upit-field-count]', field);
      const ponuda = $('[data-topic="ponuda"]');
      upit.on((l) => {
        field.hidden = !l.length;
        input.value = l.map(upitLabel).join('; ');
        count.textContent = l.length ? `· ${l.length}` : '';
        chips.innerHTML = l
          .map(
            (x) =>
              `<li><a href="${esc(upitHref(x.s))}"><b>${esc(x.m)}</b>${x.n ? `<small>${esc(x.n)}</small>` : ''}</a><button type="button" data-rm="${esc(x.m)}" aria-label="Uklonite ${esc(x.m)} iz upita">${icon('close')}</button></li>`
          )
          .join('');
        paint(chips);
        if (l.length && ponuda && !ponuda.checked) ponuda.checked = true;
      });
      chips.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rm]');
        if (b) upit.remove(b.dataset.rm);
      });
    }
    document.addEventListener('ingel:sent', () => upit.clear());
  }

  function initDrawer(opener) {
    let root = null;
    let list = null;
    let back = null;
    const onKontakt = !!$('[data-upit-field]');

    function build() {
      root = document.createElement('div');
      root.className = 'drawer';
      root.hidden = true;
      root.innerHTML = `
        <div class="drawer__scrim" data-drawer-close></div>
        <aside class="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
          <header class="drawer__head">
            <div>
              <p class="drawer__kicker"><span class="led"></span>Lista za upit</p>
              <h2 id="drawer-title">Modeli za ponudu</h2>
            </div>
            <button class="drawer__x" type="button" data-drawer-close aria-label="Zatvorite listu">${icon('close')}</button>
          </header>
          <div class="drawer__body">
            <ul class="drawer__list" data-drawer-list></ul>
            <div class="drawer__empty" data-drawer-empty>
              <span class="drawer__empty-ico">${icon('list')}</span>
              <b>Lista je prazna</b>
              <p>Dodajte modele dugmetom ${icon('plus')} na karticama proizvoda, pa pošaljite jedan upit za sve.</p>
              <a class="btn btn--ghost btn--sm" href="proizvodi.html">Katalog proizvoda ${icon('arrow-right')}</a>
            </div>
          </div>
          <footer class="drawer__foot" data-drawer-foot>
            <button class="drawer__clear" type="button" data-drawer-clear>Ispraznite listu</button>
            <a class="btn btn--primary" href="kontakt.html?upit=1#upit" data-drawer-send>Pošaljite upit ${icon('arrow-right')}</a>
          </footer>
        </aside>`;
      document.body.appendChild(root);
      paint(root);
      list = $('[data-drawer-list]', root);
      $$('[data-drawer-close]', root).forEach((el) => el.addEventListener('click', close));
      $('[data-drawer-clear]', root).addEventListener('click', () => {
        const n = upit.list.length;
        const saved = upit.list.slice();
        upit.clear();
        toast(`Lista je ispražnjena (${n}).`, {
          label: 'Vratite',
          run: () => {
            upit.list = saved;
            upit.save();
          },
        });
      });
      $('[data-drawer-send]', root).addEventListener('click', (e) => {
        if (!onKontakt) return;
        e.preventDefault();
        close();
        const form = $('[data-form]');
        if (form) {
          form.scrollIntoView({ behavior: smooth(), block: 'start' });
          const first = $('input[name="ime"]', form);
          if (first) setTimeout(() => first.focus({ preventScroll: true }), 400);
        }
      });
      list.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rm]');
        if (b) upit.remove(b.dataset.rm);
      });
      root.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
        if (e.key !== 'Tab') return;
        const f = $$('a[href], button', $('.drawer__panel', root)).filter((el) => el.offsetParent !== null);
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0].focus();
        }
      });
      upit.on(renderList);
    }

    function renderList(l) {
      if (!root) return;
      list.innerHTML = l
        .map(
          (x, k) => `<li style="--k:${k}">
            <span class="drawer__n">${String(k + 1).padStart(2, '0')}</span>
            <a href="${esc(upitHref(x.s))}"><b>${esc(x.m)}</b>${x.n ? `<small>${esc(x.n)}</small>` : ''}</a>
            <button type="button" data-rm="${esc(x.m)}" aria-label="Uklonite ${esc(x.m)}">${icon('close')}</button>
          </li>`
        )
        .join('');
      paint(list);
      $('[data-drawer-empty]', root).hidden = !!l.length;
      $('[data-drawer-foot]', root).hidden = !l.length;
      $('#drawer-title', root).textContent = l.length
        ? `${l.length} ${plural(l.length, 'model', 'modela', 'modela')} za ponudu`
        : 'Modeli za ponudu';
    }

    function open() {
      if (!root) build();
      if (!root.hidden) return;
      back = document.activeElement;
      root.hidden = false;
      lockScroll(true);
      requestAnimationFrame(() => {
        root.classList.add('is-on');
        $('.drawer__x', root).focus();
      });
    }
    function close() {
      if (!root || root.hidden) return;
      root.classList.remove('is-on');
      lockScroll(false);
      setTimeout(() => (root.hidden = true), G.reduced ? 0 : 320);
      if (back && back.focus) back.focus();
    }
    if (opener) opener.addEventListener('click', open);
    return { open, close };
  }

  /* ======================================================================
     5. Kontakt: popunjavanje iz adrese i kopiranje
     ====================================================================== */
  function initKontakt() {
    const form = $('[data-form]');
    if (!form) return;
    const params = new URLSearchParams(window.location.search);
    const msg = $('[data-message]', form);
    const check = (t) => {
      const el = $(`[data-topic="${t}"]`, form);
      if (el) el.checked = true;
    };
    const model = params.get('model');
    const program = params.get('program');
    const tema = params.get('tema');
    const trazim = params.get('trazim');
    let text = '';
    if (model) {
      check('ponuda');
      const it = CAT.items.find((x) => x.m === model);
      if (it && !upit.has(model)) upit.add({ m: it.m, s: it.u.replace(/\.html$/, ''), n: it.n });
      text = `Molimo ponudu za ${model}.\nKoličina: \nRok isporuke: `;
    } else if (program) {
      check('ponuda');
      text = `Zanima nas program: ${program}.\nModeli i količine: `;
    } else if (trazim) {
      check('projektovanje');
      text = `Tražimo uređaj: ${trazim}.\nPrimena i zahtevi: `;
    }
    if (tema) check(tema);
    if (params.get('upit')) check('ponuda');
    if (text && msg && !msg.value) msg.value = text;
  }

  function initCopy() {
    $$('[data-copy]').forEach((b) => {
      b.addEventListener('click', async () => {
        const v = b.dataset.copy;
        let ok = false;
        try {
          await navigator.clipboard.writeText(v);
          ok = true;
        } catch (e) {
          const t = document.createElement('textarea');
          t.value = v;
          t.setAttribute('readonly', '');
          t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
          document.body.appendChild(t);
          t.select();
          try {
            ok = document.execCommand('copy');
          } catch (er) {
            ok = false;
          }
          t.remove();
        }
        if (ok) {
          b.classList.add('is-done');
          setTimeout(() => b.classList.remove('is-done'), 1400);
          toast(`Kopirano: <b>${esc(v)}</b>`);
        } else toast(`Kopiranje nije uspelo: <b>${esc(v)}</b>`);
      });
    });
  }

  /* ======================================================================
     6. Katalog
     ====================================================================== */
  /** Ponovo pokreće ulaznu animaciju vidljivih kartica (posle filtriranja). */
  function animateCards(grid, cards) {
    if (G.reduced) return;
    grid.classList.remove('is-anim');
    let k = 0;
    cards.forEach((c) => !c.hidden && c.style.setProperty('--k', String(Math.min(k++, 14))));
    void grid.offsetWidth;
    grid.classList.add('is-anim');
  }

  function initCatalog() {
    const root = $('[data-catalog]');
    if (!root) return;
    const q = $('[data-cat-q]', root);
    const grid = $('[data-cat-grid]', root);
    const cards = $$('[data-item]', grid);
    const chips = $$('[data-cat-prog]', root);
    const count = $('[data-cat-count]', root);
    const empty = $('[data-cat-empty]', root);
    const term = $('[data-cat-term]', root);
    const ask = $('[data-cat-ask]', root);
    const views = $$('[data-view]', root);
    const total = cards.length;
    const data = cards.map((c) => ({ c, h: c.dataset.search, p: c.dataset.prog.split(' ') }));

    const params = new URLSearchParams(window.location.search);
    let prog = params.get('program') || '';
    if (prog && !chips.some((b) => b.dataset.catProg === prog)) prog = '';
    if (params.get('q')) q.value = params.get('q');

    function apply(anim = true) {
      const toks = tokens(q.value);
      let shown = 0;
      const perProg = {};
      data.forEach((d) => {
        const hit = matches(d.h, toks);
        if (hit) {
          d.p.forEach((p) => (perProg[p] = (perProg[p] || 0) + 1));
          perProg[''] = (perProg[''] || 0) + 1;
        }
        const on = hit && (!prog || d.p.includes(prog));
        d.c.hidden = !on;
        if (on) shown++;
      });
      // Brojevi na filterima prate trenutnu pretragu
      chips.forEach((b) => {
        const n = perProg[b.dataset.catProg] || 0;
        b.setAttribute('aria-pressed', String(b.dataset.catProg === prog));
        const s = $('span', b);
        if (s) s.textContent = String(n);
        b.classList.toggle('is-zero', !n);
      });
      count.textContent =
        shown === total ? `Prikazano svih ${total}` : `Prikazano ${shown} od ${total}${toks.length ? ` za „${q.value.trim()}“` : ''}`;
      empty.hidden = shown > 0;
      if (!shown) {
        term.textContent = q.value.trim() || (PROGS[prog] ? PROGS[prog].n : '');
        ask.href = `kontakt.html?trazim=${encodeURIComponent(q.value.trim())}`;
      }
      if (anim) animateCards(grid, cards);

      const u = new URL(window.location.href);
      q.value.trim() ? u.searchParams.set('q', q.value.trim()) : u.searchParams.delete('q');
      prog ? u.searchParams.set('program', prog) : u.searchParams.delete('program');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    }

    let t = 0;
    q.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(apply, 90);
    });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && q.value) {
        e.stopPropagation();
        q.value = '';
        apply();
      }
    });
    chips.forEach((b) =>
      b.addEventListener('click', () => {
        prog = b.dataset.catProg === prog ? '' : b.dataset.catProg;
        apply();
      })
    );

    // Prikaz: mreža ili lista (pamti se)
    const setView = (v) => {
      grid.classList.toggle('is-rows', v === 'rows');
      views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
      store.set('ingel-view', v);
    };
    views.forEach((b) =>
      b.addEventListener('click', () => {
        setView(b.dataset.view);
        animateCards(grid, cards);
      })
    );
    setView(store.get('ingel-view', 'grid'));

    // Traka sa pretragom dobija senku kad se "zalepi" ispod zaglavlja
    const bar = $('.cat__bar', root);
    if (bar && 'IntersectionObserver' in window) {
      const s = document.createElement('div');
      s.className = 'cat__sentinel';
      bar.before(s);
      new IntersectionObserver(([e]) => bar.classList.toggle('is-stuck', !e.isIntersecting && e.boundingClientRect.top < 200), {
        rootMargin: '-73px 0px 0px 0px',
      }).observe(s);
    }

    apply(false);
  }

  /* ======================================================================
     7. Program: filter uređaja i Ingelflex tabela
     ====================================================================== */
  function initProgramFilter() {
    const q = $('[data-pfilter]');
    const grid = $('[data-pgrid]');
    if (!q || !grid) return;
    const cards = $$('[data-item]', grid);
    const count = $('[data-pfilter-count]');
    const empty = $('[data-pgrid-empty]');
    const word = (n) => `${n} ${plural(n, 'uređaj', 'uređaja', 'uređaja')}`;
    const apply = () => {
      const toks = tokens(q.value);
      let n = 0;
      cards.forEach((c) => {
        const on = matches(c.dataset.search, toks);
        c.hidden = !on;
        if (on) n++;
      });
      count.textContent = toks.length ? `${word(n)} od ${cards.length}` : word(cards.length);
      if (empty) empty.hidden = n > 0;
      animateCards(grid, cards);
    };
    q.addEventListener('input', apply);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && q.value) {
        e.stopPropagation();
        q.value = '';
        apply();
      }
    });
  }

  function initIfx() {
    const root = $('[data-ifx]');
    if (!root) return;
    const q = $('[data-ifx-q]', root);
    const sups = $$('[data-ifx-sup]', root);
    const empty = $('[data-ifx-empty]', root);
    const fams = $$('.ifx__fam', root).map((tb) => {
      const rows = $$('[data-ifx-row]', tb);
      return { tb, rows, fn: rows[0] ? $('th', rows[0]).textContent.trim() : '' };
    });
    let sup = '';

    const apply = () => {
      const toks = tokens(q.value);
      let total = 0;
      fams.forEach(({ tb, rows, fn }) => {
        let first = true;
        rows.forEach((r) => {
          const on = matches(r.dataset.search, toks) && (!sup || r.dataset.sup.split(' ').includes(sup));
          r.hidden = !on;
          const th = $('th', r);
          // Naziv funkcije stoji u prvom vidljivom redu porodice
          if (on) {
            th.innerHTML = first ? esc(fn) : `<span class="sr-only">${esc(fn)}</span>`;
            r.classList.toggle('is-first', first);
            first = false;
            total++;
          }
        });
        tb.hidden = first;
      });
      empty.hidden = total > 0;
      sups.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ifxSup === sup)));
    };
    q.addEventListener('input', apply);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && q.value) {
        e.stopPropagation();
        q.value = '';
        apply();
      }
    });
    sups.forEach((b) =>
      b.addEventListener('click', () => {
        sup = b.dataset.ifxSup;
        apply();
      })
    );

    // Dolazak sa #if-… (mega meni, katalog): porodica se kratko istakne
    const flash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const fam = fams.find((f) => f.tb.id === id);
      if (!fam) return;
      fam.tb.classList.remove('is-flash');
      void fam.tb.offsetWidth;
      fam.tb.classList.add('is-flash');
    };
    window.addEventListener('hashchange', flash);
    flash();
  }

  /* ======================================================================
     8. Proizvod: galerija, merni krst, strelice
     ====================================================================== */
  function initProduct() {
    const gal = $('[data-gallery]');
    if (gal) {
      const main = $('[data-gallery-main]', gal);
      const thumbs = $$('[data-thumb]', gal);
      thumbs.forEach((b) =>
        b.addEventListener('click', () => {
          if (b.getAttribute('aria-pressed') === 'true') return;
          thumbs.forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
          main.classList.add('is-swap');
          setTimeout(
            () => {
              main.src = b.dataset.thumb;
              main.width = Number(b.dataset.w);
              main.height = Number(b.dataset.h);
              main.classList.remove('is-swap');
            },
            G.reduced ? 0 : 160
          );
        })
      );

      // Merni krst sa koordinatama preko fotografije (kao na tehničkom crtežu)
      const stage = $('.plate__stage', gal);
      if (stage && window.matchMedia('(pointer: fine)').matches) {
        const xy = document.createElement('span');
        xy.className = 'plate__xy';
        xy.setAttribute('aria-hidden', 'true');
        stage.appendChild(xy);
        stage.addEventListener('pointermove', (e) => {
          const r = stage.getBoundingClientRect();
          const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
          const y = Math.max(0, Math.min(r.height, e.clientY - r.top));
          stage.style.setProperty('--px', `${x}px`);
          stage.style.setProperty('--py', `${y}px`);
          xy.textContent = `X ${String(Math.round((x / r.width) * 100)).padStart(3, '0')} · Y ${String(Math.round((y / r.height) * 100)).padStart(3, '0')}`;
          stage.classList.add('is-measure');
        });
        stage.addEventListener('pointerleave', () => stage.classList.remove('is-measure'));
      }
    }

    // ← → prelaze na prethodni/sledeći proizvod iz programa
    const prev = $('[data-pager="prev"]');
    const next = $('[data-pager="next"]');
    if (prev || next) {
      document.addEventListener('keydown', (e) => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || typing(document.activeElement)) return;
        if ($('.pal:not([hidden])') || $('.drawer:not([hidden])')) return;
        const a = e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : null;
        if (!a) return;
        a.classList.add('is-key');
        window.location.href = a.href;
      });
    }
  }

  /* ======================================================================
     9. Katalog PDF: strane, poglavlja, oznake
     ====================================================================== */
  function initKview() {
    const root = $('[data-kview]');
    if (!root) return;
    const tabs = $$('[data-kpage-tab]', root);
    const pages = $$('[data-kpage]', root);
    const spots = $$('[data-spot]', root);
    const toc = $$('[data-toc]', root);

    const show = (n) => {
      tabs.forEach((t) => {
        const on = t.dataset.kpageTab === n;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      pages.forEach((p) => p.classList.toggle('is-on', p.dataset.kpage === n));
    };
    const light = (id) => {
      spots.forEach((s) => s.classList.toggle('is-lit', s.dataset.spot === id));
      toc.forEach((li) => li.classList.toggle('is-lit', li.dataset.toc === id));
      root.classList.toggle('has-lit', !!id);
    };

    tabs.forEach((t) => {
      t.addEventListener('click', () => show(t.dataset.kpageTab));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const i = tabs.indexOf(t);
        const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        show(n.dataset.kpageTab);
        n.focus();
      });
    });
    toc.forEach((li) => {
      const on = () => {
        show(li.dataset.pageOf);
        light(li.dataset.toc);
      };
      li.addEventListener('pointerenter', on);
      li.addEventListener('focusin', on);
      li.addEventListener('pointerleave', () => light(''));
      li.addEventListener('focusout', () => light(''));
    });
    spots.forEach((s) => {
      s.addEventListener('pointerenter', () => light(s.dataset.spot));
      s.addEventListener('focus', () => light(s.dataset.spot));
      s.addEventListener('pointerleave', () => light(''));
      s.addEventListener('blur', () => light(''));
    });
  }

  /* ======================================================================
     10. O firmi: medalje
     ====================================================================== */
  function initMedals() {
    const root = $('[data-medals]');
    if (!root) return;
    $$('.m', root).forEach((m, k) => m.style.setProperty('--k', String(k)));
    const lit = () => root.classList.add('is-lit');
    if ('IntersectionObserver' in window && !G.reduced) {
      const io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          lit();
        },
        { threshold: 0.4 }
      );
      io.observe(root);
    } else lit();

    // Prelaz preko zbira ističe odgovarajuće medalje
    const kinds = ['gold', 'silver', 'cup'];
    $$('.medals__sum > div', root).forEach((d, i) => {
      d.tabIndex = 0;
      const on = () => (root.dataset.focus = kinds[i]);
      const off = () => delete root.dataset.focus;
      d.addEventListener('pointerenter', on);
      d.addEventListener('focus', on);
      d.addEventListener('pointerleave', off);
      d.addEventListener('blur', off);
    });
  }

  /* ======================================================================
     11. Ostalo
     ====================================================================== */
  function initMisc() {
    $$('[data-to-top]').forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: smooth() });
      })
    );
    // Stranica 404 ima <base href="/">: sidra "#…" bi inače vodila na početnu
    if ($('base[href]')) {
      document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a) return;
        const id = a.getAttribute('href').slice(1);
        const el = id && document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        el.scrollIntoView({ behavior: smooth() });
        if (id === 'main') {
          el.setAttribute('tabindex', '-1');
          el.focus({ preventScroll: true });
        }
      });
    }
  }

  /* ======================================================================
     Pokretanje
     ====================================================================== */
  const mega = initMega();
  initMnav();
  initPalette(mega);
  initUpit();
  initKontakt();
  initCopy();
  initCatalog();
  initProgramFilter();
  initIfx();
  initProduct();
  initKview();
  initMedals();
  initMisc();
})();
