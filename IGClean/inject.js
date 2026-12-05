// ==UserScript==
// @name         IG bez Reels
// @description  Hides Instagram Reels
// @version      1.7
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
    skryPostyVoVyhladavani: true, // vo vyhľadávaní ostane len vyhľadávacie pole, bez mriežky príspevkov
  };

  // Denný limit: apka IGClean nastaví window.__igcleanLimit = true, keď je 40 minút minutých.
  // Potom zmizne feed na domovskej stránke (príspevky). Stories, správy, vyhľadávanie a profil ostanú.
  function limitVycerpany() { return window.__igcleanLimit === true; }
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

  // ===== Čierne pozadie hneď od začiatku (aby pri prechode medzi stránkami nebliklo bielou) =====
  const zakladneCss = `
    html, body { background-color: #000 !important; }
    html.igclean-limit main article { display: none !important; }
    a:focus, button:focus, [role="button"]:focus, [role="link"]:focus { outline: none !important; box-shadow: none !important; }

    /* ===== Apple štýl (zapína sa v nastaveniach apky) ===== */
    html.igclean-apple body, html.igclean-apple input, html.igclean-apple textarea, html.igclean-apple button {
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif !important;
      -webkit-font-smoothing: antialiased;
    }
    /* príspevky ako zaoblené karty */
    html.igclean-apple main article {
      width: auto !important; max-width: calc(100% - 24px) !important;
      margin: 12px auto !important; background: #1c1c1e !important;
      border-radius: 22px !important; overflow: hidden !important; border: 0 !important;
    }
    /* vyhľadávacie a textové polia */
    html.igclean-apple input[type="text"], html.igclean-apple input[type="search"], html.igclean-apple input:not([type]) {
      border-radius: 12px !important; background-color: #1c1c1e !important; border: 0 !important;
    }
    /* mriežka príspevkov na profile so zaoblenými rohmi */
    html.igclean-apple.igclean-profile main a[href*="/p/"], html.igclean-apple.igclean-profile main a[href*="/reel/"] {
      border-radius: 10px !important; overflow: hidden !important;
    }
    /* čísla na profile v karte */
    html.igclean-apple .igclean-stats {
      background: #1c1c1e !important; border-radius: 16px !important;
    }
  `;
  function vlozZakladneCss() {
    if (document.getElementById('igclean-zaklad')) return;
    const koren = document.head || document.documentElement;
    if (!koren) return;
    const st = document.createElement('style');
    st.id = 'igclean-zaklad';
    st.textContent = zakladneCss;
    koren.appendChild(st);
  }
  vlozZakladneCss();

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

  // ===== Téma a typ stránky =====
  // V Apple štýle majú niektoré časti príspevku (lajky, komentáre, popis) vlastné čierne pozadie,
  // ktoré v karte vyzerá ako rámček. Také pozadia spriehľadníme, aby karta bola jeden celok.
  const spriehladnene = new Set();
  let skontrolovane = new WeakSet();

  function jeTmavePozadie(farba) {
    const m = farba && farba.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
    return !!m && +m[1] < 40 && +m[2] < 40 && +m[3] < 40;
  }

  function zjednotKarty() {
    document.querySelectorAll('main article').forEach((clanok) => {
      clanok.querySelectorAll('div, section, footer, header, ul, li, span').forEach((el) => {
        if (skontrolovane.has(el)) return;
        skontrolovane.add(el);
        if (jeTmavePozadie(getComputedStyle(el).backgroundColor)) {
          el.style.setProperty('background-color', 'transparent', 'important');
          spriehladnene.add(el);
        }
      });
    });
  }

  function zrusZjednotenie() {
    spriehladnene.forEach((el) => el.style.removeProperty('background-color'));
    spriehladnene.clear();
    skontrolovane = new WeakSet();
  }

  function uplatniTemu() {
    const html = document.documentElement;
    const apple = window.__igcleanApple === true;
    const bolo = html.classList.contains('igclean-apple');
    html.classList.toggle('igclean-apple', apple);
    html.classList.toggle('igclean-profile', jeProfil());
    if (apple) zjednotKarty();
    else if (bolo) zrusZjednotenie();
  }
  window.addEventListener('igclean-theme', () => uplatniTemu());

  // ===== Limit: feed preč, ostane oznam =====
  function uplatniLimit() {
    const zapnuty = limitVycerpany();
    document.documentElement.classList.toggle('igclean-limit', zapnuty);
    const naDomove = location.pathname === '/';
    let oznam = document.getElementById('igclean-oznam');
    if (zapnuty && naDomove) {
      const main = document.querySelector('main');
      if (main && !oznam) {
        oznam = document.createElement('div');
        oznam.id = 'igclean-oznam';
        oznam.style.cssText = 'margin:24px 16px;padding:16px;border-radius:14px;background:#1c1c1e;color:#f5f5f5;font:15px/1.4 -apple-system,sans-serif;text-align:center';
        oznam.innerHTML = '<div style="font-weight:600;font-size:17px;margin-bottom:6px">Dnešný limit je minutý</div>Feed je vypnutý do polnoci. Stories, správy, vyhľadávanie a profil fungujú ďalej. Minúty navyše si pridáš cez časovač hore.';
        main.appendChild(oznam);
      }
    } else if (oznam) {
      oznam.remove();
    }
  }
  window.addEventListener('igclean-limit', () => uplatniLimit());

  // ===== Vyhľadávanie bez mriežky príspevkov =====
  function jePrispevok(cesta) { return cesta.startsWith('/p/') || cesta.startsWith('/reel/') || cesta.startsWith('/tv/'); }

  function skryMriezku() {
    if (!NASTAVENIA.skryPostyVoVyhladavani || !location.pathname.startsWith('/explore')) return;
    const main = document.querySelector('main');
    if (!main) return;
    main.querySelectorAll('a[href]').forEach((a) => {
      if (!jePrispevok(cestaOdkazu(a))) return;
      // vystúpime k najväčšiemu bloku, v ktorom sú už len príspevky (nie vyhľadávacie pole ani ľudia)
      let el = a;
      while (el.parentElement && el.parentElement !== main) {
        const p = el.parentElement;
        if (p.querySelector('input, textarea, [role="search"]')) break;
        const vsetkoPrispevky = Array.from(p.querySelectorAll('a[href]')).every((x) => jePrispevok(cestaOdkazu(x)));
        if (!vsetkoPrispevky) break;
        el = p;
      }
      skry(el);
    });
  }

  // ===== Spodná lišta Instagramu: apka má vlastnú, tak túto skryjeme =====
  function igSpodnaLista() {
    const kandidati = document.querySelectorAll('a[href="/direct/inbox/"], a[href="/explore/"]');
    for (const a of kandidati) {
      let el = a;
      for (let i = 0; i < 10 && el && el !== document.body; i++, el = el.parentElement) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed' || cs.position === 'sticky') {
          const r = el.getBoundingClientRect();
          if (r.height > 0 && r.top > innerHeight * 0.6 && r.height < 140) return el;
          break;
        }
      }
    }
    return null;
  }

  // cesta k vlastnému profilu (posledný odkaz v spodnej lište Instagramu), uložíme si ju
  function profilCesta() {
    try { return localStorage.getItem('igclean-profil'); } catch (e) { return null; }
  }

  function spracujSpodnuListu() {
    const lista = igSpodnaLista();
    if (!lista) return;
    const odkazy = Array.from(lista.querySelectorAll('a[href]')).map(cestaOdkazu)
      .filter((c) => { const k = c.split('/').filter(Boolean); return k.length === 1 && !neprofilove.includes(k[0]); });
    const profil = odkazy[odkazy.length - 1];
    if (profil && profil !== profilCesta()) {
      try { localStorage.setItem('igclean-profil', profil); } catch (e) {}
      try { window.webkit.messageHandlers.igclean.postMessage({ profil: profil }); } catch (e) {}
    }
    skry(lista);
  }

  // apka volá pri ťuknutí na svoju lištu: prejde na stránku bez nového načítania
  window.__igcleanGo = function (kam) {
    const prof = profilCesta();
    const ciele = { home: '/', search: '/explore/', messages: '/direct/inbox/', profile: prof, saved: prof ? prof + 'saved/' : null };
    const ciel = ciele[kam];
    if (!ciel) return false;
    if (location.pathname === ciel) { window.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
    const a = Array.from(document.querySelectorAll('a[href]')).find((x) => cestaOdkazu(x) === ciel);
    if (a) { a.click(); return true; }
    location.assign(ciel);
    return true;
  };

  function prejdiStranku() {
    vlozZakladneCss();
    spracujSpodnuListu();
    uplatniTemu();
    odstranBanner();
    uplatniLimit();
    skryMriezku();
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

  const neprofilove = ['direct', 'explore', 'accounts', 'reels', 'reel', 'p', 'stories', 'tv', 'about', 'legal'];
  function jeProfil() {
    const casti = location.pathname.split('/').filter(Boolean);
    return casti.length === 1 && !neprofilove.includes(casti[0]);
  }

  function upravProfil() {
    if (!NASTAVENIA.profilAkoVApke || !jeProfil()) return;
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
    kontajner.classList.add('igclean-stats');
    const apple = window.__igcleanApple === true;
    nastav(kontajner, { display: 'flex', 'flex-direction': 'row', 'flex-wrap': 'nowrap',
      'justify-content': 'space-between', 'align-items': 'flex-start',
      width: apple ? 'calc(100% - 16px)' : '100%',
      'max-width': '100%', 'box-sizing': 'border-box',
      padding: apple ? '10px 4px' : '0 16px 0 0', margin: '0' });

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
      nastav(p, { overflow: 'visible', 'max-height': 'none', 'min-width': '0', 'max-width': '100%', 'box-sizing': 'border-box' });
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
