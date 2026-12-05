// ==UserScript==
// @name         IG bez Reels
// @description  Hides Instagram Reels
// @version      2.0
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
    const zapnuty = window.__igcleanAppleChat === true;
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
    if (chatBol && window.__igcleanAppleChat !== true) { zrusChat(); if (window.__igcleanApple !== true) zrusZjednotenie(); }
    const apple = window.__igcleanApple === true;
    const bolo = html.classList.contains('igclean-apple');
    html.classList.toggle('igclean-apple', apple);
    html.classList.toggle('igclean-profile', jeProfil());
    if (apple) { zjednotKarty(); upravMriezku(); }
    else if (bolo) { zrusZjednotenie(); zrusMriezku(); }
  }
  window.addEventListener('igclean-theme', () => uplatniTemu());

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

  // apke dáme vedieť, či niečo hrá nahlas (kvôli Spotify a inej hudbe)
  let posledneNahlas = null;
  function ohlasZvuk() {
    const nahlas = Array.from(document.querySelectorAll('video, audio')).some((m) => !m.muted && !m.paused && m.volume > 0);
    if (nahlas === posledneNahlas) return;
    posledneNahlas = nahlas;
    try { window.webkit.messageHandlers.igclean.postMessage({ zvuk: nahlas }); } catch (e) {}
  }
  ['volumechange', 'play', 'pause', 'ended'].forEach((ev) => document.addEventListener(ev, ohlasZvuk, true));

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
    pridajZvuk();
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
