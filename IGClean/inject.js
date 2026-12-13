// ==UserScript==
// @name         IG bez Reels
// @description  Hides Instagram Reels
// @version      3.0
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
    /* ===== Apple chat (sklo) – zapína sa v nastaveniach apky ===== */
    html.igclean-applechat.igclean-direct { background-color: #07070a !important; }
    html.igclean-applechat.igclean-direct body { background-color: transparent !important; }
    #igclean-tapeta {
      position: fixed; inset: 0; z-index: -1; pointer-events: none; display: none;
      background:
        radial-gradient(340px 340px at -5% 28%, rgba(59,42,110,0.75), transparent 70%),
        radial-gradient(320px 320px at 105% 62%, rgba(18,63,107,0.8), transparent 70%),
        radial-gradient(280px 280px at 35% 108%, rgba(90,35,64,0.6), transparent 70%);
    }
    html.igclean-applechat.igclean-direct #igclean-tapeta { display: block; }
    html.igclean-applechat .igclean-sklo {
      background-color: rgba(255,255,255,0.07) !important;
      -webkit-backdrop-filter: blur(22px) saturate(160%) !important; backdrop-filter: blur(22px) saturate(160%) !important;
      border: 1px solid rgba(255,255,255,0.10) !important;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.10) !important;
    }
    html.igclean-applechat .igclean-chatrow {
      margin: 4px 12px !important; width: auto !important; max-width: calc(100% - 24px) !important;
      box-sizing: border-box !important; border-radius: 22px !important; overflow: hidden !important;
    }
    html.igclean-applechat .igclean-hlavicka {
      background-color: rgba(18,18,20,0.55) !important;
      -webkit-backdrop-filter: blur(24px) saturate(180%) !important; backdrop-filter: blur(24px) saturate(180%) !important;
      border-bottom: 1px solid rgba(255,255,255,0.08) !important;
    }
    html.igclean-applechat .igclean-pole { border-radius: 22px !important; }

    /* vlastné tlačidlo zvuku na videách */
    .igclean-zvuk {
      position: absolute; right: 10px; bottom: 10px; z-index: 5;
      width: 32px; height: 32px; border-radius: 50%; border: 0; padding: 0;
      display: flex; align-items: center; justify-content: center;
      background: rgba(30,30,32,0.55); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      color: #fff; cursor: pointer; transition: transform 120ms ease-out;
    }
    .igclean-zvuk:active { transform: scale(0.9); }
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

  // Mriežka na profile: zaoblené rohy, malé medzery medzi príspevkami aj od okraja
  const upraveneMriezky = new Set();
  function upravMriezku() {
    if (!jeProfil()) return;
    const main = document.querySelector('main');
    if (!main) return;
    main.querySelectorAll('a[href]').forEach((a) => {
      const c = cestaOdkazu(a);
      if (!/\/(p|reel)\//.test(c)) return;
      // odkaz býva "inline", preto upravíme blok, ktorý ho obaľuje
      const dlazdica = getComputedStyle(a).display === 'inline' ? a.parentElement : a;
      const riadok = dlazdica && dlazdica.parentElement;
      if (!dlazdica || !riadok) return;
      nastav(dlazdica, { 'clip-path': 'inset(1.5px round 10px)', '-webkit-clip-path': 'inset(1.5px round 10px)',
        'flex-shrink': '1', 'min-width': '0' });
      nastav(riadok, { 'padding-left': '6px', 'padding-right': '6px', 'box-sizing': 'border-box' });
      upraveneMriezky.add(dlazdica);
      upraveneMriezky.add(riadok);
    });
  }
  function zrusMriezku() {
    upraveneMriezky.forEach((el) => {
      ['clip-path', '-webkit-clip-path', 'flex-shrink', 'min-width', 'padding-left', 'padding-right', 'box-sizing']
        .forEach((k) => el.style.removeProperty(k));
    });
    upraveneMriezky.clear();
  }

  function zrusZjednotenie() {
    spriehladnene.forEach((el) => el.style.removeProperty('background-color'));
    spriehladnene.clear();
    skontrolovane = new WeakSet();
  }

  // ===== Apple chat (sklo) =====
  const chatOznacene = new Set();
  let chatSkontrolovane = new WeakSet();   // každý prvok posúdime len raz (šetrí batériu)
  function oznac(el, trieda) {
    if (el && !el.classList.contains(trieda)) { el.classList.add(trieda); chatOznacene.add(el); }
  }

  function uplatniChat() {
    const html = document.documentElement;
    const zapnuty = window.__igcleanChat === 'glass';
    const vChate = location.pathname.startsWith('/direct/');
    html.classList.toggle('igclean-applechat', zapnuty);
    html.classList.toggle('igclean-direct', vChate);
    if (!zapnuty || !vChate) return;

    if (!document.getElementById('igclean-tapeta') && document.body) {
      const tapeta = document.createElement('div');
      tapeta.id = 'igclean-tapeta';
      document.body.prepend(tapeta);
    }
    // tmavé plné pozadia Instagramu spriehľadníme, aby bolo vidno tapetu za sklom
    document.querySelectorAll('body div, body section, body main, body nav, body header').forEach((el) => {
      if (skontrolovane.has(el)) return;
      skontrolovane.add(el);
      if (jeTmavePozadie(getComputedStyle(el).backgroundColor)) {
        el.style.setProperty('background-color', 'transparent', 'important');
        spriehladnene.add(el);
      }
    });
    const sirka = innerWidth;

    if (location.pathname.startsWith('/direct/inbox')) {
      // riadky so zoznamom chatov → sklenené karty
      document.querySelectorAll('a[href^="/direct/t/"], [role="listitem"], div[role="button"]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height >= 50 && r.height <= 110 && r.width > sirka * 0.7 && el.querySelector('img')) {
          oznac(el, 'igclean-sklo');
          oznac(el, 'igclean-chatrow');
        }
      });
    }

    if (location.pathname.startsWith('/direct/t/')) {
      // sivé bubliny od kamaráta → sklo
      document.querySelectorAll('div').forEach((el) => {
        if (chatSkontrolovane.has(el)) return;
        const rect0 = el.getBoundingClientRect();
        if (rect0.width === 0) return;               // ešte nevykreslené – skúsime nabudúce
        chatSkontrolovane.add(el);
        const m = getComputedStyle(el).backgroundColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
        if (!m) return;
        const [r, g, b] = [+m[1], +m[2], +m[3]];
        const siva = Math.abs(r - g) < 8 && Math.abs(g - b) < 8 && r >= 30 && r <= 80;
        if (!siva) return;
        const rect = el.getBoundingClientRect();
        const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        if (rad >= 10 && rect.width < sirka * 0.85 && rect.height < 600) oznac(el, 'igclean-sklo');
      });
      // pole na písanie
      document.querySelectorAll('[contenteditable="true"], textarea').forEach((pole) => {
        let el = pole;
        for (let i = 0; i < 5 && el; i++, el = el.parentElement) {
          if ((parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) >= 10) {
            oznac(el, 'igclean-sklo');
            oznac(el, 'igclean-pole');
            break;
          }
        }
      });
    }

    // horná lišta chatu (prilepená hore) → priesvitná
    document.querySelectorAll('body > div div, body header').forEach((el) => {
      if (el.classList.contains('igclean-hlavicka')) return;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return;
      const r = el.getBoundingClientRect();
      if (r.top <= 5 && r.height > 30 && r.height < 130 && r.width > sirka * 0.9) oznac(el, 'igclean-hlavicka');
    });
  }

  function zrusChat() {
    chatOznacene.forEach((el) => el.classList.remove('igclean-sklo', 'igclean-chatrow', 'igclean-hlavicka', 'igclean-pole'));
    chatOznacene.clear();
    chatSkontrolovane = new WeakSet();
  }

  function uplatniTemu() {
    const html = document.documentElement;
    const chatBol = html.classList.contains('igclean-applechat');
    uplatniChat();
    if (chatBol && window.__igcleanChat !== 'glass') { zrusChat(); if (window.__igcleanApple !== true) zrusZjednotenie(); }
    const apple = window.__igcleanApple === true;
    const bolo = html.classList.contains('igclean-apple');
    html.classList.toggle('igclean-apple', apple);
    html.classList.toggle('igclean-profile', jeProfil());
    if (apple) { zjednotKarty(); upravMriezku(); }
    else if (bolo) { zrusZjednotenie(); zrusMriezku(); }
  }
  window.addEventListener('igclean-theme', () => { uplatniTemu(); uplatniSexo(); });

  // ===== Zvuk na videách: vlastné tlačidlo, keď ho Instagram neukáže =====
  let zvukZapnuty = false;
  const IKONA_ZAP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  const IKONA_VYP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';

  function obnovTlacidlaZvuku() {
    document.querySelectorAll('.igclean-zvuk').forEach((b) => {
      b.innerHTML = zvukZapnuty ? IKONA_ZAP : IKONA_VYP;
      b.setAttribute('aria-label', zvukZapnuty ? 'Vypnúť zvuk' : 'Zapnúť zvuk');
    });
  }

  // Fotky s hudbou: Instagram na webe k nim prehráva zvuk cez skrytý prvok, ale tlačidlo neukáže.
  // Pridáme vlastné na fotku. Na videá nesiahame, tam má Instagram svoje.
  function zvukovePrvky(clanok) {
    return Array.from(clanok.querySelectorAll('audio, video')).filter((m) => {
      if (m.tagName === 'AUDIO') return true;
      const r = m.getBoundingClientRect();
      return r.width < 20 || r.height < 20;          // skryté video slúžiace len na hudbu
    });
  }

  function najvacsiaFotka(clanok) {
    let naj = null, plocha = 0;
    clanok.querySelectorAll('img').forEach((img) => {
      const r = img.getBoundingClientRect();
      if (r.width * r.height > plocha) { plocha = r.width * r.height; naj = img; }
    });
    return plocha > 20000 ? naj : null;
  }

  // má Instagram v príspevku vlastné tlačidlo zvuku?
  function maVlastneTlacidlo(clanok) {
    return Array.from(clanok.querySelectorAll('button, [role="button"]')).some((b) => {
      if (b.classList.contains('igclean-zvuk')) return false;
      const t = ((b.getAttribute('aria-label') || '') + ' ' +
        Array.from(b.querySelectorAll('svg[aria-label], title')).map((x) => x.getAttribute('aria-label') || x.textContent).join(' ')).toLowerCase();
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && /zvuk|audio|sound|mute|stlm|ztlum/.test(t);
    });
  }

  function viditelneVideo(clanok) {
    return Array.from(clanok.querySelectorAll('video')).find((v) => {
      const r = v.getBoundingClientRect();
      return r.width >= 20 && r.height >= 20;
    }) || null;
  }

  function pridajZvuk() {
    if (location.pathname.startsWith('/stories/')) return;
    document.querySelectorAll('main article').forEach((clanok) => {
      if (clanok.dataset.igcleanZvuk) return;
      const video = viditelneVideo(clanok);
      let prvky, obal;
      if (video) {
        // video: len ak Instagram neukazuje vlastné tlačidlo
        if (maVlastneTlacidlo(clanok)) return;
        prvky = [video];
        obal = video.parentElement;
      } else {
        // fotka s hudbou
        prvky = zvukovePrvky(clanok);
        if (!prvky.length) return;
        const fotka = najvacsiaFotka(clanok);
        obal = fotka && fotka.parentElement;
      }
      if (!obal) return;
      clanok.dataset.igcleanZvuk = '1';
      if (getComputedStyle(obal).position === 'static') obal.style.position = 'relative';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'igclean-zvuk';
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        zvukZapnuty = !zvukZapnuty;
        document.querySelectorAll('main article audio, main article video').forEach((m) => {
          if (!m.closest('article').dataset.igcleanZvuk) return;
          m.muted = !zvukZapnuty;
        });
        prvky.forEach((m) => {
          m.muted = !zvukZapnuty;
          if (zvukZapnuty && m.paused) m.play().catch(() => {});
        });
        obnovTlacidlaZvuku();
      }, true);
      b.addEventListener('touchend', (e) => e.stopPropagation(), true);
      obal.appendChild(b);
    });
    obnovTlacidlaZvuku();
  }

  // =====================================================================
  // ===== Chat štýl „Sexo“: chaty ako stĺpec veľkých profiloviek =========
  // Vlastná obrazovka nad zoznamom správ Instagramu. Údaje (mená, správy,
  // fotky, poznámky) čítame zo skrytého pôvodného zoznamu a ťuknutie
  // klikne na pôvodný riadok, takže chat sa otvorí normálne.
  // =====================================================================
  const SEXO_CSS = `
    #igclean-sexo { position: fixed; inset: 0; z-index: 2147483000; display: none;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
      background: #f3f1ee; color: #111; transition: background 300ms ease, color 300ms ease;
      -webkit-user-select: none; user-select: none; }
    #igclean-sexo.tmave { background: radial-gradient(120% 80% at 50% 40%, #232327 0%, #101012 55%, #040405 100%) #040405; color: #f5f5f5; }
    html.igclean-sexo-inbox:not(.igclean-sexo-skryte) #igclean-sexo { display: block; }
    #igclean-sexo * { box-sizing: border-box; }
    #igclean-sexo .s-mono { font-family: "Space Mono", ui-monospace, monospace; }
    #igclean-sexo .s-scroll { position: absolute; inset: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
    #igclean-sexo .s-scroll::-webkit-scrollbar { display: none; }
    #igclean-sexo .s-row { display: flex; align-items: center; gap: 4px; height: 158px; padding-right: 18px; }
    #igclean-sexo .s-ava { flex: none; width: 144px; height: 144px; border-radius: 50%; overflow: hidden; background: #8e8e93;
      box-shadow: 0 6px 16px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.06); will-change: transform; transform: scale(0.79);
      transform-origin: center; }
    #igclean-sexo.tmave .s-ava { box-shadow: 0 8px 22px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.12); }
    #igclean-sexo .s-ava img { width: 100%; height: 100%; object-fit: cover; display: block; }
    #igclean-sexo .s-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; font-size: 9.5px; line-height: 1.35;
      letter-spacing: 0.02em; overflow: hidden; }
    #igclean-sexo .s-txt b { font-weight: 700; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #igclean-sexo .s-txt span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    #igclean-sexo .s-txt i { font-style: normal; font-weight: 700; opacity: 0.55; }
    #igclean-sexo .s-txt i.nove { color: #0a84ff; opacity: 1; }
    #igclean-sexo .s-row.nove .s-ava { box-shadow: 0 0 0 4px #0a84ff, 0 0 0 7px rgba(10,132,255,0.25), 0 8px 22px rgba(0,0,0,0.35); }
    #igclean-sexo .s-row.nove .s-txt b { color: #0a84ff; }
    #igclean-sexo .s-row.nove .s-txt b::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 5px;
      border-radius: 50%; background: #0a84ff; vertical-align: 1px; }
    #igclean-sexo .s-row.nove .s-txt span { font-weight: 700; opacity: 1; }
    #igclean-sexo .s-row { transition: transform 420ms cubic-bezier(.2,.9,.3,1); }
    @media (prefers-reduced-motion: reduce) { #igclean-sexo .s-row { transition: none; } }
    #igclean-sexo .s-meniny { margin-top: 6px; max-width: 46vw; font-weight: 400; letter-spacing: 0.02em; opacity: 0.6; text-transform: none; }
    #igclean-sexo .s-meniny:empty { display: none; }
    #igclean-sexo .s-jelly { position: absolute; left: 0; right: 0; top: 0; height: 46%; pointer-events: none; will-change: opacity; }
    #igclean-sexo .s-jelly canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    #igclean-sexo .s-date { position: absolute; top: 18px; left: 26px; display: flex; flex-direction: column; gap: 2px; font-size: 11px;
      font-weight: 700; line-height: 1.35; letter-spacing: 0.04em; pointer-events: none; }
    #igclean-sexo .s-focus { position: absolute; left: 18px; top: 46%; display: flex; flex-direction: column; gap: 4px; pointer-events: none; }
    #igclean-sexo .s-focus .t { font-family: Silkscreen, "Space Mono", monospace; font-size: 17px; }
    #igclean-sexo .s-focus .n { font-size: 10px; font-weight: 700; letter-spacing: 0.1em; color: #0a84ff; }
    #igclean-sexo .s-pill { position: absolute; top: 10px; right: 18px; width: 70px; padding: 9px 0; border-radius: 36px; background: #0e0e0f;
      color: #fff; display: flex; flex-direction: column; align-items: center; gap: 7px; box-shadow: 0 10px 26px rgba(0,0,0,0.3); }
    #igclean-sexo.tmave .s-pill { background: #fff; color: #000; }
    #igclean-sexo .s-me { width: 52px; height: 52px; border-radius: 50%; overflow: hidden; background: #8a6f5a; }
    #igclean-sexo .s-me img { width: 100%; height: 100%; object-fit: cover; }
    #igclean-sexo .s-me { position: relative; cursor: pointer; transition: transform 120ms ease-out; }
    #igclean-sexo .s-me:active { transform: scale(0.92); }
    #igclean-sexo .s-me::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 2.5px solid transparent; }
    #igclean-sexo .s-me.obnovuje::after { border-color: rgba(255,255,255,0.95) transparent transparent transparent; animation: igc-spin 700ms linear infinite; }
    #igclean-sexo .s-me.obnovuje img { opacity: 0.55; transition: opacity 200ms; }
    @keyframes igc-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { #igclean-sexo .s-me.obnovuje::after { animation: none; border-color: rgba(255,255,255,0.95); } }
    #igclean-sexo .s-pill small { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; }
    #igclean-sexo button { font: inherit; color: inherit; border: 0; background: none; padding: 0; cursor: pointer; }
    #igclean-sexo .s-menubtn { width: 52px; height: 52px; border-radius: 50%; background: #fff; color: #000; display: flex; align-items: center; justify-content: center; }
    #igclean-sexo.tmave .s-menubtn { background: #000; color: #fff; }
    #igclean-sexo .tap { transition: transform 120ms ease-out; }
    #igclean-sexo .tap:active { transform: scale(0.94); }
    #igclean-sexo .s-scrim { position: absolute; inset: 0; background: rgba(0,0,0,0.18); display: none; }
    #igclean-sexo .s-menu { position: absolute; top: 10px; right: 96px; width: 232px; padding: 6px; border-radius: 22px; display: none; flex-direction: column;
      background: rgba(255,255,255,0.78); -webkit-backdrop-filter: blur(26px) saturate(180%); backdrop-filter: blur(26px) saturate(180%);
      border: 1px solid rgba(0,0,0,0.08); box-shadow: 0 18px 40px rgba(0,0,0,0.28); transform-origin: top right; animation: s-pop 260ms cubic-bezier(.2,.9,.3,1); }
    #igclean-sexo.tmave .s-menu { background: rgba(40,40,44,0.78); border-color: rgba(255,255,255,0.12); }
    #igclean-sexo.menu-otvorene .s-menu { display: flex; }
    #igclean-sexo.menu-otvorene .s-scrim { display: block; }
    #igclean-sexo .s-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px; border-radius: 14px; font-size: 15px; font-weight: 500; text-align: left; }
    #igclean-sexo .s-item:active { background: rgba(127,127,127,0.15); }
    #igclean-sexo .s-div { height: 1px; margin: 4px 10px; background: rgba(127,127,127,0.25); }
    #igclean-sexo .s-switch { flex: none; position: relative; width: 44px; height: 26px; border-radius: 13px; background: rgba(120,120,128,0.32); transition: background 200ms ease; }
    #igclean-sexo .s-switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 22px; height: 22px; border-radius: 50%; background: #fff;
      box-shadow: 0 2px 4px rgba(0,0,0,0.25); transition: left 220ms cubic-bezier(.2,.9,.3,1); }
    #igclean-sexo.tmave .s-switch { background: #30d158; }
    #igclean-sexo.tmave .s-switch::after { left: 20px; }
    #igclean-sexo .s-notes { position: absolute; inset: 0; overflow-y: auto; padding: 18px 0 140px; display: none; background: inherit;
      animation: s-slide 340ms cubic-bezier(.2,.9,.3,1); }
    #igclean-sexo.poznamky .s-notes { display: block; }
    #igclean-sexo .s-notes h1 { margin: 0; padding: 14px 20px 18px; font-size: 32px; line-height: 1.05; font-weight: 700; letter-spacing: -0.02em; }
    #igclean-sexo .s-back { width: 40px; height: 40px; border-radius: 50%; background: #0e0e0f; color: #fff; display: flex; align-items: center; justify-content: center; }
    #igclean-sexo.tmave .s-back { background: #fff; color: #000; }
    #igclean-sexo .s-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 0 16px; }
    #igclean-sexo .s-card { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 10px; border-radius: 24px; background: #fff;
      box-shadow: 0 6px 18px rgba(0,0,0,0.06); min-width: 0; }
    #igclean-sexo.tmave .s-card { background: #161618; box-shadow: 0 6px 18px rgba(0,0,0,0.35); }
    #igclean-sexo .s-card .bub { max-width: 100%; padding: 7px 11px; border-radius: 16px; font-size: 12px; line-height: 1.3; text-align: center;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: #f1efec; }
    #igclean-sexo.tmave .s-card .bub { background: #2c2c2e; }
    #igclean-sexo .s-card .bub.hudba { color: #0a84ff; }
    #igclean-sexo .s-card .ava { width: 64px; height: 64px; border-radius: 50%; overflow: hidden; background: #8e8e93; }
    #igclean-sexo .s-card .ava img { width: 100%; height: 100%; object-fit: cover; }
    #igclean-sexo .s-card .meno { font-size: 10px; font-weight: 700; letter-spacing: 0.04em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #igclean-sexo .s-prazdne { padding: 40px 24px; text-align: center; font-size: 14px; opacity: 0.6; }
    @keyframes s-pop { from { opacity: 0; transform: scale(.85); } to { opacity: 1; transform: scale(1); } }
    @keyframes s-slide { from { transform: translateX(100%); } to { transform: translateX(0); } }
    @media (prefers-reduced-motion: reduce) { #igclean-sexo .s-menu, #igclean-sexo .s-notes { animation: none; } }
    /* svetlý režim v otvorenom chate: Instagram prefarbíme na svetlo, fotky ostanú normálne */
    html.igclean-sexo-svetle.igclean-thread { filter: invert(1) hue-rotate(180deg); }
    html.igclean-sexo-svetle.igclean-thread img, html.igclean-sexo-svetle.igclean-thread video,
    html.igclean-sexo-svetle.igclean-thread [style*="background-image"] { filter: invert(1) hue-rotate(180deg); }
  `;

  const IKONY = {
    menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
    hudba: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    hladat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    nova: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    skupina: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 11-3.5 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c3 0 5 1.5 5.5 4"/></svg>',
    ziadosti: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg>',
    mesiac: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    spat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>'
  };

  // slovenský menný kalendár (dáta: jozefgrencik/slovak-name-days, MIT)
  const MENINY = {"1-2":"Alexandra, Sandra, Karina","1-3":"Daniela","1-4":"Drahoslav","1-5":"Andrea, Artur","1-6":"Antónia","1-7":"Bohuslava, Atila","1-8":"Severín","1-9":"Alexej, Alex, Alexia","1-10":"Daša","1-11":"Malvína","1-12":"Ernest, Ernestína","1-13":"Rastislav","1-14":"Radovan, Radovana","1-15":"Dobroslav, Dobroslava","1-16":"Kristína","1-17":"Nataša","1-18":"Bohdana","1-19":"Mário, Sára, Zara","1-20":"Dalibor, Sebastián, Fabián","1-21":"Vincent","1-22":"Zora, Zoran, Auróra","1-23":"Miloš","1-24":"Timotej, Timon, Tímea","1-25":"Gejza","1-26":"Tamara","1-27":"Bohuš","1-28":"Alfonz","1-29":"Gašpar","1-30":"Ema","1-31":"Emil","2-1":"Tatiana, Táňa","2-2":"Erich, Erik, Erika","2-3":"Blažej","2-4":"Veronika","2-5":"Agáta","2-6":"Dorota","2-7":"Vanda","2-8":"Zoja","2-9":"Zdeno, Zdenko, Ronald","2-10":"Gabriela","2-11":"Dezider","2-12":"Perla","2-13":"Arpád","2-14":"Valentín","2-15":"Pravoslav","2-16":"Ida, Liana","2-17":"Miloslava","2-18":"Jaromír, Jaromíra","2-19":"Vlasta","2-20":"Lívia, Aladár","2-21":"Eleonóra","2-22":"Etela","2-23":"Roman, Romana","2-24":"Matej, Matiáš, Matias","2-25":"Frederik, Frederika","2-26":"Viktor","2-27":"Alexander","2-28":"Zlatica","2-29":"Radomír","3-1":"Albín","3-2":"Anežka","3-3":"Bohumil, Bohumila","3-4":"Kazimír","3-5":"Fridrich","3-6":"Radoslav, Radoslava","3-7":"Tomáš","3-8":"Alan, Alana","3-9":"Františka","3-10":"Branislav, Bronislav, Bruno","3-11":"Angela, Angelika","3-12":"Gregor","3-13":"Vlastimil, Letícia","3-14":"Matilda","3-15":"Svetlana","3-16":"Boleslav","3-17":"Ľubica","3-18":"Eduard","3-19":"Jozef","3-20":"Víťazoslav","3-21":"Blahoslav","3-22":"Beňadik, Benedikt","3-23":"Adrián","3-24":"Gabriel","3-25":"Marián","3-26":"Emanuel","3-27":"Alena","3-28":"Soňa","3-29":"Miroslav","3-30":"Vieroslava","3-31":"Benjamín","4-1":"Hugo","4-2":"Zita","4-3":"Richard","4-4":"Izidor","4-5":"Miroslava","4-6":"Irena","4-7":"Zoltán","4-8":"Albert","4-9":"Milena","4-10":"Igor","4-11":"Július","4-12":"Estera","4-13":"Aleš","4-14":"Justín, Justína","4-15":"Fedor","4-16":"Dana, Danica","4-17":"Rudolf","4-18":"Valér","4-19":"Jela","4-20":"Marcel","4-21":"Ervín","4-22":"Slavomír","4-23":"Vojtech","4-24":"Juraj","4-25":"Marek, Marko, Markus","4-26":"Jaroslava","4-27":"Jaroslav","4-28":"Jarmila","4-29":"Leo, Lea","4-30":"Anastázia","5-2":"Žigmund","5-3":"Galina","5-4":"Florián","5-5":"Lesana, Lesia","5-6":"Hermína","5-7":"Monika","5-8":"Ingrida","5-9":"Roland","5-10":"Viktória","5-11":"Blažena","5-12":"Pankrác","5-13":"Servác","5-14":"Bonifác","5-15":"Žofia, Sofia","5-16":"Svetozár","5-17":"Gizela","5-18":"Viola","5-19":"Gertrúda","5-20":"Bernard","5-21":"Zina","5-22":"Júlia, Juliána, Rita","5-23":"Želmíra","5-24":"Ela, Vanesa","5-25":"Urban","5-26":"Dušan","5-27":"Iveta","5-28":"Viliam","5-29":"Vilma","5-30":"Ferdinand","5-31":"Petrana, Petronela, Nela","6-1":"Žaneta","6-2":"Oxana, Xénia","6-3":"Karolína, Kevin","6-4":"Lenka","6-5":"Laura","6-6":"Norbert","6-7":"Róbert","6-8":"Medard","6-9":"Stanislava","6-10":"Margaréta, Gréta","6-11":"Jesika","6-12":"Zlatko","6-13":"Anton","6-14":"Vasil","6-15":"Vít","6-16":"Bianka, Blanka","6-17":"Adolf","6-18":"Vratislav","6-19":"Alfréd","6-20":"Valéria","6-21":"Alojz","6-22":"Paulína, Paula, Pavla","6-23":"Sidónia","6-24":"Ján","6-25":"Olívia, Tadeáš","6-26":"Adriána","6-27":"Ladislav, Ladislava","6-28":"Beáta","6-29":"Peter, Pavol, Petra","6-30":"Melánia","7-1":"Diana","7-2":"Berta","7-3":"Miloslav","7-4":"Prokop","7-5":"Cyril, Metod","7-6":"Patrik, Patrícia","7-7":"Oliver","7-8":"Ivan","7-9":"Lujza","7-10":"Amália","7-11":"Milota","7-12":"Nina","7-13":"Margita","7-14":"Kamil, Lara","7-15":"Henrich","7-16":"Drahomír, Drahomíra","7-17":"Bohuslav","7-18":"Kamila","7-19":"Šarlota, Dušana","7-20":"Eliáš, Iľja, Eliána","7-21":"Daniel","7-22":"Magdaléna","7-23":"Oľga","7-24":"Vladimír","7-25":"Jakub, Timur","7-26":"Anna, Hana, Aneta","7-27":"Božena","7-28":"Krištof","7-29":"Marta","7-30":"Libuša","7-31":"Ignác","8-1":"Božidara","8-2":"Gustáv","8-3":"Jerguš","8-4":"Dominik, Dominika","8-5":"Hortenzia","8-6":"Jozefína","8-7":"Štefánia","8-8":"Oskar","8-9":"Ľubomíra","8-10":"Vavrinec","8-11":"Zuzana","8-12":"Darina, Dárius, Dária","8-13":"Ľubomír","8-14":"Mojmír","8-15":"Marcela","8-16":"Leonard","8-17":"Milica","8-18":"Elena, Helena","8-19":"Lýdia","8-20":"Anabela, Bela","8-21":"Jana, Johana, Noema","8-22":"Tichomír","8-23":"Filip","8-24":"Bartolomej","8-25":"Ľudovít","8-26":"Samuel","8-27":"Silvia","8-28":"Augustín","8-29":"Nikola, Nikolaj, Nikoleta","8-30":"Ružena","8-31":"Nora","9-1":"Drahoslava","9-2":"Linda, Rebeka","9-3":"Belo","9-4":"Rozália","9-5":"Regína","9-6":"Alica","9-7":"Marianna","9-8":"Miriama","9-9":"Martina","9-10":"Oleg","9-11":"Bystrík","9-12":"Mária, Mia","9-13":"Ctibor, Tobiáš, Tobias","9-14":"Ľudomil, Radka","9-15":"Jolana","9-16":"Ľudmila","9-17":"Olympia, Melisa","9-18":"Eugénia","9-19":"Konštantín","9-20":"Ľuboslav, Ľuboslava","9-21":"Matúš","9-22":"Móric","9-23":"Zdenka","9-24":"Ľubor, Ľuboš","9-25":"Vladislav","9-26":"Edita","9-27":"Cyprián, Damián","9-28":"Václav","9-29":"Michal, Michael, Michaela","9-30":"Jarolím","10-1":"Arnold","10-2":"Levoslav","10-3":"Stela","10-4":"František","10-5":"Viera","10-6":"Natália","10-7":"Eliška, Elisa","10-8":"Brigita","10-9":"Dionýz","10-10":"Slavomíra","10-11":"Valentína","10-12":"Maximilián, Maxim, Max","10-13":"Koloman","10-14":"Boris","10-15":"Terézia, Tereza","10-16":"Vladimíra","10-17":"Hedviga","10-18":"Lukáš","10-19":"Kristián","10-20":"Vendelín","10-21":"Uršuľa","10-22":"Sergej","10-23":"Alojzia","10-24":"Kvetoslava","10-25":"Aurel","10-26":"Demeter","10-27":"Sabína","10-28":"Dobromila","10-29":"Klára, Kiara","10-30":"Šimon, Simon, Simona","10-31":"Aurélia","11-1":"Denis, Denisa","11-3":"Hubert","11-4":"Karol","11-5":"Imrich","11-6":"Renáta","11-7":"René","11-8":"Bohumír","11-9":"Teodor, Teo","11-10":"Tibor","11-11":"Martin, Maroš","11-12":"Svätopluk, Jonáš","11-13":"Stanislav","11-14":"Irma","11-15":"Leopold","11-16":"Agnesa","11-17":"Klaudia","11-18":"Eugen","11-19":"Alžbeta, Liliana","11-20":"Félix","11-21":"Elvíra","11-22":"Cecília","11-23":"Klement","11-24":"Emília","11-25":"Katarína","11-26":"Kornel","11-27":"Milan","11-28":"Henrieta","11-29":"Vratko","11-30":"Andrej, Ondrej, Andreas","12-1":"Edmund","12-2":"Bibiána, Viviána","12-3":"Oldrich","12-4":"Barbora, Barbara","12-5":"Oto","12-6":"Mikuláš, Nikolas","12-7":"Ambróz","12-8":"Marína","12-9":"Izabela","12-10":"Radúz","12-11":"Hilda","12-12":"Otília","12-13":"Lucia","12-14":"Branislava, Bronislava","12-15":"Ivica","12-16":"Albína","12-17":"Kornélia","12-18":"Sláva, Slávka","12-19":"Judita","12-20":"Dagmara","12-21":"Bohdan, Noel","12-22":"Adela","12-23":"Nadežda, Naďa","12-24":"Adam, Eva","12-26":"Štefan","12-27":"Filoména","12-28":"Ivana, Ivona","12-29":"Milada, Nátan","12-30":"Dávid","12-31":"Silvester"};
  let sexoMeduza = null;        // ASCII medúza v prázdnom priestore hore
  let sexo = null;              // naša obrazovka
  let sexoRiadkyData = [];      // všetky doteraz videné chaty, v poradí
  const sexoMapa = new Map();   // meno → chat (aby sa pri scrollovaní nestrácali)
  const sexoRiadkyEl = new Map(); // meno → riadok na našej obrazovke
  let sexoScroller = null;      // posúvateľný zoznam Instagramu
  let sexoPodpis = '';
  let sexoFokus = 0;

  function sexoTmave() {
    try { return localStorage.getItem('igclean-sexo-tmave') !== '0'; } catch (e) { return true; }
  }

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function textPlain(s) {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function leafTexty(root) {
    return Array.from(root.querySelectorAll('span, div')).filter((s) => s.children.length === 0)
      .map((s) => s.textContent.trim()).filter((t) => t && t !== '·');
  }

  // chaty zo skrytého zoznamu Instagramu
  function sexoNacitajChaty() {
    const out = [];
    const videne = new Set();
    document.querySelectorAll('a[href^="/direct/t/"], div[role="button"], [role="listitem"]').forEach((riadok) => {
      if (riadok.closest('#igclean-sexo')) return;
      const img = riadok.querySelector('img');
      if (!img) return;
      const r = riadok.getBoundingClientRect();
      if (r.height < 50 || r.height > 120 || r.width < innerWidth * 0.7) return;
      const texty = leafTexty(riadok);
      if (!texty.length) return;
      const meno = texty[0];
      if (videne.has(meno)) return;
      videne.add(meno);
      const zvysok = texty.slice(1);
      let cas = '';
      if (zvysok.length && zvysok[zvysok.length - 1].length <= 8) cas = zvysok.pop();
      const sprava = zvysok.join(' ');
      const tucne = Array.from(riadok.querySelectorAll('span')).some((s) =>
        s.children.length === 0 && s.textContent.trim() && s.textContent.trim() !== meno &&
        parseInt(getComputedStyle(s).fontWeight, 10) >= 600);
      const modraBodka = Array.from(riadok.querySelectorAll('div, span')).some((b) => {
        const rr = b.getBoundingClientRect();
        if (rr.width < 4 || rr.width > 16 || Math.abs(rr.width - rr.height) > 2) return false;
        const m = getComputedStyle(b).backgroundColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
        return !!m && +m[3] > 180 && +m[1] < 120;
      });
      const neprecitane = tucne || modraBodka;
      const scroller = sexoNajdiScroller(riadok);
      out.push({ riadok, meno, sprava, cas, foto: img.currentSrc || img.src, neprecitane,
        href: riadok.getAttribute('href') || (riadok.querySelector('a[href^="/direct/t/"]') || {}).getAttribute?.('href') || '',
        pozicia: scroller ? scroller.scrollTop : window.scrollY });
    });
    return out;
  }

  function sexoNajdiScroller(od) {
    if (sexoScroller && sexoScroller.isConnected && sexoScroller.contains(od)) return sexoScroller;
    let p = od.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && p.scrollHeight > p.clientHeight) { sexoScroller = p; return p; }
      p = p.parentElement;
    }
    return null;
  }

  // otvor chat; ak jeho riadok Instagram medzitým vyhodil, posunieme jeho zoznam späť a nájdeme ho
  function sexoKlikni(riadok) {
    const ciel = riadok.querySelector('a[href^="/direct/t/"]') || riadok;
    ciel.click();
  }

  let sexoHlada = null;
  function sexoOtvor(c) {
    haptika('light');
    const najdi = () => sexoNacitajChaty().find((x) => x.meno === c.meno && x.riadok.isConnected);
    if (c.riadok && c.riadok.isConnected) { sexoKlikni(c.riadok); return; }
    const hned = najdi();
    if (hned) { sexoKlikni(hned.riadok); return; }
    if (c.href) { sexoPrejdi(c.href); return; }
    // Instagram riadok zo stránky vyhodil: postupne posúvame jeho (skrytý) zoznam, kým ho nenájdeme
    if (sexoHlada) clearTimeout(sexoHlada);
    const sc = sexoScroller && sexoScroller.isConnected ? sexoScroller : null;
    const vyska = sc ? sc.clientHeight : innerHeight;
    const pozicie = [c.pozicia || 0];
    for (let y = 0; y < 60 * vyska; y += vyska * 0.7) pozicie.push(y);
    let i = 0;
    const krok = () => {
      const f = najdi();
      if (f) { sexoKlikni(f.riadok); return; }
      if (i >= pozicie.length) return;
      if (sc) sc.scrollTop = pozicie[i]; else window.scrollTo(0, pozicie[i]);
      i++;
      sexoHlada = setTimeout(krok, 110);
    };
    krok();
  }

  // poznámky: vodorovný pás nad chatmi
  function sexoNacitajPoznamky() {
    const pas = Array.from(document.querySelectorAll('div, ul')).find((e) => {
      if (e.closest('#igclean-sexo')) return false;
      const cs = getComputedStyle(e);
      return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 10 &&
        e.querySelectorAll('img').length >= 2;
    });
    if (!pas) return [];
    const out = [];
    const videne = new Set();
    pas.querySelectorAll('img').forEach((img) => {
      const polozka = img.closest('[role="button"], a, li') || img.parentElement;
      if (!polozka || videne.has(polozka)) return;
      videne.add(polozka);
      const texty = leafTexty(polozka);
      const meno = texty.length ? texty[texty.length - 1] : '';
      const text = texty.slice(0, -1).join(' ');
      out.push({ polozka, meno, text, foto: img.currentSrc || img.src, hudba: /♫|♪|–|-/.test(text) && polozka.querySelector('svg') != null });
    });
    return out;
  }

  function sexoMojaFotka() {
    const prof = profilCesta();
    if (prof) {
      const a = Array.from(document.querySelectorAll('a[href]')).find((x) => cestaOdkazu(x) === prof && x.querySelector('img'));
      if (a) return a.querySelector('img').currentSrc || a.querySelector('img').src;
    }
    try { return localStorage.getItem('igclean-moja-fotka') || ''; } catch (e) { return ''; }
  }

  function sexoPrejdi(cesta) {
    const a = Array.from(document.querySelectorAll('a[href]')).find((x) => cestaOdkazu(x) === cesta);
    if (a) a.click(); else location.assign(cesta);
  }

  function sexoVytvor() {
    if (sexo || !document.body) return;
    if (!document.getElementById('igclean-sexo-css')) {
      const st = el('style'); st.id = 'igclean-sexo-css'; st.textContent = SEXO_CSS;
      (document.head || document.documentElement).appendChild(st);
      const f = el('link'); f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Silkscreen&display=swap';
      (document.head || document.documentElement).appendChild(f);
    }
    sexo = el('div');
    sexo.id = 'igclean-sexo';
    const d = new Date();
    const den = d.toLocaleDateString('sk-SK', { weekday: 'long' }).toUpperCase();
    const mesiac = d.toLocaleDateString('sk-SK', { month: 'short' }).replace('.', '').toUpperCase();
    sexo.innerHTML = `
      <div class="s-jelly" aria-hidden="true"><canvas></canvas></div>
      <div class="s-scroll"><div style="height: 46%"></div><div class="s-list"></div><div style="height: 60%"></div></div>
      <div class="s-date s-mono"><span>${den}</span><span>${String(d.getDate()).padStart(2, '0')}</span><span>${mesiac}</span><span class="s-meniny">${MENINY[(d.getMonth() + 1) + '-' + d.getDate()] || ''}</span></div>
      <div class="s-focus" aria-hidden="true"><span class="t"></span><span class="n s-mono" style="display:none">NOVÉ</span></div>
      <div class="s-scrim"></div>
      <div class="s-pill"><div class="s-me tap" role="button" tabindex="0" aria-label="Obnoviť chaty"></div><small class="s-mono">AHOJ</small>
        <button class="s-menubtn tap" aria-label="Menu správ">${IKONY.menu}</button></div>
      <div class="s-menu" role="menu">
        <button class="s-item" data-a="poznamky" role="menuitem">${IKONY.hudba}Poznámky</button>
        <button class="s-item" data-a="hladat" role="menuitem">${IKONY.hladat}Hľadať v chatoch</button>
        <button class="s-item" data-a="nova" role="menuitem">${IKONY.nova}Nová správa</button>
        <button class="s-item" data-a="skupina" role="menuitem">${IKONY.skupina}Vytvoriť skupinu</button>
        <button class="s-item" data-a="ziadosti" role="menuitem">${IKONY.ziadosti}Žiadosti o správy</button>
        <div class="s-div"></div>
        <button class="s-item" data-a="rezim" role="menuitemcheckbox">${IKONY.mesiac}
          <span style="flex:1;display:flex;flex-direction:column"><span>Tmavé chaty</span><span style="font-size:11px;opacity:.6">Zvyšok Instagramu ostáva tmavý</span></span>
          <span class="s-switch"></span></button>
      </div>
      <section class="s-notes" aria-label="Poznámky">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:0 18px 6px">
          <button class="s-back tap" aria-label="Späť na správy">${IKONY.spat}</button>
          <span class="s-mono" style="font-size:11px;font-weight:700;letter-spacing:.14em">POZNÁMKY</span><span style="width:40px"></span></div>
        <h1>Čo počúvajú<br>a čo majú nové</h1>
        <div class="s-grid"></div>
      </section>`;
    document.body.appendChild(sexo);
    sexo.classList.toggle('tmave', sexoTmave());

    const scroll = sexo.querySelector('.s-scroll');
    let caka = false;
    scroll.addEventListener('scroll', () => {
      if (caka) return;
      caka = true;
      requestAnimationFrame(() => {
        caka = false;
        sexoLupa();
        sexoDonacitaj();
        if (sexoMeduza) sexoMeduza.posun(scroll.scrollTop);
        if (scroll.scrollTop < 120 && sexoScroller && sexoScroller.isConnected && sexoScroller.scrollTop > 0) sexoScroller.scrollTop = 0;
      });
    }, { passive: true });

    sexoMeduza = vytvorMeduzu(sexo.querySelector('.s-jelly'), { domovy: [[.42, .5]], velkost: .2, max: 80 });
    // ťuk do prázdneho priestoru hore = medúza sa odrazí
    scroll.addEventListener('click', (e) => {
      if (sexoMeduza && !e.target.closest('.s-row')) sexoMeduza.tuk(e.clientX, e.clientY);
    });
    // ťuk na vlastnú profilovku = obnoviť chaty
    const ja = sexo.querySelector('.s-me');
    ja.addEventListener('click', () => {
      if (ja.classList.contains('obnovuje')) return;
      ja.classList.add('obnovuje');
      haptika('medium');
      setTimeout(() => location.reload(), 250);
    });
    sexo.querySelector('.s-menubtn').addEventListener('click', () => sexo.classList.toggle('menu-otvorene'));
    sexo.querySelector('.s-scrim').addEventListener('click', () => sexo.classList.remove('menu-otvorene'));
    sexo.querySelector('.s-back').addEventListener('click', () => sexo.classList.remove('poznamky'));
    sexo.querySelectorAll('.s-item').forEach((b) => b.addEventListener('click', () => sexoAkcia(b.dataset.a)));
  }

  function sexoAkcia(a) {
    if (a !== 'rezim') sexo.classList.remove('menu-otvorene');
    if (a === 'poznamky') { sexoVykresliPoznamky(); sexo.classList.add('poznamky'); }
    else if (a === 'hladat') {
      document.documentElement.classList.add('igclean-sexo-skryte');
      const pole = document.querySelector('input[placeholder], input[type="search"]');
      if (pole) pole.focus();
    }
    else if (a === 'nova' || a === 'skupina') sexoPrejdi('/direct/new/');
    else if (a === 'ziadosti') sexoPrejdi('/direct/requests/');
    else if (a === 'rezim') {
      const tmave = !sexo.classList.contains('tmave');
      sexo.classList.toggle('tmave', tmave);
      try { localStorage.setItem('igclean-sexo-tmave', tmave ? '1' : '0'); } catch (e) {}
      uplatniSexo();
    }
  }

  function sexoAktualizujChaty() {
    const zoznam = sexo.querySelector('.s-list');
    if (!sexoRiadkyData.length) {
      if (!zoznam.querySelector('.s-prazdne')) zoznam.innerHTML = '<div class="s-prazdne">Načítavam chaty…</div>';
      return;
    }
    const prazdne = zoznam.querySelector('.s-prazdne');
    if (prazdne) prazdne.remove();
    // pôvodné pozície (na plynulý presun riadkov)
    const predtym = new Map();
    zoznam.querySelectorAll('.s-row').forEach((r) => predtym.set(r.dataset.meno, r.getBoundingClientRect().top));
    sexoRiadkyData.forEach((c, i) => {
      let r = sexoRiadkyEl.get(c.meno);
      if (!r) {
        r = sexoNovyRiadok(c, i);
        sexoRiadkyEl.set(c.meno, r);
      }
      const txt = r.lastChild;
      const novy = `<b>${textPlain(c.meno)}</b><span>${textPlain(c.sprava)}</span><i class="${c.neprecitane ? 'nove' : ''}">${textPlain(c.cas)}</i>`;
      if (txt.innerHTML !== novy) txt.innerHTML = novy;
      const img = r.firstChild.querySelector('img');
      if (c.foto && (!img || img.getAttribute('src') !== c.foto)) r.firstChild.innerHTML = `<img src="${c.foto}" alt="">`;
      r.classList.toggle('nove', !!c.neprecitane);
      r.style.paddingLeft = Math.round(92 + Math.sin(i * 0.9 + 0.4) * 22) + 'px';
      if (zoznam.children[i] !== r) zoznam.insertBefore(r, zoznam.children[i] || null);
    });
    // FLIP: riadky, ktoré sa posunuli, sa plynulo presunú na nové miesto
    zoznam.querySelectorAll('.s-row').forEach((r) => {
      const stare = predtym.get(r.dataset.meno);
      if (stare == null) return;
      const posun = stare - r.getBoundingClientRect().top;
      if (Math.abs(posun) < 1) return;
      r.style.transition = 'none';
      r.style.transform = 'translateY(' + posun + 'px)';
      requestAnimationFrame(() => {
        r.style.transition = '';
        r.style.transform = '';
      });
    });
    sexoLupa();
  }

  function sexoNovyRiadok(c, i) {
    {
      const r = el('div', 's-row tap');
      r.dataset.meno = c.meno;
      r.setAttribute('role', 'button');
      r.setAttribute('tabindex', '0');
      r.style.paddingLeft = Math.round(92 + Math.sin(i * 0.9 + 0.4) * 22) + 'px';
      const ava = el('div', 's-ava', c.foto ? `<img src="${c.foto}" alt="">` : '');
      const txt = el('div', 's-txt s-mono',
        `<b>${textPlain(c.meno)}</b><span>${textPlain(c.sprava)}</span><i class="${c.neprecitane ? 'nove' : ''}">${textPlain(c.cas)}</i>`);
      r.appendChild(ava);
      r.appendChild(txt);
      r.addEventListener('click', () => sexoOtvor(sexoMapa.get(c.meno) || c));
      return r;
    }
  }

  // profilovka v strede je veľká a mení sa na zaoblený štvorec
  function sexoLupa() {
    if (!sexo) return;
    const stred = innerHeight * 0.46 + 79;
    let naj = 1e9;
    sexo.querySelectorAll('.s-row').forEach((r, i) => {
      const box = r.getBoundingClientRect();
      const vzd = Math.abs(box.top + box.height / 2 - stred);
      if (vzd < naj) { naj = vzd; sexoFokus = i; }
      const t = Math.max(0, 1 - vzd / 200);
      const e = t * t * (3 - 2 * t);
      const ava = r.firstChild;
      ava.style.transform = 'scale(' + (0.79 + 0.21 * e).toFixed(3) + ')';
      ava.style.borderRadius = Math.round(50 - 22 * e) + '%';
      r.lastChild.style.opacity = (0.4 + 0.6 * e).toFixed(2);
    });
    const c = sexoRiadkyData[sexoFokus];
    if (c) {
      sexo.querySelector('.s-focus .t').textContent = c.cas;
      sexo.querySelector('.s-focus .n').style.display = c.neprecitane ? 'block' : 'none';
    }
  }

  // keď prídeš na koniec, Instagram načíta ďalšie chaty
  function sexoDonacitaj() {
    const scroll = sexo.querySelector('.s-scroll');
    if (scroll.scrollTop + scroll.clientHeight < scroll.scrollHeight - 600) return;
    if (sexoScroller && sexoScroller.isConnected) sexoScroller.scrollTop = sexoScroller.scrollHeight;
    else window.scrollTo(0, document.body.scrollHeight);
  }

  function sexoVykresliPoznamky() {
    const grid = sexo.querySelector('.s-grid');
    const poz = sexoNacitajPoznamky();
    grid.innerHTML = '';
    if (!poz.length) {
      grid.appendChild(el('div', 's-prazdne', 'Žiadne poznámky.'));
      grid.firstChild.style.gridColumn = '1 / -1';
      return;
    }
    poz.forEach((n) => {
      const k = el('div', 's-card tap');
      k.setAttribute('role', 'button');
      k.innerHTML = `<span class="bub${n.hudba ? ' hudba' : ''}">${textPlain(n.text || '+ Poznámka')}</span>
        <div class="ava">${n.foto ? `<img src="${n.foto}" alt="">` : ''}</div>
        <span class="meno s-mono">${textPlain((n.meno || '').toUpperCase())}</span>`;
      k.addEventListener('click', () => {
        sexo.classList.remove('poznamky');
        document.documentElement.classList.add('igclean-sexo-skryte');
        if (n.polozka.isConnected) n.polozka.click();
      });
      grid.appendChild(k);
    });
  }

  function uplatniSexo() {
    const html = document.documentElement;
    const zapnuty = window.__igcleanChat === 'sexo';
    const vInboxe = zapnuty && location.pathname.startsWith('/direct/inbox');
    const vChate = location.pathname.startsWith('/direct/t/');
    html.classList.toggle('igclean-sexo-inbox', vInboxe);
    html.classList.toggle('igclean-thread', vChate);
    html.classList.toggle('igclean-sexo-svetle', zapnuty && !sexoTmave());
    if (!vInboxe) {
      html.classList.remove('igclean-sexo-skryte');
      if (sexo) { sexo.classList.remove('menu-otvorene', 'poznamky'); }
      return;
    }
    sexoVytvor();
    if (!sexo) return;
    sexo.classList.toggle('tmave', sexoTmave());
    const ja = sexoMojaFotka();
    const me = sexo.querySelector('.s-me');
    if (ja && !me.querySelector('img')) me.innerHTML = `<img src="${ja}" alt="">`;
    const chaty = sexoNacitajChaty();
    let zmena = false;
    const naZaciatok = [];
    const prvyRaz = sexoRiadkyData.length === 0;
    chaty.forEach((c) => {
      const stary = sexoMapa.get(c.meno);
      if (!stary) {
        sexoMapa.set(c.meno, c);
        if (!prvyRaz && c.neprecitane) naZaciatok.push(c); else sexoRiadkyData.push(c);
        zmena = true;
      } else {
        const novaSprava = stary.sprava !== c.sprava && c.neprecitane;
        if (stary.sprava !== c.sprava || stary.cas !== c.cas || stary.neprecitane !== c.neprecitane || stary.foto !== c.foto) zmena = true;
        Object.assign(stary, c);                    // aktualizuj text aj odkaz na riadok
        if (novaSprava) naZaciatok.push(stary);
      }
    });
    if (naZaciatok.length) {
      // v rovnakom poradí ako v Instagrame (najnovšie navrchu)
      sexoRiadkyData = sexoRiadkyData.filter((c) => !naZaciatok.includes(c));
      sexoRiadkyData = naZaciatok.concat(sexoRiadkyData);
    }
    const podpis = sexoRiadkyData.map((c) => [c.meno, c.sprava, c.cas, c.neprecitane, c.foto].join('|')).join('#');
    if (zmena || podpis !== sexoPodpis || !sexo.querySelector('.s-row, .s-prazdne')) {
      sexoPodpis = podpis;
      sexoAktualizujChaty();
    }
  }



  // =====================================================================
  // ===== Medúza: jedna ASCII medúza (podľa šablóny Kurage) =====
  // Kreslí sa do malého skrytého plátna a prevádza na mriežku znakov.
  // =====================================================================
  function vytvorMeduzu(host, opt) {
    opt = Object.assign({ domovy: [[.42, .5]], velkost: .2, max: 80, fixne: false }, opt || {});
    const canvas = host.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const off = document.createElement('canvas');
    const octx = off.getContext('2d', { willReadFrequently: true });
    const SS = 2;
    const A = [92, 226, 240], B = [164, 140, 255];
    const ACCENTS = ['#f9a8d4', '#fcd34d', '#86efac', '#c4b5fd'];
    const RAMP = [['.', ','], ["'", '`'], [':', "'"], [';', ':'], ['o', ';'], ['t', 'o'], ['%', 't'], ['S', '%'], ['X', 'S'], ['8', 'X'], ['@', '8'], ['#', '@']];
    const SNOW = ['.', '.', '.', '-', "'", ',', '·'];
    const FONT = 'ui-monospace, "SF Mono", Menlo, monospace';
    const lerp = (a, b, x) => a + (b - a) * x;
    const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
    const hash = (x, y, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
    const contraction = (p) => p < .28 ? Math.sin(p / .28 * Math.PI / 2) : .5 + .5 * Math.cos((p - .28) / .72 * Math.PI);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, dpr = 1, cw = 8, ch = 12, cols = 0, rows = 0, ow = 0, oh = 0, fs = 9;
    let aktivna = true, posledny = 0, time = 0, last = 0, acc = 0, raf = 0, boostUntil = 0, scrollY = 0, lastScroll = 0, svetle = false;
    let jels = [], snow = [], fadeY = 0;
    const styles = new Map();

    function anchor(jel, t, c) {
      const rx = jel.R * (1 - .17 * c), ry = jel.R * .8 * (1 + .1 * c);
      const lx = t.u * rx * (t.arm ? 1 : .95), ly = t.arm ? ry * .05 : -ry * .03 * (1 - Math.abs(t.u));
      const cs = Math.cos(jel.theta), sn = Math.sin(jel.theta);
      return { x: jel.x + lx * cs - ly * sn, y: jel.y + lx * sn + ly * cs };
    }
    function resetTents(jel) {
      const hx = Math.sin(jel.theta), hy = -Math.cos(jel.theta);
      for (const t of jel.tents) {
        const a = anchor(jel, t, 0); t.pts = [];
        for (let k = 0; k < t.n; k++) { const x = a.x - hx * k * t.seg * jel.R, y = a.y - hy * k * t.seg * jel.R; t.pts.push({ x, y, px: x, py: y }); }
      }
    }
    function domov(j) { return { x: W * j.dx, y: H * j.dy }; }
    function seed() {
      jels = opt.domovy.map((hd, i) => {
        const R = clamp(Math.min(W, H) * opt.velkost * (i ? .82 : 1), 24, opt.max);
        const jel = { dx: hd[0], dy: hd[1], x: W * hd[0], y: H * hd[1], R, vx: 0, vy: 0, theta: i ? .2 : -.15, phase: (.3 + i * .45) % 1, c: 0, rush: false,
          mix: i ? .75 : .3, wander: Math.random() * 100, tents: [] };
        for (let k = 0; k < 9; k++) jel.tents.push({ u: -.92 + 1.84 * k / 8, n: 15, seg: .25, w0: .075, w1: .022, sw: .6 + Math.random() * .8, seed: Math.random() * 6.28, arm: false, pts: [] });
        for (const u of [-.3, -.1, .1, .3]) jel.tents.push({ u, n: 10, seg: .2, w0: .17, w1: .05, sw: 1.1 + Math.random() * .5, seed: Math.random() * 6.28, arm: true, pts: [] });
        resetTents(jel);
        return jel;
      });
      snow = [];
      const n = Math.round(cols * rows / 90);
      for (let i = 0; i < n; i++) snow.push({ x: Math.random() * W, y: Math.random() * H, vy: 3 + Math.random() * 7, vx: (Math.random() - .5) * 3,
        seed: Math.random() * 6.28, g: SNOW[(Math.random() * SNOW.length) | 0], a: .14 + Math.random() * .3 });
    }

    function step(dt) {
      time += dt;
      for (const j of jels) {
      const d = domov(j);
      j.phase += dt * (1 / 2.6) + (j.rush ? dt * 2.2 : 0);
      if (j.phase >= 1) { j.phase -= 1; j.rush = false; }
      const c = contraction(j.phase), dc = c - j.c; j.c = c;
      const hx = Math.sin(j.theta), hy = -Math.cos(j.theta);
      if (dc > 0) { const th = 38 * (time < boostUntil ? 1.8 : 1); j.vx += hx * dc * th; j.vy += hy * dc * th; }
      const drag = Math.exp(-dt * 1.3); j.vx *= drag; j.vy *= drag;
      // jemná pružina domov, aby medúza ostala v prázdnom priestore
      j.vx += (d.x - j.x) * .35 * dt; j.vy += (d.y - j.y) * .5 * dt;
      j.vx += Math.sin(time * .17 + j.wander) * 2.4 * dt;
      j.x += j.vx * dt; j.y += j.vy * dt;
      const want = Math.sin(time * .21 + j.wander) * .45 + clamp((d.x - j.x) / W, -.4, .4);
      j.theta += (want - j.theta) * Math.min(1, dt * .5);
      const cs = Math.cos(j.theta), sn = Math.sin(j.theta), trail = .42 + .25 * (1 - c), sway = time * 1.5;
      for (const t of j.tents) {
        const p = t.pts, a = anchor(j, t, c), seg = t.seg * j.R;
        p[0].x = a.x; p[0].y = a.y; p[0].px = a.x; p[0].py = a.y;
        const flare = t.arm ? 0 : t.u * c * .7;
        for (let k = 1; k < p.length; k++) {
          const q = p[k], pr = p[k - 1], f = k / p.length;
          const vx = (q.x - q.px) * .88, vy = (q.y - q.py) * .88; q.px = q.x; q.py = q.y;
          const s = Math.sin(sway - k * .42 + t.seed) * t.sw * (.25 + f) * .55 + flare * (1 - f);
          q.x += vx - hx * trail + cs * s; q.y += vy - hy * trail + sn * s;
          const dx = q.x - pr.x, dy = q.y - pr.y, dd = Math.hypot(dx, dy) || 1;
          q.x = pr.x + dx / dd * seg; q.y = pr.y + dy / dd * seg;
        }
      }
      }
      for (const s of snow) {
        s.y += s.vy * dt; s.x += (s.vx + Math.sin(time * .3 + s.seed) * 2) * dt;
        if (s.y > H + ch) { s.y = -ch; s.x = Math.random() * W; }
        if (s.x < -cw) s.x += W + cw; else if (s.x > W + cw) s.x -= W + cw;
      }
    }

    const col = (m, k, w) => `rgb(${Math.min(255, (1 - m) * k * 255) | 0},${Math.min(255, w * 255) | 0},${Math.min(255, m * k * 255) | 0})`;
    function drawField() {
      octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalCompositeOperation = 'source-over';
      octx.fillStyle = '#000'; octx.fillRect(0, 0, ow, oh);
      octx.setTransform(SS / cw, 0, 0, SS / ch, 0, 0); octx.globalCompositeOperation = 'lighter';
      octx.lineCap = 'round'; octx.lineJoin = 'round';
      for (const j of jels) {
      const boost = time < boostUntil ? (boostUntil - time) / 1.8 : 0, k = 1.02 * (1 + boost * .9 * j.c), m = j.mix;
      for (const t of j.tents) {
        const p = t.pts, n = p.length;
        for (let s = 0; s < n - 1; s += 3) {
          const f = s / (n - 1);
          octx.lineWidth = lerp(t.w0, t.w1, f) * j.R;
          octx.strokeStyle = col(m, k * (t.arm ? .5 : .46) * (1 - f * .82), t.arm ? .1 * k : 0);
          octx.beginPath(); octx.moveTo(p[s].x, p[s].y);
          for (let q = s + 1; q <= Math.min(n - 1, s + 3); q++) octx.lineTo(p[q].x, p[q].y);
          octx.stroke();
        }
      }
      const c = j.c, rx = j.R * (1 - .17 * c), ry = j.R * .8 * (1 + .1 * c);
      octx.save(); octx.translate(j.x, j.y); octx.rotate(j.theta);
      octx.beginPath(); octx.moveTo(-rx, 0);
      octx.bezierCurveTo(-rx, -ry * .58, -rx * .56, -ry, 0, -ry);
      octx.bezierCurveTo(rx * .56, -ry, rx, -ry * .58, rx, 0);
      octx.quadraticCurveTo(0, -ry * .2, -rx, 0); octx.closePath();
      const g = octx.createRadialGradient(0, -ry * .38, rx * .1, 0, -ry * .3, rx * 1.05);
      g.addColorStop(0, col(m, k * .34, .1 * k)); g.addColorStop(.7, col(m, k * .42, .03 * k)); g.addColorStop(1, col(m, k * .66, .08 * k));
      octx.fillStyle = g; octx.fill();
      octx.lineWidth = Math.max(5, j.R * .085); octx.strokeStyle = col(m, k * .55, .2 * k); octx.stroke();
      octx.lineWidth = Math.max(3, j.R * .05); octx.strokeStyle = col(m, k * .14, .52 * k);
      for (let i = 0; i < 4; i++) {
        const ang = Math.PI / 4 + i * Math.PI / 2;
        octx.beginPath(); octx.ellipse(Math.cos(ang) * rx * .26, -ry * .44 + Math.sin(ang) * ry * .2, rx * .14, ry * .12, ang, 0, Math.PI * 2); octx.stroke();
      }
      octx.fillStyle = col(m, k * .4, .36 * k);
      for (let i = 0; i <= 8; i++) { const u = -.95 + 1.9 * i / 8; octx.beginPath(); octx.arc(u * rx, -ry * .03 * (1 - Math.abs(u)), Math.max(2.5, j.R * .034), 0, Math.PI * 2); octx.fill(); }
      octx.restore();
      }
    }

    function style(tb, lv, wb) {
      const key = (tb * 12 + lv) * 3 + wb;
      let s = styles.get(key); if (s) return s;
      const x = tb / 5, L = (lv + .5) / 12, w = [0, .3, .62][wb];
      const base = [0, 1, 2].map((i) => lerp(A[i], B[i], x));
      const hot = lv >= 10 && wb > 0;
      if (svetle) {
        // na svetlom pozadí: tmavšie, sýte znaky
        const glyph = base.map((v) => lerp(v * .55, 20, clamp(L * .5 + w * .3, 0, .8)) | 0);
        s = { tile: `rgba(${base.map((v) => v | 0).join(',')},${(hot ? .55 : .06 + L * .3).toFixed(3)})`,
              glyph: hot ? '#0b1020' : `rgba(${glyph.join(',')},${(.55 + L * .45).toFixed(3)})` };
      } else {
        const tile = base.map((v) => lerp(v * .58, 236, hot ? .5 + w * .3 : 0) | 0);
        const glyph = hot ? [6, 10, 16] : base.map((v) => lerp(v, 246, clamp(.12 + L * .5 + w * .34, 0, .94)) | 0);
        s = { tile: `rgba(${tile.join(',')},${(hot ? .9 : .1 + L * .5).toFixed(3)})`,
              glyph: hot ? `rgb(${glyph.join(',')})` : `rgba(${glyph.join(',')},${(.4 + L * .6).toFixed(3)})` };
      }
      styles.set(key, s); return s;
    }

    function render() {
      if (!W || !jels.length) return;
      drawField();
      const d = octx.getImageData(0, 0, ow, oh).data;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.font = `500 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const ty = ch / 2 + .5, tx = cw / 2;
      for (const s of snow) {
        ctx.fillStyle = svetle ? `rgba(70,80,100,${s.a.toFixed(3)})` : `rgba(150,172,205,${s.a.toFixed(3)})`;
        ctx.fillText(s.g, Math.floor(s.x / cw) * cw + tx, Math.floor(s.y / ch) * ch + ty);
      }
      const row = ow * 4;
      for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
        const i = (cy * SS * ow + cx * SS) * 4;
        const a = (d[i] + d[i + 4] + d[i + row] + d[i + row + 4]) / 1020;
        const w = (d[i + 1] + d[i + 5] + d[i + row + 1] + d[i + row + 5]) / 1020;
        const b = (d[i + 2] + d[i + 6] + d[i + row + 2] + d[i + row + 6]) / 1020;
        const L = Math.min(1, a + b + w * .55);
        if (L < .055) continue;
        const tb = Math.round(b / (a + b + 1e-4) * 5), lv = Math.min(11, (L * 12) | 0), wb = w < .12 ? 0 : w < .32 ? 1 : 2;
        const st = style(tb, lv, wb), x = cx * cw, y = cy * ch;
        if (lv >= 1) { ctx.fillStyle = st.tile; ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2); }
        const h = hash(cx, cy, Math.floor(time * (time < boostUntil ? 10 : 1.4) + ((cx * 7 + cy * 13) & 15) / 16));
        ctx.fillStyle = lv >= 4 && lv < 10 && h > .986 ? ACCENTS[(h * 1e4 | 0) & 3] : st.glyph;
        ctx.fillText(RAMP[lv][h < .55 ? 0 : 1], x + tx, y + ty);
      }
    }

    function viditelna() {
      return aktivna && host.isConnected && !document.hidden && scrollY < H * .9;
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      posledny = Date.now();
      tick(now);
    }
    function tick(now) {
      if (!viditelna()) { last = 0; return; }
      if (!last) { last = now; return; }
      acc += Math.min((now - last) / 1000, .1); last = now;
      if (acc < 1 / 30) return;
      const n = Math.max(1, Math.min(6, Math.round(acc * 60))), h = acc / n;
      for (let i = 0; i < n; i++) step(h);
      acc = 0;
      render();
    }

    function resize() {
      const r = host.getBoundingClientRect();
      const nW = Math.round(r.width), nH = Math.round(r.height);
      if (!nW || !nH || (nW === W && nH === H)) return;
      W = nW; H = nH; dpr = Math.min(2, devicePixelRatio || 1);
      cw = 8; ch = 12; fs = 9;
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ow = cols * SS; oh = rows * SS; off.width = ow; off.height = oh;
      seed();
      for (let i = 0; i < 200; i++) step(1 / 60);
      render();
    }
    function tema() {
      const s = !!(host.parentElement && !host.parentElement.classList.contains('tmave'));
      if (s !== svetle) { svetle = s; styles.clear(); render(); }
    }

    new ResizeObserver(() => { resize(); tema(); }).observe(host);
    new MutationObserver(tema).observe(host.parentElement, { attributes: true, attributeFilter: ['class'] });
    tema();
    resize();
    if (!reduced) {
      raf = requestAnimationFrame(loop);
      // poistka: ak WebKit snímky (rAF) uspí, medúzy poháňame časovačom
      setInterval(() => { if (Date.now() - posledny > 1200) tick(performance.now()); }, 40);
    }

    return {
      // pri posúvaní chatov medúza odpláva hore a stratí sa
      // pri posúvaní chatov medúza len pomaly zmizne
      posun(y) {
        scrollY = y;
        host.style.opacity = String(clamp(1 - y / (H * .55 || 1), 0, 1).toFixed(3));
      },
      nastavAktivna(v) { aktivna = v; if (v) last = 0; },
      tuk(x, y) {
        if (!jels.length || reduced) return;
        const r = host.getBoundingClientRect();
        if (y > r.bottom || y < r.top) return;
        let trafil = false;
        for (const jel of jels) {
          const dx = jel.x - (x - r.left), dy = jel.y - (y - r.top), d = Math.hypot(dx, dy) || 1;
          if (d < jel.R * 2.6) { trafil = true; jel.rush = true; jel.vx += dx / d * 34; jel.vy += dy / d * 34; }
        }
        if (trafil) { boostUntil = time + 1.8; haptika('light'); }
      }
    };
  }

  function haptika(druh) {
    try { window.webkit.messageHandlers.igclean.postMessage({ haptic: druh }); } catch (e) {}
  }

  // =====================================================================
  // ===== Chat: potiahni správu doprava = odpovedať, podrž = reakcia =====
  // Instagram na webe má tieto akcie len pri prejdení myšou, tak ich
  // „prebudíme“ a klikneme za teba.
  // =====================================================================
  const REAKCIE = ['❤️', '😂', '😮', '😢', '😡', '👍'];
  const CHAT_CSS = `
    html.igclean-thread [role="row"], html.igclean-thread [role="gridcell"] { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
    #igclean-odpoved { position: fixed; z-index: 2147483001; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center;
      justify-content: center; background: rgba(120,120,128,0.35); color: #fff; pointer-events: none; opacity: 0; transform: scale(0.6); }
    #igclean-reakcie { position: fixed; z-index: 2147483002; display: none; gap: 4px; padding: 6px 8px; border-radius: 30px;
      background: rgba(40,40,44,0.82); -webkit-backdrop-filter: blur(24px) saturate(180%); backdrop-filter: blur(24px) saturate(180%);
      border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 14px 34px rgba(0,0,0,0.45); transform-origin: center bottom;
      animation: igc-pop 240ms cubic-bezier(.2,.9,.3,1); }
    #igclean-reakcie button { width: 42px; height: 42px; border: 0; border-radius: 50%; background: transparent; font-size: 26px; line-height: 1;
      transition: transform 120ms ease-out; }
    #igclean-reakcie button:active { transform: scale(1.25); }
    #igclean-reakcie-clona { position: fixed; inset: 0; z-index: 2147483001; display: none; background: rgba(0,0,0,0.25); }
    @keyframes igc-pop { from { opacity: 0; transform: scale(0.7); } to { opacity: 1; transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) { #igclean-reakcie { animation: none; } }
  `;

  function vOtvorenomChate() { return location.pathname.startsWith('/direct/t/'); }

  function bublinaPod(el) {
    for (let p = el, i = 0; p && i < 10 && p !== document.body; p = p.parentElement, i++) {
      const cs = getComputedStyle(p);
      const r = p.getBoundingClientRect();
      if ((parseFloat(cs.borderTopLeftRadius) || 0) >= 10 && r.width < innerWidth * 0.9 && r.height < innerHeight * 0.8 &&
          cs.backgroundColor !== 'rgba(0, 0, 0, 0)') return p;
    }
    return null;
  }

  function prebudAkcie(el) {
    for (let p = el, i = 0; p && i < 8; p = p.parentElement, i++) {
      ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'mousemove'].forEach((typ) =>
        p.dispatchEvent(new MouseEvent(typ, { bubbles: true, cancelable: true, view: window })));
    }
  }

  function tlacidloPri(regex, y) {
    let naj = null, vzd = 1e9;
    document.querySelectorAll('[aria-label]').forEach((e) => {
      if (!regex.test(e.getAttribute('aria-label') || '')) return;
      const b = e.closest('[role="button"], button') || e;
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const d = Math.abs(r.top + r.height / 2 - y);
      if (d < vzd) { vzd = d; naj = b; }
    });
    return vzd < 140 ? naj : null;
  }

  function odpovedz(bublina) {
    const y = bublina.getBoundingClientRect().top + bublina.getBoundingClientRect().height / 2;
    prebudAkcie(bublina);
    setTimeout(() => {
      const b = tlacidloPri(/odpoved|reply/i, y);
      if (b) { b.click(); haptika('medium'); }
      setTimeout(() => {
        const pole = document.querySelector('[contenteditable="true"], textarea');
        if (pole) pole.focus();
      }, 120);
    }, 60);
  }

  function reaguj(bublina, emoji) {
    const y = bublina.getBoundingClientRect().top + bublina.getBoundingClientRect().height / 2;
    prebudAkcie(bublina);
    setTimeout(() => {
      const b = tlacidloPri(/reag|react|emoji/i, y);
      if (!b) { if (emoji === '❤️') bublina.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return; }
      b.click();
      setTimeout(() => {
        // v ponuke reakcií Instagramu nájdi presne toto emoji
        const ciel = Array.from(document.querySelectorAll('[role="button"], button, [role="menuitem"], span, div')).find((e) => {
          if (e.closest('#igclean-reakcie')) return false;
          const t = (e.getAttribute('aria-label') || e.textContent || '').trim();
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.width < 80 && (t === emoji || t === emoji.replace('\uFE0F', ''));
        });
        if (ciel) { ciel.click(); haptika('success'); }
      }, 180);
    }, 60);
  }

  let ponukaPre = null;
  function ukazReakcie(bublina) {
    let lista = document.getElementById('igclean-reakcie');
    if (!lista) {
      const st = document.createElement('style');
      st.textContent = CHAT_CSS;
      (document.head || document.documentElement).appendChild(st);
      const clona = document.createElement('div');
      clona.id = 'igclean-reakcie-clona';
      clona.addEventListener('click', skryReakcie);
      document.body.appendChild(clona);
      lista = document.createElement('div');
      lista.id = 'igclean-reakcie';
      lista.setAttribute('role', 'menu');
      lista.setAttribute('aria-label', 'Reakcie');
      REAKCIE.forEach((em) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = em;
        b.setAttribute('aria-label', 'Reagovať ' + em);
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const ciel = ponukaPre;
          skryReakcie();
          if (ciel) reaguj(ciel, em);
        });
        lista.appendChild(b);
      });
      document.body.appendChild(lista);
    }
    ponukaPre = bublina;
    const r = bublina.getBoundingClientRect();
    lista.style.display = 'flex';
    document.getElementById('igclean-reakcie-clona').style.display = 'block';
    const sirka = 6 * 46 + 16;
    const x = Math.min(Math.max(8, r.left + r.width / 2 - sirka / 2), innerWidth - sirka - 8);
    const yHore = r.top - 64;
    lista.style.left = x + 'px';
    lista.style.top = (yHore > 60 ? yHore : r.bottom + 10) + 'px';
    haptika('medium');
  }

  function skryReakcie() {
    const l = document.getElementById('igclean-reakcie');
    const c = document.getElementById('igclean-reakcie-clona');
    if (l) l.style.display = 'none';
    if (c) c.style.display = 'none';
    ponukaPre = null;
  }

  (function gestaVChate() {
    let start = null, bublina = null, uzamknute = false, drzanie = null, ikona = null;
    const PRAH = 64;

    function ikonaOdpovede() {
      if (!ikona) {
        ikona = document.createElement('div');
        ikona.id = 'igclean-odpoved';
        ikona.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 5 5v5"/></svg>';
        document.body.appendChild(ikona);
        if (!document.getElementById('igclean-reakcie')) {
          const st = document.createElement('style');
          st.textContent = CHAT_CSS;
          (document.head || document.documentElement).appendChild(st);
        }
      }
      return ikona;
    }

    document.addEventListener('touchstart', (e) => {
      if (!vOtvorenomChate() || e.touches.length !== 1) return;
      if (e.target.closest('#igclean-reakcie, [contenteditable="true"], textarea, input')) return;
      const b = bublinaPod(e.target);
      if (!b) return;
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY };
      bublina = b;
      uzamknute = false;
      clearTimeout(drzanie);
      drzanie = setTimeout(() => { if (bublina && !uzamknute) { ukazReakcie(bublina); bublina = null; } }, 430);
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!start || !bublina) return;
      const t = e.touches[0];
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearTimeout(drzanie);
      if (!uzamknute) {
        if (dx > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) uzamknute = true;
        else if (Math.abs(dy) > 10) { start = null; bublina = null; return; }
        else return;
      }
      e.preventDefault();
      // 1:1 s prstom, za prahom už len jemne povolí
      const x = dx < PRAH ? Math.max(0, dx) : PRAH + (dx - PRAH) * 0.25;
      bublina.style.transition = 'none';
      bublina.style.transform = 'translateX(' + x + 'px)';
      const r = bublina.getBoundingClientRect();
      const ik = ikonaOdpovede();
      ik.style.left = (r.left - x - 4 + Math.min(x, PRAH) / 2 - 15) + 'px';
      ik.style.top = (r.top + r.height / 2 - 15) + 'px';
      const p = Math.min(1, x / PRAH);
      ik.style.opacity = p.toFixed(2);
      ik.style.transform = 'scale(' + (0.6 + 0.4 * p).toFixed(2) + ')';
      if (x >= PRAH && !bublina.dataset.igcPrah) { bublina.dataset.igcPrah = '1'; haptika('light'); }
      if (x < PRAH) delete bublina.dataset.igcPrah;
    }, { passive: false });

    function koniec() {
      clearTimeout(drzanie);
      if (bublina && uzamknute) {
        const b = bublina;
        const potvrdene = b.dataset.igcPrah === '1';
        delete b.dataset.igcPrah;
        b.style.transition = 'transform 380ms cubic-bezier(.2,.9,.3,1)';
        b.style.transform = '';
        if (ikona) { ikona.style.opacity = '0'; ikona.style.transform = 'scale(0.6)'; }
        if (potvrdene) odpovedz(b);
      }
      start = null;
      bublina = null;
      uzamknute = false;
    }
    document.addEventListener('touchend', koniec, { passive: true });
    document.addEventListener('touchcancel', koniec, { passive: true });
  })();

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

  // ===== Hľadať: dve medúzy v prázdnom priestore pod vyhľadávaním =====
  let hladajMeduzy = null;
  function uplatniMeduzyHladania() {
    const naHladani = location.pathname === '/explore/' || location.pathname === '/explore';
    let vrstva = document.getElementById('igclean-hladaj-meduzy');
    document.documentElement.classList.toggle('igclean-hladanie', naHladani);
    if (!naHladani) { if (vrstva) vrstva.style.opacity = '0'; if (hladajMeduzy) hladajMeduzy.nastavAktivna(false); return; }
    if (!document.body) return;
    if (!vrstva) {
      const st = el('style');
      st.textContent = `#igclean-hladaj-meduzy { position: fixed; left: 0; right: 0; top: 120px; bottom: 110px; z-index: 50; pointer-events: none;
        opacity: 0; transition: opacity 500ms ease; }
        #igclean-hladaj-meduzy canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
        @media (prefers-reduced-motion: reduce) { #igclean-hladaj-meduzy { transition: none; } }
        /* rovnaké tmavé pozadie ako v chatoch */
        html.igclean-hladanie { background: radial-gradient(120% 80% at 50% 40%, #232327 0%, #101012 55%, #040405 100%) #040405 !important; min-height: 100%; }
        html.igclean-hladanie body, html.igclean-hladanie main, html.igclean-hladanie section,
        html.igclean-hladanie body div:not(:has(> input)):not([role="dialog"]) { background-color: transparent !important; }`;
      (document.head || document.documentElement).appendChild(st);
      vrstva = el('div');
      vrstva.id = 'igclean-hladaj-meduzy';
      vrstva.setAttribute('aria-hidden', 'true');
      vrstva.innerHTML = '<canvas></canvas>';
      document.body.appendChild(vrstva);
      hladajMeduzy = vytvorMeduzu(vrstva, { domovy: [[.34, .32], [.68, .68]], velkost: .16, max: 62 });
      // keď píšeš do vyhľadávania, medúzy zmiznú, aby neprekážali výsledkom
      const obnov = () => setTimeout(uplatniMeduzyHladania, 30);
      document.addEventListener('focusin', obnov, true);
      document.addEventListener('focusout', obnov, true);
      document.addEventListener('input', obnov, true);
      document.addEventListener('scroll', obnov, { capture: true, passive: true });
      // ťuk na medúzu: odrazí sa od prsta
      document.addEventListener('pointerdown', (e) => {
        if (hladajMeduzy && vrstva.style.opacity === '1') hladajMeduzy.tuk(e.clientX, e.clientY);
      }, { capture: true, passive: true });
    }
    const pole = document.querySelector('input[type="search"], input[placeholder], [role="search"] input');
    const pise = pole && (document.activeElement === pole || pole.value);
    const posunute = (document.scrollingElement || document.documentElement).scrollTop > 40;
    vrstva.style.opacity = pise || posunute ? '0' : '1';
    if (hladajMeduzy) hladajMeduzy.nastavAktivna(!(pise || posunute));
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
    const fotkaOdkaz = Array.from(lista.querySelectorAll('a[href]')).find((a) => cestaOdkazu(a) === profil && a.querySelector('img'));
    if (fotkaOdkaz) {
      const src = fotkaOdkaz.querySelector('img').currentSrc || fotkaOdkaz.querySelector('img').src;
      try { if (src && localStorage.getItem('igclean-moja-fotka') !== src) localStorage.setItem('igclean-moja-fotka', src); } catch (e) {}
    }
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
    if (kam === 'messages') document.documentElement.classList.remove('igclean-sexo-skryte');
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
    uplatniSexo();
    pridajZvuk();
    odstranBanner();
    uplatniLimit();
    skryMriezku();
    uplatniMeduzyHladania();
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
