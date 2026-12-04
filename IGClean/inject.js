// ==UserScript==
// @name         IG bez Reels
// @description  Hides Instagram Reels
// @version      1.3
// @match        https://www.instagram.com/*
// @match        https://instagram.com/*
// @match        https://m.instagram.com/*
// @include      https://www.instagram.com/*
// @include      *instagram.com*
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  // ===== NASTAVENIA (true = zapnuté, false = vypnuté) =====
  const NASTAVENIA = {
    skryPreskumat: false,       // true = zablokuje aj Preskúmať (Explore). Pozor: na mobile je tam aj vyhľadávanie ľudí
    skryReelsVoFeede: true,     // skryje reels, ktoré sa miešajú medzi príspevky vo feede
    povolPoslaneReels: true,    // reel, ktorý ti niekto pošle v správe, sa ešte otvorí
    ukazOznamenie: false,       // true = po načítaní na 2 s ukáže "IG bez Reels ✓"
    profilAkoVApke: true,       // čísla na profile (príspevky, sledovatelia...) ako v apke
  };
  const KAM_PRESMEROVAT = '/direct/inbox/';

  // ===== Presmerovanie zo zakázaných stránok =====
  function jeZakazana(cesta) {
    if (cesta === '/reels' || cesta.startsWith('/reels/')) return true;
    if (NASTAVENIA.skryPreskumat && cesta.startsWith('/explore')) return true;
    if (!NASTAVENIA.povolPoslaneReels && cesta.startsWith('/reel/')) return true;
    return false;
  }

  function skontrolujAdresu() {
    if (jeZakazana(location.pathname)) location.replace(KAM_PRESMEROVAT);
  }

  skontrolujAdresu();
  setInterval(skontrolujAdresu, 250);
  window.addEventListener('popstate', skontrolujAdresu);

  // banner "Otvoriť v aplikácii" – meta značku skúsime zmazať hneď, ako sa objaví
  new MutationObserver(() => odstranBanner()).observe(document.documentElement, { childList: true, subtree: true });

  // ===== Skrývanie ikoniek =====
  // Ikonky hľadáme viacerými spôsobmi: podľa odkazu aj podľa popisu ikonky,
  // lebo mobilná verzia Instagramu ich nie vždy robí ako bežné odkazy.
  const popisyReels = ['reels'];
  const popisyPreskumat = ['explore', 'preskúmať', 'preskumat'];

  function cestaOdkazu(el) {
    const href = el.getAttribute && el.getAttribute('href');
    if (!href) return '';
    try { return new URL(href, location.origin).pathname; } catch (e) { return ''; }
  }

  function jeZakazanyOdkaz(cesta) {
    if (cesta === '/reels' || cesta.startsWith('/reels/')) return true;
    if (NASTAVENIA.skryPreskumat && cesta.startsWith('/explore')) return true;
    return false;
  }

  function skry(el) {
    if (el && el.style.getPropertyValue('display') !== 'none') {
      el.style.setProperty('display', 'none', 'important');
    }
  }

  function prejdiStranku() {
    odstranBanner();
    upravProfil();
    // 1) odkazy na /reels/ a /explore/
    document.querySelectorAll('a[href]').forEach((a) => {
      if (jeZakazanyOdkaz(cestaOdkazu(a))) skry(a);
    });

    // 2) ikonky podľa popisu (aria-label / title) – napr. <svg aria-label="Reels">
    document.querySelectorAll('svg[aria-label], [aria-label] svg, svg title').forEach((uzol) => {
      const svg = uzol.tagName.toLowerCase() === 'title' ? uzol.closest('svg') : (uzol.closest('svg') || uzol);
      if (!svg) return;
      const titleEl = svg.querySelector('title');
      const popis = ((svg.getAttribute('aria-label') || '') + ' ' + (titleEl ? titleEl.textContent : '')).trim().toLowerCase();
      if (!popis) return;
      const reels = popisyReels.some((p) => popis === p || popis.startsWith(p));
      const preskumat = NASTAVENIA.skryPreskumat && popisyPreskumat.some((p) => popis === p || popis.startsWith(p));
      if (!reels && !preskumat) return;
      // skryjeme najbližšie klikateľné tlačidlo, nie celú lištu
      const tlacidlo = svg.closest('a, [role="link"], [role="button"], button');
      skry(tlacidlo || svg);
    });

    // 3) reels medzi príspevkami vo feede
    if (NASTAVENIA.skryReelsVoFeede) {
      document.querySelectorAll('article').forEach((clanok) => {
        const maReel = Array.from(clanok.querySelectorAll('a[href]')).some((a) => cestaOdkazu(a).startsWith('/reel/'));
        if (maReel) skry(clanok);
      });
    }
  }

  // ===== Profil: čísla ako v apke (číslo hore, popis pod ním, všetko v jednom riadku) =====
  const reStat = /(príspev|sledovatel|sledovan|posts?\b|followers|following)/i;

  function nastav(el, styly) {
    for (const [k, v] of Object.entries(styly)) {
      if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v, 'important');
    }
  }

  function spolocnyPredok(a, b) {
    const s = new Set();
    for (let p = a; p; p = p.parentElement) s.add(p);
    for (let p = b; p; p = p.parentElement) if (s.has(p)) return p;
    return null;
  }

  function upravProfil() {
    if (!NASTAVENIA.profilAkoVApke) return;
    const statistiky = Array.from(document.querySelectorAll('header span')).filter((s) =>
      reStat.test(s.textContent) && /\d/.test(s.textContent) && s.textContent.length < 40 &&
      !Array.from(s.children).some((c) => reStat.test(c.textContent)));
    if (statistiky.length < 2) return;

    statistiky.forEach((s) => {
      nastav(s, { display: 'flex', 'flex-direction': 'column', 'align-items': 'center',
        'text-align': 'center', 'font-size': '13px', 'line-height': '16px', 'white-space': 'nowrap' });
      Array.from(s.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const t = n.nodeValue.replace(':', '').trim();
          if (n.nodeValue !== t) n.nodeValue = t;
        } else if (/\d/.test(n.textContent)) {
          nastav(n, { order: '-1', 'font-weight': '600', 'font-size': '16px', 'line-height': '20px' });
        }
      });
    });

    let kontajner = statistiky[0];
    statistiky.forEach((s) => { kontajner = spolocnyPredok(kontajner, s); });
    if (!kontajner) return;
    nastav(kontajner, { display: 'flex', 'flex-direction': 'row', 'flex-wrap': 'nowrap',
      'justify-content': 'space-around', 'align-items': 'flex-start', width: '100%' });

    const polozky = new Set();
    statistiky.forEach((s) => {
      let p = s;
      while (p.parentElement && p.parentElement !== kontajner) p = p.parentElement;
      polozky.add(p);
      nastav(p, { flex: '1 1 0', 'min-width': '0', display: 'flex', 'justify-content': 'center', margin: '0' });
    });
    // oddeľovače (bodky) medzi číslami skryjeme
    Array.from(kontajner.children).forEach((ch) => { if (!polozky.has(ch)) nastav(ch, { display: 'none' }); });

    // rodičia s pevnou výškou by spodný riadok (popisy) orezali
    for (let p = kontajner; p && p.tagName !== 'HEADER'; p = p.parentElement) {
      if (getComputedStyle(p).overflow !== 'visible') nastav(p, { height: 'auto' });
      nastav(p, { overflow: 'visible', 'max-height': 'none' });
    }
    for (let p = statistiky[0]; p && p !== kontajner; p = p.parentElement) nastav(p, { height: 'auto' });
  }

  // ===== Pruh "Otvoriť v aplikácii Instagram" (pokus – Safari ho nemusí poslúchnuť) =====
  function odstranBanner() {
    document.querySelectorAll('meta[name="apple-itunes-app"]').forEach((m) => m.remove());
  }

  let naplanovane = false;
  function naplanuj() {
    if (naplanovane) return;
    naplanovane = true;
    requestAnimationFrame(() => { naplanovane = false; prejdiStranku(); });
  }

  function start() {
    prejdiStranku();
    new MutationObserver(naplanuj).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'aria-label'] });
    setInterval(prejdiStranku, 1000);

    if (NASTAVENIA.ukazOznamenie && document.body) {
      const o = document.createElement('div');
      o.textContent = 'IG bez Reels ✓';
      o.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#2e7d32;color:#fff;font:600 13px -apple-system,sans-serif;padding:6px 12px;border-radius:14px;pointer-events:none';
      document.body.appendChild(o);
      setTimeout(() => o.remove(), 2000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
