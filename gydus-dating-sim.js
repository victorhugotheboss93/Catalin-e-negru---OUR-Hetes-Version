/* ============================================================
   GYDUS DATING SIMULATOR v18 — 20 ZILE × 7 MOMENTE = 140 MOMENTE
   - Toate cele 140 de momente sunt scrise de la zero: nicio întrebare nu se repetă
   - Gydus vorbește cu o fată (jucătoarea): replici și alegeri la feminin
   - FĂRĂ ecran „Continuă”: răspunsul lui Gydus apare la începutul momentului următor
   - BAD END (patience <= 0) → tyomnaya-noch.mp3 + hetes-bloc.jpeg
   - 3 achievements integrate cu gameStats
   ============================================================ */
(function () {
  'use strict';

  // ---------- CONFIG ----------
  const SAVE_PREFIX = 'gydus_dating_save_';
  const SLOT_COUNT = 4;
  const IMG_BG_OUTSIDE = 'hetes-bloc.jpeg';
  const IMG_BG_INSIDE = 'hetes-bloc-camera-cccp.jpeg';
  const IMG_BLOC = 'hetes-bloc.jpeg';
  const GYDUS_IMGS = {
    'cool':      'cool-gydus.png',
    'mad':       'mad-gydus.png',
    'mogger':    'mogger-gydus.png',
    'laser-mad': 'laser-mad-gydus.png',
    'annoyed':   'annoyed-gydus.png',
    'mister':    'mister-gydus.png'
  };
  const TYPE_SPEED_MS = 16;
  const TRUST_TO_ENTER = 60;   // pragul de trust folosit în finalul zilei 20
  const INVITE_TRUST = 35;     // trust necesar ca Gydus să te invite înăuntru (cel mai devreme din ziua 8)

  const BGM_SRC = 'Lumina Solis - Печь горяча, а за окном метель метёт.mp3';
  const BAD_END_SONG = 'tyomnaya-noch.mp3';
  const SFX = {
    mersi1: 'MERSI MI SE SPUNE.mp3',
    mersi2: 'MERSI MI SE SPUNE 2.mp3',
    caine1: 'CÂINELE LATRĂ URSUL MERGE.mp3',
    caine2: 'CÂINELE LATRĂ URSUL MERGE 2.mp3',
    caine3: 'CÂINELE LATRĂ URSUL MERGE 3.mp3',
    laser:  'HETUS LASER EYES.mp3'
  };

  let session = null;

  function createSession() {
    return {
      sessionId: 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      state: null, currentSlot: null, mode: 'MENU', currentMomentId: null,
      currentDay: 1, root: null, inTransition: false,
      typingTimers: [], typingActive: false, fullLines: [], lineSFX: [],
      bgm: null, bgmMuted: false, sfxPool: {}, badEndSong: null,
      audioObserver: null, modActive: false, origAudioPlay: null, DIALOG: {}
    };
  }

  // ============================================================
  // AUDIO
  // ============================================================
  function installAudioBlock(s) {
    if (s.origAudioPlay) return;
    s.origAudioPlay = HTMLAudioElement.prototype.play;
    HTMLAudioElement.prototype.play = function () {
      if (s.modActive) {
        const isOurs = (this === s.bgm) || (this === s.badEndSong) || Object.values(s.sfxPool).includes(this);
        if (!isOurs) { try { this.pause(); this.currentTime = 0; } catch (e) {} return Promise.resolve(); }
      }
      return s.origAudioPlay.apply(this, arguments);
    };
  }
  function uninstallAudioBlock(s) {
    if (s.origAudioPlay) { HTMLAudioElement.prototype.play = s.origAudioPlay; s.origAudioPlay = null; }
  }
  function initAudio(s) {
    if (s.bgm) return;
    s.bgm = new Audio(BGM_SRC); s.bgm.loop = true; s.bgm.volume = 0.55; s.bgm.preload = 'auto';
    Object.keys(SFX).forEach(k => { try { const a = new Audio(SFX[k]); a.preload = 'auto'; s.sfxPool[k] = a; } catch (e) {} });
    try { s.badEndSong = new Audio(BAD_END_SONG); s.badEndSong.loop = true; s.badEndSong.volume = 0.7; s.badEndSong.preload = 'auto'; } catch (e) {}
  }
  function playBGM(s) { initAudio(s); if (s.bgm && !s.bgmMuted) { s.bgm.volume = 0.55; s.bgm.play().catch(() => {}); } }
  function stopBGM(s, fade = true) {
    if (!s.bgm) return;
    if (!fade) { s.bgm.pause(); s.bgm.currentTime = 0; return; }
    const startVol = s.bgm.volume; const steps = 20; let i = 0;
    const iv = setInterval(() => {
      i++; s.bgm.volume = Math.max(0, startVol * (1 - i / steps));
      if (i >= steps) { clearInterval(iv); s.bgm.pause(); s.bgm.currentTime = 0; s.bgm.volume = 0.55; }
    }, 25);
  }
  function playBadEndSong(s) { initAudio(s); stopBGM(s, true); if (s.badEndSong && !s.bgmMuted) { s.badEndSong.currentTime = 0; s.badEndSong.volume = 0.7; s.badEndSong.play().catch(() => {}); } }
  function stopBadEndSong(s) { if (s.badEndSong) { s.badEndSong.pause(); s.badEndSong.currentTime = 0; } }
  function toggleMute(s) {
    s.bgmMuted = !s.bgmMuted;
    if (s.bgmMuted) { if (s.bgm) s.bgm.pause(); if (s.badEndSong) s.badEndSong.pause(); }
    else { if (s.bgm && s.mode !== 'ENDING_BAD') s.bgm.play().catch(() => {}); if (s.badEndSong && s.mode === 'ENDING_BAD') s.badEndSong.play().catch(() => {}); }
    return s.bgmMuted;
  }
  function playSfx(s, key) { const a = s.sfxPool[key]; if (!a) return; try { a.currentTime = 0; a.volume = 0.85; a.play().catch(() => {}); } catch (e) {} }
  function playTransitionTick() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.4);
    } catch (e) {}
  }
  function silenceMainMenuAudio(s) {
    try {
      if (typeof window.stopMenuMusic === 'function') window.stopMenuMusic();
      if (typeof window.stopAllMusic === 'function') window.stopAllMusic();
      document.querySelectorAll('audio').forEach(a => {
        if (a !== s.bgm && a !== s.badEndSong && !Object.values(s.sfxPool).includes(a)) { try { a.pause(); a.currentTime = 0; } catch (e) {} }
      });
    } catch (e) {}
  }
  function startAudioGuard(s) {
    installAudioBlock(s);
    if (s.audioObserver) return;
    s.audioObserver = new MutationObserver((mutations) => {
      if (!s.modActive) return;
      mutations.forEach(m => { m.addedNodes.forEach(node => {
        if (node.tagName === 'AUDIO' && node !== s.bgm && node !== s.badEndSong && !Object.values(s.sfxPool).includes(node)) { try { node.pause(); node.currentTime = 0; } catch (e) {} }
      }); });
    });
    s.audioObserver.observe(document.body, { childList: true, subtree: true });
  }
  function stopAudioGuard(s) { uninstallAudioBlock(s); if (s.audioObserver) { s.audioObserver.disconnect(); s.audioObserver = null; } }

  // ============================================================
  // UTILS
  // ============================================================
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function newState() { return { day: 1, moment: '1-m0', patience: 60, aura: 50, trust: 20, invitedInside: false, flags: {}, memory: [], ending: null, finished: false, pendingReply: null, timestamp: Date.now() }; }
  function saveToSlot(s, slot) { try { s.state.timestamp = Date.now(); localStorage.setItem(SAVE_PREFIX + slot, JSON.stringify(s.state)); } catch (e) {} }
  function loadFromSlot(slot) { try { const raw = localStorage.getItem(SAVE_PREFIX + slot); if (!raw) return null; return JSON.parse(raw); } catch (e) { return null; } }
  function deleteSlot(slot) { localStorage.removeItem(SAVE_PREFIX + slot); }
  function getSlotInfo(slot) {
    const s = loadFromSlot(slot); if (!s) return null;
    return { day: s.day, moment: s.moment, aura: s.aura, patience: s.patience, trust: s.trust || 20, invitedInside: !!s.invitedInside, ending: s.ending, finished: !!s.finished, timestamp: s.timestamp };
  }
  function computeMood(s) {
    if (!s.state) return 'cool';
    if (s.state.flags.laserActive) return 'laser-mad';
    if (s.state.patience <= 20) return 'mad';
    if (s.state.patience <= 40 && s.state.aura < 40) return 'annoyed';
    if (s.state.aura >= 75 && s.state.patience >= 60) return 'mogger';
    if (s.state.aura >= 60) return 'cool';
    if (s.state.patience >= 70 && s.state.aura < 40) return 'mister';
    return 'cool';
  }
  function applyStats(s, delta) {
    if (!delta) return;
    if (delta.patience) s.state.patience = clamp(s.state.patience + delta.patience, 0, 100);
    if (delta.aura) s.state.aura = clamp(s.state.aura + delta.aura, 0, 100);
    if (delta.trust) s.state.trust = clamp(s.state.trust + delta.trust, 0, 100);
  }
  function setFlag(s, key, value) { s.state.flags[key] = value; }
  function getFlag(s, key) { return s.state.flags[key]; }
  function setMemory(s, text) { if (!s.state.memory.includes(text)) s.state.memory.push(text); }
  function hasMemory(s, text) { return s.state.memory.includes(text); }

  // ============================================================
  // ⚠️ ACHIEVEMENTS — integrare cu gameStats
  // ============================================================
  function unlockDatingAchievement(s, key) {
    if (!window.gameStats) return;
    if (!window.gameStats.achievements) window.gameStats.achievements = {};
    if (window.gameStats.achievements[key]) return; // deja deblocat
    window.gameStats.achievements[key] = true;
    if (typeof window.saveStats === 'function') window.saveStats();
    if (typeof window.updateAchievementsUI === 'function') window.updateAchievementsUI();

    // Popup cu mesaj specific
    const popups = {
      'datingAuraLaura': { name: 'Aura la date cu Laura', sub: 'Good boy dyadya :3', img: 'dating.jpg' },
      'datingFriendzone': { name: 'Friendzone Gydus', sub: 'Good boy dyadya , dar n-ai reusit 3:', img: 'neutru-dating.jpg' },
      'datingMad': { name: 'GYDUS TE URASTEEE', sub: 'DYADYA CE AI FACUT?! 3:', img: 'mad-dating.jpeg' }
    };
    const p = popups[key];
    if (p && typeof window.showAchievementPopup === 'function') {
      window.showAchievementPopup(p.name, p.sub, p.img);
    }
  }

  // ============================================================
  // CHECK ENDING
  // ============================================================
  function checkEnding(s) {
    if (s.state.patience <= 0) {
      return {
        id: 'bad-patience',
        title: 'Răbdarea s-a terminat',
        text: "Gydus nu mai are răbdare cu tine. A plecat fluierând „Câinele latră, ursul merge!” și nu s-a mai întors. Ai rămas singur în fața blocului. Poate data viitoare vei fi mai puțin cringe.",
        mood: 'mad'
      };
    }
    return null;
  }

  // ============================================================
  // FEEDBACK + UI
  // ============================================================
  function showStatFeedback(s, delta) {
    if (!delta || !s.root) return;
    const feedbacks = [];
    if (delta.patience) feedbacks.push({ label: 'Răbdare', value: delta.patience, color: delta.patience > 0 ? '#3498db' : '#e74c3c' });
    if (delta.aura) feedbacks.push({ label: 'Aură', value: delta.aura, color: delta.aura > 0 ? '#ffcc00' : '#e74c3c' });
    if (delta.trust) feedbacks.push({ label: 'Trust', value: delta.trust, color: delta.trust > 0 ? '#2ecc71' : '#e74c3c' });
    feedbacks.forEach((f, i) => {
      const el = document.createElement('div');
      el.textContent = `${f.value > 0 ? '+' : ''}${f.value} ${f.label}`;
      el.style.cssText = `position: absolute; top: ${20 + i * 30}px; left: 50%; transform: translateX(-50%); color: ${f.color}; font-weight: bold; font-size: 18px; text-shadow: 2px 2px 0 #000; z-index: 9999; pointer-events: none; opacity: 0; transition: opacity 0.3s, transform 0.3s; font-family: 'Segoe UI', sans-serif;`;
      s.root.appendChild(el);
      requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = `translateX(-50%) translateY(-20px)`; });
      setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 1200);
    });
  }
  function updateStatsUI(s) {
    if (!s.root || !s.state) return;
    const pf = s.root.querySelector('.gd-stat-fill.patience'); const af = s.root.querySelector('.gd-stat-fill.aura'); const tf = s.root.querySelector('.gd-stat-fill.trust');
    const pv = s.root.querySelector('.gd-stat-value.patience'); const av = s.root.querySelector('.gd-stat-value.aura'); const tv = s.root.querySelector('.gd-stat-value.trust');
    if (pf) pf.style.width = s.state.patience + '%'; if (af) af.style.width = s.state.aura + '%'; if (tf) tf.style.width = (s.state.trust || 20) + '%';
    if (pv) pv.textContent = s.state.patience; if (av) av.textContent = s.state.aura; if (tv) tv.textContent = s.state.trust || 20;
  }
  function updateLocationBadge(s) {
    if (!s.root) return;
    const loc = s.root.querySelector('#gd-location');
    if (loc) { loc.textContent = s.state.invitedInside ? '🏠 Înăuntru' : '🚪 Afară'; loc.className = 'gd-location ' + (s.state.invitedInside ? 'inside' : 'outside'); }
  }
  function clearTyping(s) { s.typingTimers.forEach(t => clearTimeout(t)); s.typingTimers = []; s.typingActive = false; }
  function finishTypingImmediately(s) {
    clearTyping(s);
    const container = s.root && s.root.querySelector('.gd-lines'); if (!container) return;
    container.innerHTML = s.fullLines.map((l, i) => { if (s.lineSFX[i]) playSfx(s, s.lineSFX[i]); return `<div class="gd-line">${l}</div>`; }).join('');
    s.typingActive = false; showChoices(s);
  }
  function startTypewriter(s, lines, sfxList) {
    clearTyping(s); s.fullLines = lines; s.lineSFX = sfxList || lines.map(() => null); s.typingActive = true;
    const container = s.root.querySelector('.gd-lines');
    const choicesContainer = s.root.querySelector('.gd-choices'); if (!container) return;
    container.innerHTML = ''; if (choicesContainer) choicesContainer.style.visibility = 'hidden';
    const lineEls = lines.map(() => { const el = document.createElement('div'); el.className = 'gd-line'; container.appendChild(el); return el; });
    let lineIdx = 0; let charIdx = 0;
    function typeNextChar() {
      if (!s.typingActive) return;
      if (lineIdx >= lines.length) { s.typingActive = false; showChoices(s); return; }
      const currentText = lines[lineIdx];
      if (charIdx === 0 && s.lineSFX[lineIdx]) playSfx(s, s.lineSFX[lineIdx]);
      if (charIdx < currentText.length) {
        lineEls[lineIdx].textContent = currentText.slice(0, charIdx + 1); charIdx++;
        container.scrollTop = container.scrollHeight;
        s.typingTimers.push(setTimeout(typeNextChar, TYPE_SPEED_MS));
      } else { lineIdx++; charIdx = 0; s.typingTimers.push(setTimeout(typeNextChar, 180)); }
    }
    typeNextChar();
  }
  function showChoices(s) { const c = s.root && s.root.querySelector('.gd-choices'); if (c) c.style.visibility = 'visible'; }
  // Format linii: "~text" = narațiune; "Gydus: ..." rămâne neschimbat; restul = replică a lui Gydus
  function fmtLine(t) {
    if (typeof t !== 'string') return t;
    if (t.charAt(0) === '~') return t.slice(1);
    if (t.indexOf('Gydus:') === 0) return t;
    return 'Gydus: „' + t + '”';
  }
  function detectSfx(lineText) {
    if (!lineText) return null;
    if (lineText.includes('Mersi mi se spune!')) return Math.random() < 0.5 ? 'mersi1' : 'mersi2';
    if (lineText.includes('Câinele latră, ursul merge!')) { const r = Math.random(); if (r < 0.33) return 'caine1'; if (r < 0.66) return 'caine2'; return 'caine3'; }
    return null;
  }

  // ============================================================
  // DIALOG — 140 MOMENTE UNICE
  // ============================================================
  function initDialog(s) {
    s.DIALOG = {};

    // ---------- helperi ----------
    // Text diferit după locație (afară / înăuntru)
    const loc = (out, inn) => () => (s.state.invitedInside ? inn : out);
    // Alegere: C(text, [răbdare, aură, trust], replică, extra)
    //   replică = ce spune Gydus imediat după alegere (apare la începutul momentului următor, fără ecran „Continuă”)
    //   linie care începe cu "~" = narațiune (fără „Gydus:”)
    // Echilibrare: câștigurile de trust/aură sunt mai mici decât cele scrise (un pic mai greu de maxat),
    // iar pierderile rămân întregi — așa alegerile proaste chiar contează
    const GAIN_AURA = 0.5;
    const scaleAura = v => (v > 0 ? Math.round(v * GAIN_AURA) : v);
    const scaleTrust = v => (v > 0 ? Math.floor(v * 0.4) : v);
    const C = (text, st, reply, extra) => Object.assign({ text, stats: { patience: st[0], aura: scaleAura(st[1]), trust: scaleTrust(st[2]) }, reply }, extra || {});
    // O zi = 7 momente, legate automat: m0 → m1 → ... → m6 → ziua următoare
    const day = (d, moments) => moments.forEach((m, i) => {
      const next = i < 6 ? d + '-m' + (i + 1) : 'DAY_END';
      s.DIALOG[d + '-m' + i] = { scene: m[0], lines: m[1], choices: m[2].map(c => Object.assign({ next }, c)) };
    });

    // ==================== ZIUA 1 — PRIMUL CONTACT ====================
    day(1, [
      ["Ziua 1 — Afară, în fața blocului. Gydus stă pe o bancă, cu căștile la gât.",
        ["Ce cauți aici? Câinele latră, ursul merge!", "Ai intrat pe teritoriul Heteș Bloc. Cine ești tu?"],
        [
          C("„Sunt cea nouă prin zonă. Tu cine ești?”", [2, 1, 2], "Eu sunt Gydus. Paza blocului și mogger part-time."),
          C("„Mă plimb. E liber, nu?”", [-1, 2, 0], "Liber e, dar are vibe-ul meu aici."),
          C("„Am auzit că aici se întâmplă lucruri peak.”", [1, 3, 1], "Cine ți-a zis? Are gusturi bune.")
        ]],
      ["Gydus își dă căștile jos.",
        ["Ghici ce ascultam. Dacă nimerești, primești un punct de aură."],
        [
          C("„Phonk.”", [1, 3, 2], "Corect. Se vede că ai ureche.", { memory: 'ghicit_phonk' }),
          C("„Manele.”", [-2, -1, -1], "Manele?! Câinele latră, ursul merge... dar nu pe asta."),
          C("„Muzică clasică.”", [0, 2, 0], "Departe, dar curajul tău e notat.")
        ]],
      ["Gydus scoate telefonul cu ecranul crăpat.",
        ["Dacă ai fi un brawler din Brawl Stars, care ai fi?"],
        [
          C("„Mortis. Intru, lovesc, dispar.”", [0, 3, 1], "Mortis? Stil agresiv. Respect."),
          C("„Poco. Aduc vibe bun echipei.”", [2, 1, 2], "Poco e underrated. Ai înțeles jocul."),
          C("„Nu joc Brawl Stars.”", [-2, -2, -1], "Nu joci?! O să rezolvăm asta.")
        ]],
      ["Gydus îți arată un afiș lipit strâmb pe ușa scării.",
        ["Regulile Heteș Bloc: unu, ușa scării se închide încet. Doi, banca nu se atinge fără permisiune. Trei, zero furry.", "Care regulă ți se pare cea mai grea?"],
        [
          C("„Ușa. Eu le trântesc pe toate.”", [-1, 1, 1], "Atunci ai grijă la ușa mea. E sensibilă."),
          C("„Banca. De unde cer permisiunea?”", [1, 2, 1], "De la mine. Cer-o frumos."),
          C("„A treia. De ce zero furry?”", [0, 1, 0], "Real men hate furries. E o poveste lungă. O să afli.")
        ]],
      ["Gydus se ridică și își strânge pumnii în aer, pozând.",
        ["Test de aură. Fă ceva mogger. Ai zece secunde."],
        [
          C("Pozezi: bărbia sus, privire de oțel.", [0, 3, 1], "Mmm. Nu e rău. Încă n-ai mogg-uit pe nimeni, dar bine."),
          C("„Jacheta ta e peak.”", [1, 1, 2], "Jacheta? Moștenire sovietică. Apreciez."),
          C("Te uiți la el fără să clipești.", [-1, 4, 0], "Hei! Ochi laser n-am pornit... încă. Bine, ai câștigat runda.")
        ]],
      ["Un câine latră de pe scară.",
        ["Câinele latră, ursul merge! Ăsta e Bobi, garda mea personală.", "Tu ce faci când vezi un câine?"],
        [
          C("Îngenunchezi și îl mângâi.", [2, 1, 3], "Bobi nu mângâie pe oricine. Ai trecut testul."),
          C("Te ascunzi în spatele lui Gydus.", [0, -1, 1], "Ești în siguranță. Bobi latră mai mult decât mușcă."),
          C("Latri înapoi.", [-1, 4, 0], "Hahaha! Ai tupeu. Bobi e confuz, dar impresionat.")
        ]],
      ["Se face seară. Felinarele se aprind una câte una.",
        ["A fost o primă zi decentă.", "Mâine la aceeași oră? Dacă vii, îți arăt cartierul."],
        [
          C("„Vin sigur.”", [2, 1, 2], "Atunci ne vedem. Nu întârzia."),
          C("„Mă mai gândesc.”", [-1, 2, 0], "Gândește-te repede. Banca nu așteaptă la nesfârșit."),
          C("„Depinde cum mă inviți.”", [0, 3, 1], "Fie. Domnișoară, sunteți invitată oficial la Heteș Bloc.")
        ]]
    ]);

    // ==================== ZIUA 2 — TURUL CARTIERULUI ====================
    day(2, [
      ["Ziua 2 — Afară. Gydus te așteaptă cu mâinile în buzunare.",
        [() => hasMemory(s, 'ghicit_phonk') ? "Ai ghicit phonk ieri. Azi faci turul cu mine." : "Ai venit iar. Respect.", "Pe unde începem turul cartierului?"],
        [
          C("„Chioșcul din colț.”", [1, 1, 1], "Alegere de om înfometat. Mergem."),
          C("„Parcul.”", [1, 1, 2], "Parcul are bănci mai slabe ca a mea, dar OK."),
          C("„Terenul de fotbal.”", [0, 3, 1], "Terenul! Acolo se hotărăște cine e mogger.")
        ]],
      ["Chioșcul din colț miroase a semințe și a cafea.",
        ["Eu plătesc primul rând. Tu te revanșezi mai încolo. Ce iei?"],
        [
          C("„Pufuleți.”", [1, 0, 1], "Pufuleți. Clasic, onest, ieftin."),
          C("„O ciocolată Rom.”", [1, 2, 2], "Rom! Ai gusturi de campioană."),
          C("„Doar o apă.”", [0, -1, 0], "Apă? Se vede disciplina. Sau plictiseala.")
        ]],
      ["Un șir de mașini parcate pe jumătate pe trotuar.",
        ["Joc nou: ghicești a cui e mașina după cum e parcată. Prima, cea strâmbă de lângă gard."],
        [
          C("„A cuiva care a fugit după autobuz.”", [1, 2, 1], "Aproape. E a lui Nea Ion. A fugit după un cățel."),
          C("„A unui om care nu mai are răbdare.”", [0, 1, 1], "Bună. Nea Ion nu are răbdare nici cu semaforul."),
          C("„Nu ghicesc după mașini.”", [-2, 0, -1], "Ești prea serioasă. Mâine facem exerciții.")
        ]],
      ["Doamna Veta e la balcon, la etajul 4, cu ochii pe voi.",
        ["Doamna Veta mă urmărește de pe balcon de doi ani. Ce facem?"],
        [
          C("Îi faci cu mâna și zâmbești.", [1, 1, 2], "Te-a notat. Veta nu uită un om politicos."),
          C("Strigi: „Bună ziua, doamna Veta!”", [-1, 3, 1], "Acum știe tot blocul că ai venit. Curajos."),
          C("Te prefaci că n-ai văzut-o.", [0, -1, 0], "Veta vede tot. O să-ți amintească.")
        ]],
      ["O groapă mare plină de apă taie curtea interioară.",
        ["Drumul scurt trece pe lângă groapa lui Nea Ion. Sărim sau ocolim?"],
        [
          C("„Sărim!”", [-1, 3, 1], "Așa da! Pe trei: unu, doi...", { memory: 'sarit_groapa' }),
          C("„Ocolim. Am pantofi buni.”", [2, 0, 1], "Înțelept. Nea Ion apreciază pantofii."),
          C("Cauți o scândură și faci un pod.", [1, 2, 2], "Inginer! Poți lucra pentru Heteș Bloc.")
        ]],
      ["Gydus se oprește sub un panou ruginit pe care scrie HETEȘ BLOC.",
        ["De ce crezi că se numește așa?"],
        [
          C("„De la un fondator pe nume Hetes.”", [0, 1, 1], "Frumoasă teorie. Falsă, dar frumoasă."),
          C("„De la o glumă între vecini.”", [1, 2, 1], "Prea aproape de adevăr. Mă supără."),
          C("„Spune-mi tu.”", [1, 0, 2], "Oficial, nu știe nimeni. Neoficial, e al meu.")
        ]],
      ["Lumina portocalie de seară cade pe asfalt.",
        ["Mâine adu ceva care te reprezintă. Fără reguli."],
        [
          C("„O să aduc căștile mele.”", [1, 2, 1], "Muzică. Bun semn.", { memory: 'adus_casti' }),
          C("„Un caiet de desen.”", [1, 1, 2], "Artă. Ai grijă că o să-ți cer să-l arăți.", { memory: 'adus_caiet' }),
          C("„Nimic. Sunt destul eu.”", [-1, 4, 0], "Încrezută. Îmi place și nu-mi place.")
        ]]
    ]);

    // ==================== ZIUA 3 — PERETELE ====================
    day(3, [
      ["Ziua 3 — Gydus stă încordat lângă peretele blocului.",
        ["Cineva a lipit un sticker cu un Boykisser pe Heteș Bloc.", "Respir. Doar respir."],
        [
          C("„Hai să aflăm cine a făcut asta.”", [2, 1, 2], "Ai spirit de echipă."),
          C("„Pare un sticker simpatic, totuși.”", [-3, 2, -2], "Simpatic?! Ne vedem imediat la discuție."),
          C("Îl privești liniștită: „Respiră.”", [1, 1, 2], "Respir. Mersi.")
        ]],
      ["Gydus lipește un bilet scris de mână: ZONĂ FĂRĂ FURRY.",
        ["Direct: tu ce crezi despre furries?"],
        [
          C("„Real men hate furries.”", [1, 3, 0], "Așa e! Repetă-o."),
          C("„Fiecare cu gusturile lui.”", [2, 0, 1], "Echilibrată. Mi-ar plăcea să fiu așa."),
          C("„Mie mi se par simpatici.”", [-6, 6, -4], "~Ochii lui Gydus se aprind în roșu. „Real men hate furries! Și tu ești pe lista mea.”", { flag: { laserActive: true, d3_laser: true }, sfx: 'laser' })
        ]],
      ["Gydus respiră adânc, cu mâinile în buzunare.",
        [() => getFlag(s, 'laserActive') ? "Nu... mai... vorbi. Azi." : "Am avut o secundă de neliniște. Trece.", "Spune-mi: te-a deranjat ceva?"],
        [
          C("„M-a deranjat să te văd așa supărat.”", [2, 0, 3], "Hmm. Nimeni nu mi-a zis asta."),
          C("„Nu. Mi s-a părut amuzant.”", [-2, 2, -1], "Amuzant. Pentru tine."),
          C("„Mi-a fost un pic frică.”", [1, -1, 2], "Fricile sunt ok. Dar nu de mine.")
        ]],
      ["Stau pe bancă fără să vorbească.",
        ["Am o rezervă de băuturi sub bancă. Fanta sau apă?"],
        [
          C("„Fanta, desigur.”", [1, 1, 1], "Fanta e viață. Vezi că e caldă."),
          C("„Apă.”", [1, 0, 1], "Apa e pentru oameni cu planuri."),
          C("„Ce ai tu, aia vreau.”", [1, 1, 2], "Eu iau Fanta. Împărțim.")
        ]],
      ["Gydus scoate o cârpă udă dintr-o pungă.",
        ["Peretele trebuie curățat. Tu cum te implici?"],
        [
          C("Freci stickerul cu el.", [1, 1, 3], "Mai tare! Se dezlipește."),
          C("Desenezi cu cretă un urs pe perete.", [0, 3, 1], "Un urs. Mmm. Mascota noastră. Îmi place."),
          C("Păzești cu mătura în mână.", [0, 2, 1], "Paznic de elită. Respect.")
        ]],
      ["Un fluier subțire se aude de la etajul 2.",
        ["Aia e doamna Veta. Își strigă pisica. Înseamnă că e ora 19:30.", "Care nume e cel mai bun pentru o pisică: Pufi, Tovarășa sau Mița Lenin?"],
        [
          C("„Pufi.”", [1, 0, 1], "Pufi e prea drăguț pentru Heteș Bloc. Dar bine."),
          C("„Tovarășa.”", [0, 2, 1], "Tovarășa! Respect pentru stilul tău."),
          C("„Mița Lenin.”", [0, 4, 2], "Mița Lenin! Nume istoric. Aplauze.")
        ]],
      ["Seara. Gydus își ia rucsacul.",
        ["Azi am fost nervos. Dar tu ai rămas."],
        [
          C("„Am rămas pentru că vreau.”", [2, 1, 3], "Pentru asta o să-ți fiu dator."),
          C("„Am rămas din curiozitate.”", [0, 1, 1], "Curiozitate. Merge și așa."),
          C("„Aproape am plecat.”", [-2, 0, -1], "Cinstit. Apreciez cinstea, nu și momentul.")
        ]]
    ]);

    // ==================== ZIUA 4 — PHONK ====================
    day(4, [
      ["Ziua 4 — Gydus nu e pe bancă. E pe asfalt, lângă o boxă mică.",
        [() => getFlag(s, 'd3_laser') ? "Azi nu e laser. Azi e ritm." : "Azi nu se vorbește. Azi se dansează. Phonk.", "Intri în cerc?"],
        [
          C("„Intru.”", [1, 2, 2], "Așa da. Fă loc, boxă!"),
          C("„Nu știu să dansez.”", [-1, -1, 0], "Nimeni nu știe. Se vede doar cine îndrăznește."),
          C("„Doar dacă pui melodia mea preferată.”", [0, 3, 1], "Cerem și condiții. Rar la un prim dans.")
        ]],
      ["Gydus îți arată un pas cu piciorul stâng.",
        ["Pasul unu: legănatul. Pasul doi: privirea de mogger."],
        [
          C("Îl imiți exact.", [1, 2, 2], "Bun! Ai ureche și picior."),
          C("Te încurci și râzi.", [0, 1, 2], "Hahaha. Râsul e jumătate din dans."),
          C("Faci un pas al tău.", [-1, 4, 1], "Ăla e un pas nou. Îl botezăm.")
        ]],
      ["Boxa face o pauză. Se aude doar vântul.",
        ["Spune-mi trei lucruri peak despre mine. Nu minți."],
        [
          C("„Ești loial, ai stil și ai ochi laser.”", [1, 2, 1], "Trei din trei. Nu mint."),
          C("„Ești amuzant... când nu ești supărat.”", [1, 1, 2], "Asta mă pune pe gânduri."),
          C("„Nu am cum să aleg doar trei.”", [1, 3, 3], "Mersi mi se spune! Rămâi aici până le spui pe toate.")
        ]],
      ["Un băiețel trece pe bicicletă și frânează brusc.",
        ["Ăsta e Mihăiță, fanul meu. Îl întreb ce părere are despre tine."],
        [
          C("„Mihăiță, ce zici de mine?”", [1, 1, 2], "Mihăiță zice: „E ok, dar nu știe Brawl Stars.” Mă tem că are dreptate."),
          C("Îi faci semn să fie discret.", [0, 2, 1], "Mihăiță a înțeles. E agent dublu."),
          C("„Mihăiță, vrei o ciocolată?”", [1, 0, 3], "Mită! Interesantă tehnică.")
        ]],
      ["Gydus își scoate telefonul.",
        ["Hai să schimbăm numere. Ca să știu pe cine caut când dispari."],
        [
          C("Îi dai numărul.", [1, 1, 2], "Salvat. Fără stickere cu Boykisser, te rog."),
          C("„Dă-mi mai întâi Discordul.”", [0, 2, 1], "Respect pentru metoda de securitate."),
          C("„Preferăm să ne vedem pe bancă.”", [0, 1, 0], "Retro. Îmi place.")
        ]],
      ["Gydus îți arată ecranul: trofeele din Brawl Stars.",
        ["Șase mii de trofee. Asta e sudoare, nu noroc."],
        [
          C("„Șase mii?”", [1, 1, 2], "Doar dedicat."),
          C("„Pun pariu că te bat.”", [-1, 3, 1], "Să vedem. Ai o zi."),
          C("„Ce sunt trofeele?”", [-1, -1, 0], "Hmm. Începem de jos.")
        ]],
      ["Ultima rază de soare dispare după bloc.",
        ["Ce visezi să faci peste zece ani?"],
        [
          C("„Să fiu liberă și să am timp pentru tot.”", [1, 1, 1], "Liberă. Cuvântul ăsta e greu."),
          C("„Să am propriul meu bloc.”", [0, 3, 1], "Propriul bloc. Mogger de la bun început."),
          C("„Nu știu, dar sper să fii și tu pe acolo.”", [1, 2, 3], "Hmm. Asta... nu mă așteptam.")
        ]]
    ]);

    // ==================== ZIUA 5 — GAME DEV ====================
    day(5, [
      ["Ziua 5 — Gydus ține un laptop vechi pe genunchi.",
        ["Fac un joc. Nu l-a văzut nimeni. Ești prima."],
        [
          C("„Arată-mi!”", [1, 1, 2], "Atunci stai aproape. Nu respira prea tare pe tastatură."),
          C("„Promit că nu râd.”", [1, 0, 2], "Promisiunile se testează."),
          C("„Câte bug-uri are?”", [0, 2, 0], "Prea multe. Dar îți arăt doar pe cele frumoase.")
        ]],
      ["Pe ecran: un personaj pixelat într-o jachetă roșie.",
        ["Nu are nume. Îi pui tu unul."],
        [
          C("„Hetes Junior.”", [1, 2, 1], "Hetes Junior. Fain, dar e un pic mare.", { flag: { nume_joc: 'hetes' } }),
          C("„Gydușor.”", [0, 3, 2], "Gydușor?! . Merge.", { flag: { nume_joc: 'gydusor' } }),
          C("„Soldatul Aurei.”", [1, 3, 1], "Soldatul Aurei. Aici, sunt convins.", { flag: { nume_joc: 'soldat' } })
        ]],
      ["Jocul se blochează. Un ecran alb apare.",
        ["Bug. Mereu bug. Ce faci?"],
        [
          C("Citești mesajul din consolă.", [2, 1, 2], "Așa face un dev adevărat."),
          C("Îl resetezi de la capăt.", [0, 0, 1], "Merge și asta. Mai prostește."),
          C("„E feature, nu bug.”", [0, 4, 1], "Hahaha. Cea mai periculoasă propoziție din game dev.")
        ]],
      ["Gydus deschide meniul de setări.",
        ["Dificultate: Ușor, Mediu sau Heteș Hard?"],
        [
          C("„Ușor. Vreau să ajung la final.”", [1, -1, 1], "Finalul nu e peak dacă nu doare."),
          C("„Mediu.”", [1, 1, 1], "Cuminte."),
          C("„Heteș Hard.”", [-1, 4, 2], "Sigma. Îmi place.")
        ]],
      ["Apare ecranul de game over.",
        ["Ce scriem pe game over? Trebuie să doară puțin."],
        [
          C("„Ai pierdut aura.”", [0, 3, 1], "Brutal. Îl pun."),
          C("„Câinele latră, tu pleci.”", [0, 2, 2], "Ha! Cu tema blocului. Aprobat."),
          C("„Mai încearcă, campionule.”", [2, 0, 2], "Prea blând pentru mine, dar bun.")
        ]],
      ["Gydus pune pe pauză jocul și îți arată o listă de melodii.",
        ["Ce muzică în meniu: phonk, sintetizator retro sau liniște?"],
        [
          C("„Phonk, ca de obicei.”", [1, 2, 1], "Normal."),
          C("„Sintetizator retro.”", [1, 3, 2], "Hmm. Retro. Îmi aduce aminte de cartușe."),
          C("„Liniște.”", [0, 0, 1], "Liniște într-un joc. Curajos.")
        ]],
      ["Gydus închide laptopul cu grijă.",
        ["Te pun în credits? Dar trebuie să alegi funcția."],
        [
          C("„Tester oficial.”", [1, 1, 2], "Tester oficial. Plătit în ciocolată."),
          C("„Director de aură.”", [0, 4, 1], "Director de aură. Asta nu era în plan, dar merge."),
          C("„Consilier de vibe.”", [1, 2, 3], "Consilier de vibe. Funcție necesară, sincer.")
        ]]
    ]);

    // ==================== ZIUA 6 — CAIETUL DE DESEN ====================
    day(6, [
      ["Ziua 6 — Gydus ține un caiet cu coperțile zgâriate.",
        [() => hasMemory(s, 'adus_caiet') ? "Ai spus că ai un caiet de desen. Azi vorbim despre artă." : "Desenez când nu pot dormi. Nu l-am arătat nimănui.", "Vrei să te uiți?"],
        [
          C("„Da, te rog.”", [1, 1, 2], "Pagina cu mărul e proastă. Sari peste ea."),
          C("„Dacă nu te rușinezi.”", [0, 2, 1], "Eu? Să mă rușinez? Niciodată. Doar puțin."),
          C("„Mai întâi arată-mi cum ții creionul.”", [0, 2, 1], "Ca pe o sabie. Ia uite.")
        ]],
      ["Gydus deschide o pagină cu schițe de personaje.",
        ["Care schiță ți se pare cea mai reușită?"],
        [
          C("Blocul cu ochi laser.", [0, 4, 1], "Blocul laser! A fost un moment de inspirație."),
          C("Bobi, câinele de pază.", [1, 1, 2], "Bobi iese bine mereu. E fotogenic."),
          C("Autoportretul lui Gydus.", [1, 1, 3], "Autoportretul... nu e gata. Dar mersi.")
        ]],
      ["Gydus îți întinde un creion.",
        ["Desenează ceva în colțul paginii. Fără să te gândești."],
        [
          C("O stea cu cinci colțuri.", [1, 2, 1], "O stea. Roșie? Aș zice că da."),
          C("Un pisoi mic.", [1, 1, 2], "Un pisoi! Vei întâlni Pufi curând."),
          C("Un smiley furios.", [0, 3, 1], "Un smiley furios! Ăsta sunt eu dimineața.")
        ]],
      ["Gydus se uită lung la desenul tău, fără să clipească.",
        ["Acum fii sinceră: desenul meu cu Bobi, ce notă îi dai?"],
        [
          C("„Zece! E perfect.”", [1, 0, 1], "Zece? Mă flatezi... dar îți cred pe jumătate."),
          C("„Opt. Urechile sunt cam strâmbe.”", [2, 1, 3], "Opt. Cinstit. Nu mă supăr."),
          C("„Patru. Părea mai degrabă o pisică.”", [-2, 2, -1], "Pisică?! O să-i spun lui Bobi.")
        ]],
      ["Gydus întoarce pagina la o schiță mare, mototolită.",
        ["Am desenat Heteș Bloc de treizeci de ori. Niciodată bine. De ce crezi?"],
        [
          C("„Pentru că e mai mult decât un bloc.”", [1, 2, 3], "Exact. Nu poți desena un loc care e și acasă."),
          C("„Pentru că îl privești prea de aproape.”", [1, 1, 2], "Prea de aproape. Aș putea încerca de pe acoperiș."),
          C("„Pentru că îți place să te chinui.”", [-1, 3, 0], "Ha! Poate. Dar chinul e parte din stil.")
        ]],
      ["Pe o pagină goală, Gydus își ascute creionul.",
        ["Acum te desenez eu. Cum vrei să apari?"],
        [
          C("„Serioasă, ca într-un afiș.”", [1, 3, 1], "Afiș, deci. O să-ți fac fundal roșu."),
          C("„Zâmbind.”", [1, 1, 3], "Zâmbitul e greu de desenat. Dar încerc."),
          C("„Cu ochi laser, ca tine.”", [-1, 4, 1], "Ochi laser. Dacă te enervezi, o să-i vopsesc roșu.")
        ]],
      ["Gydus rupe o pagină și ți-o întinde.",
        ["Păstrează-o. Dar să nu o arăți nimănui."],
        [
          C("O pui lângă inimă.", [1, 1, 3], "Aoleu. Nu trebuia să o iei așa în serios.", { memory: 'desen_primit' }),
          C("O pui în buzunar.", [1, 0, 1], "Buzunarul e ok. Nu o șifona.", { memory: 'desen_primit' }),
          C("„Doar dacă îmi faci și o copie.”", [0, 3, 1], "Copie? Ce, ești colecționar? Bine, o fac.")
        ]]
    ]);

    // ==================== ZIUA 7 — DUELUL ====================
    day(7, [
      ["Ziua 7 — Două telefoane, o bancă, zero pace.",
        ["Duel 1v1 la Brawl Stars. Cine pierde duce gunoiul."],
        [
          C("„Accept!”", [0, 3, 1], "Așa da. Nu te mai întorc din drum."),
          C("„Doar dacă aleg eu modul.”", [0, 2, 1], "Negociezi? Bine. Aleg eu modul."),
          C("„O să plângi când pierzi.”", [-1, 4, 0], "Mă enervez. Dar mă și entuziasmez.")
        ]],
      ["Pe ecran: selecția brawlerilor.",
        ["Alege-ți luptătorul. Nu ai voie să-l schimbi."],
        [
          C("Alegi un tanc.", [1, 1, 1], "Tanc. Plan sigur."),
          C("Alegi un tunar de la distanță.", [0, 2, 1], "Tunar. Îți place să fii în siguranță."),
          C("Alegi un asasin.", [-1, 3, 1], "Asasin. Cu mine nu merge, dar încearcă.")
        ]],
      ["Meciul începe. Degetele zboară pe ecran.",
        ["Strategie: atac frontal sau ambuscadă?"],
        [
          C("Atac frontal.", [-1, 3, 1], "Cu pieptul înainte! Pentru patrie!"),
          C("Ambuscadă din spatele unui tufiș.", [1, 2, 1], "Tufișul e al meu. Dar bine."),
          C("Aștepți să greșească el primul.", [2, 0, 1], "Răbdare. Tipic celor care nu pierd des.")
        ]],
      ["Gydus mormăie în timp ce joacă.",
        ["Eu nu vorbesc urât când joc. Tu, în schimb, poți."],
        [
          C("„Ai mâini de lemn, Gydus!”", [-2, 3, 0], "Lemn?! O să-ți arăt ce înseamnă lemn."),
          C("„Frumos joci. Aproape ca mine.”", [0, 3, 1], "Aproape. Aproape ca tine. Văd."),
          C("Taci și te concentrezi.", [1, 1, 1], "Mmm. Tăcerea ta mă neliniștește.")
        ]],
      ["Scorul e egal. O singură rundă rămâne.",
        ["Ultima rundă. Hai să facem un pariu: ce primește câștigătorul?"],
        [
          C("„O cină la chioșc.”", [1, 1, 2], "O cină! Ce mogger."),
          C("„Un secret de-al celuilalt.”", [0, 3, 3], "Un secret? Hmm. Tare."),
          C("„Dreptul de a alege melodia pe bancă.”", [1, 2, 1], "Dictatură muzicală. Interesant.")
        ]],
      ["Runda se decide în ultimele secunde.",
        [() => s.state.aura >= 65 ? "Ai câștigat. Nu pot să cred." : "Am câștigat eu. Dar a fost la limită.", "Cum reacționezi?"],
        [
          C("„Revanșa! Acum!”", [-1, 3, 1], "Revanșa e legală. Dar mai întâi, respiră."),
          C("„Respect. Joci bine.”", [2, 1, 2], "Mersi mi se spune! Nici tu nu ești rea."),
          C("„Acum cine duce gunoiul?”", [0, 2, 1], "Hmm. Cine pierde, evident.")
        ]],
      ["Se lasă liniștea după joc.",
        ["Dacă încrederea mea o să fie suficientă, mâine ai o surpriză.", "Nu spun mai mult."],
        [
          C("„Mă bucur de surpriză.”", [1, 1, 2], "Bine. Ai curaj să aștepți."),
          C("„Vreau să știu acum.”", [-1, 1, 0], "Nu. Răbdare. Ți-am dat deja pariuri."),
          C("„Orice ar fi, vin.”", [1, 2, 3], "Asta e atitudinea.")
        ]]
    ]);

    // ==================== ZIUA 8 — INVITAȚIA ====================
    day(8, [
      [loc("Ziua 8 — Gydus te așteaptă la ușa scării, nu pe bancă.", "Ziua 8 — Gydus te așteaptă cu ușa apartamentului deschisă."),
        [loc("Azi nu e o zi obișnuită. Încă nu te invit înăuntru, dar sunt aproape.", "Hai. Intră. Ți-am zis că mă gândesc, și m-am gândit."), "Ești pregătită?"],
        [
          C("„Sunt emoționată.”", [1, 0, 2], "Și eu. Doar că eu nu spun asta tare."),
          C("„Sunt gata.”", [1, 2, 2], "Încrezută. Mmm. Așa te vreau."),
          C("„Nu te grăbi din cauza mea.”", [2, 0, 3], "Mersi mi se spune! Rar mi-a zis cineva așa.")
        ]],
      ["Gydus aduce o pungă caldă de la shaormeria din colț.",
        ["Shaorma lui Costel, să nu o ratezi. Cu sau fără ceapă?"],
        [
          C("„Cu ceapă!”", [0, 2, 1], "Curajoasă. Dar să nu mă săruți după."),
          C("„Fără. Am planuri.”", [1, 1, 1], "Planuri. Aha. Cu mine?"),
          C("„Cum o iei tu.”", [1, 0, 2], "Eu o iau complet: cu tot.")
        ]],
      ["Gydus se uită gânditor la lipie.",
        ["Dacă mămăliga ar fi persoană, ar fi ca mine: simplă, dar îți ține de cald. Cu brânză sau cu smântână?"],
        [
          C("„Cu brânză.”", [1, 1, 1], "Alegere de om sigur pe el."),
          C("„Cu smântână.”", [1, 1, 2], "Smântână. Delicată. Fain."),
          C("„Amândouă, bineînțeles.”", [0, 3, 2], "Amândouă! Ești o revoluționară.")
        ]],
      ["Un strop de sos de usturoi aterizează pe jacheta lui Gydus.",
        ["Sosul de usturoi nu iartă nimic. Cum procedezi?"],
        [
          C("Îi dai un șervețel.", [1, 1, 3], "Șervețel. Salvator, mersi."),
          C("Râzi înainte să-l ajuți.", [-1, 2, 1], "Râzi?! După ce ți-am adus mâncare?"),
          C("Ștergi pata cu degetul și o guști.", [-1, 4, 1], "Ai gustat sosul de pe jacheta mea. Nu știu ce să zic.")
        ]],
      ["Gydus caută mărunțiș prin buzunare.",
        ["Cine plătește partea de desert? Spune sincer."],
        [
          C("„Eu, ca să mă revanșez.”", [1, 1, 3], "Corect. Pe tine te las."),
          C("„Împărțim.”", [1, 1, 2], "Egali. Frumos."),
          C("„Tu ai zis că mă inviți.”", [-1, 2, 0], "Am zis că te invit la bloc, nu la desert.")
        ]],
      ["Un covrig cald stă între voi pe bancă.",
        ["Ultimul covrig. Cine îl primește: cel flămând sau cel politicos?"],
        [
          C("Îl rupi în două.", [1, 1, 3], "Jumătate-jumătate. Corect."),
          C("Îl lași pentru el.", [1, 0, 3], "Oof. Sunt impresionat. Dar îl împart."),
          C("Îl iei rapid.", [-2, 3, 0], "Hei! Ai luat covrigul meu! Admir curajul.")
        ]],
      ["Gydus strânge pungile și le aruncă la coș.",
        [loc("Mâine poate te las înăuntru. Depinde de ce văd la tine în zilele astea.", "Am încredere în tine. E rar. Să nu strici."), "Gândește-te bine la ce îmi răspunzi."],
        [
          C("„O să fiu atentă.”", [1, 0, 2], "Bine. Atenția e de aur."),
          C("„Nu mă tem de teste.”", [0, 3, 1], "Nu e test. E o regulă."),
          C("„Mersi că ai încredere.”", [2, 1, 3], "Mersi mi se spune! Nu face din asta o poveste.")
        ]]
    ]);

    // ==================== ZIUA 9 — CAMERA LUI ====================
    day(9, [
      [loc("Ziua 9 — Gydus îți povestește despre camera lui, de pe bancă.", "Ziua 9 — Gydus deschide ușa camerei lui. Pe perete: un steag CCCP."),
        ["Camera mea e un muzeu mic. Fiecare lucru are o poveste.", "Despre ce vrei să-ți povestesc mai întâi?"],
        [
          C("„Despre steagul CCCP.”", [1, 3, 1], "O moștenire de la bunicul. Nu-l pun la spălat niciodată."),
          C("„Despre pin-urile Brawl Stars.”", [1, 1, 2], "Pin-urile sunt viața mea. Dar le arăt pe rând."),
          C("„Despre veioza aia ciudată.”", [0, 2, 2], "Veioza? O are din '98. Încă merge. Încă.")
        ]],
      ["Pe raft stau zeci de pin-uri colorate.",
        ["Care crezi că e preferatul meu?"],
        [
          C("Cel cu craniul.", [0, 3, 1], "Craniul! Aproape. E al doilea."),
          C("Cel cu inimioara.", [1, 0, 3], "Inimioara? Ăsta mi l-a dat Mihăiță. Nu rade."),
          C("Cel cu ochii laser.", [1, 3, 1], "Ochii laser! Bingo. Ești bună.")
        ]],
      ["Un vinil vechi stă sprijinit de perete.",
        ["Nu are copertă. Am rămas cu el de la un vecin. Ce titlu ai scrie pe copertă?"],
        [
          C("„Phonk pentru oameni liniștiți.”", [1, 2, 2], "Ha! Oamenii liniștiți nu ascultă phonk. Dar OK."),
          C("„Muzica blocului.”", [1, 2, 2], "Muzica blocului. Se vinde."),
          C("„Nimic. Las goală coperta.”", [0, 1, 1], "Coperta goală. Misterios.")
        ]],
      ["Gydus îți arată un sertar încuiat cu un lacăt mic.",
        ["Aici țin lucrurile secrete. Ghicește ce e înăuntru."],
        [
          C("„Bancnote vechi.”", [0, 1, 1], "Prea materialistă."),
          C("„Poze cu oameni dragi.”", [1, 1, 3], "Aproape. Una cu bunicul. Una cu Bobi."),
          C("„Ciocolate ascunse.”", [1, 2, 1], "Ciocolate și șosete găurite. Foarte bine.")
        ]],
      ["Gydus se uită pe fereastră, la curtea blocului.",
        ["De aici văd tot: banca, chioșcul, balconul Vetei. Mă simt ca într-un turn de control.", "Tu ce ai vedea de aici?"],
        [
          C("„Un loc ca acasă.”", [1, 1, 3], "Acasă. Mi-e greu să-ți spun cât de mult contează."),
          C("„Un loc de supravegheat.”", [0, 3, 1], "Supraveghere. Așa o să-i spun de acum: turnul de control."),
          C("„Un loc prea mic pentru visele tale.”", [1, 1, 2], "Prea mic. Hmm. Dar al meu.")
        ]],
      ["Gydus aprinde veioza veche. O lumină galbenă umple camera.",
        ["Lumina asta e din '98. Dacă o sting, e noapte. Dacă o las, e zi. Ce preferi?"],
        [
          C("„Lasă-o aprinsă.”", [1, 1, 2], "Lasă-o. Zi, deci."),
          C("„Stinge-o.”", [0, 2, 2], "Noapte. Mogger."),
          C("„Las-o pe jumătate, să fie seară.”", [1, 2, 3], "Seară! Ești poetă fără să-ți dai seama.")
        ]],
      [loc("Gydus se așază pe bancă, cu privirea în pământ.", "Gydus se așază pe marginea patului, cu privirea în pământ."),
        ["Ce ai schimba la camera mea, dacă ai putea schimba doar un lucru?"],
        [
          C("„Perdeaua. E prea închisă.”", [1, 1, 2], "Perdeaua o schimb mâine. Poate."),
          C("„Nimic. E perfectă așa.”", [1, 1, 3], "Mersi mi se spune! Nu-mi vine să cred."),
          C("„Aș mai pune un fotoliu.”", [1, 1, 2], "Pentru tine? Hmm. Poate.")
        ]]
    ]);

    // ==================== ZIUA 10 — PLOAIA ====================
    day(10, [
      ["Ziua 10 — Cer cenușiu. Prima picătură cade pe bancă.",
        ["Se pare că plouă. Ai adus umbrelă?"],
        [
          C("„Da, o împart cu tine.”", [1, 1, 3], "Împărțim. Dar eu o țin."),
          C("„Nu. Mă bucur de ploaie.”", [0, 3, 1], "Respect. Dar te îmbolnăvești."),
          C("„Nu, dar am gluga.”", [1, 1, 1], "Gluga e ok. Rezolvă și atitudinea.")
        ]],
      ["Plouă tare. Gydus își trage gluga pe cap.",
        ["Fugim sub copertina de la scară sau rămânem aici?"],
        [
          C("„Fugim!”", [1, 2, 2], "Pe trei: unu, doi..."),
          C("„Rămânem. Ploaia e peak.”", [-1, 4, 1], "Ce sigma! Mă bucur."),
          C("„Tu alege.”", [1, 0, 2], "Dacă tu zici așa, fugim.")
        ]],
      ["Un tunet zguduie geamurile blocului.",
        ["Mie nu-mi e frică de tunete. Doar că... le respect.", "Tu ce simți?"],
        [
          C("„Mie îmi e puțin frică.”", [1, -1, 3], "Rămâi lângă mine. Respectăm tunetul împreună."),
          C("„Mie îmi place. E ca un phonk de cer.”", [0, 3, 2], "Phonk de cer. Wow."),
          C("„Nu simt nimic.”", [0, 2, 0], "Ești de piatră. Sau de oțel.")
        ]],
      ["Se stinge lumina în tot blocul. Doar ploaia se mai aude.",
        ["Pană de curent. Ce facem?"],
        [
          C("„Aprindem lanterna de la telefon.”", [1, 0, 1], "Practică. Plictisitor, dar practică."),
          C("„Ne spunem povești.”", [1, 2, 3], "Povești! Ai idei bune."),
          C("„Ne uităm pe geam.”", [0, 4, 1], "Interesant. Vrei doar să vezi intunericul?")
        ]],
      ["Gydus aprinde o lumânare dintr-un sertar.",
        ["Spune-mi o poveste adevărată din copilăria ta."],
        [
          C("Una amuzantă, cu o ghidușie.", [1, 2, 2], "Ha! Aș fi vrut să fiu acolo."),
          C("Una tristă, cu o despărțire.", [1, 0, 3], "Mersi că mi-ai spus-o. Mă doare și pe mine un pic."),
          C("Una cu o pisică pe care ai pierdut-o.", [1, 1, 3], "Pisici. Pisici dispar în toate poveștile bune.")
        ]],
      ["Gydus ascultă atent, cu bărbia în palmă.",
        ["Acum e rândul meu. Când eram mic, am rămas blocat în lift o oră. Singur.", "Ce ai fi făcut tu?"],
        [
          C("„Aș fi cântat ca să nu-mi fie frică.”", [1, 2, 2], "Eu am numărat butoanele. Optzeci și patru de ori."),
          C("„Aș fi apăsat butonul de alarmă.”", [1, 1, 1], "Practică. Eu nu am avut curaj."),
          C("„Aș fi plâns.”", [1, 0, 3], "Și eu am plâns. Dar n-am zis nimănui.")
        ]],
      ["Ploaia se oprește. Se aude doar apa din burlane.",
        ["Hai să sărim în bălți. Cine ajunge mai departe?"],
        [
          C("Sari prima.", [-1, 3, 2], "Hei! Ai trișat. Dar a fost spectaculos."),
          C("Îl împingi încet spre baltă.", [-1, 2, 1], "Pantofii mei!"),
          C("Mergi încet pe lângă baltă.", [1, 0, 1], "Prea sigură. Uneori e nevoie de nebunie.")
        ]]
    ]);

    // ==================== ZIUA 11 — RĂZBOIUL ====================
    day(11, [
      ["Ziua 11 — Gydus desfășoară o hartă desenată pe spatele unui afiș.",
        ["Harta războiului cu Armata Boykisser. Sunt trei fronturi.", "Pe care front te trimit?"],
        [
          C("„Frontul de la scară.”", [1, 1, 2], "Scara e vitală. Fără ea, blocul cade."),
          C("„Frontul de la chioșc.”", [1, 2, 1], "Chioșcul! Acolo se hotărăște moralul trupelor."),
          C("„Frontul de la parcare.”", [0, 3, 1], "Parcarea. Acolo l-am învins pe Maior.")
        ]],
      ["Gydus lovește harta cu un băț.",
        ["Maiorul Boykisser a atacat prin parcare săptămâna trecută. L-am învins cu un ghiozdan.", "Ce armă alegi pentru bătălia următoare?"],
        [
          C("„Un ghiozdan plin de caiete.”", [1, 1, 2], "Caiete. Grele, dar eficiente."),
          C("„O minge de fotbal.”", [0, 3, 1], "Mingea! Rapidă, imprevizibilă. Îmi place."),
          C("„Un sul de hârtie igienică.”", [0, 4, 1], "Hârtie igienică! Armă psihologică. Tare.")
        ]],
      ["Gydus se îndreaptă ca un general.",
        ["Mareșalul Boykisser e mai periculos. Poartă un halat roșu și un tun de stickere.", "Cum îl învingi?"],
        [
          C("„Negociez cu el.”", [1, 0, 2], "Negocieri. Diplomată. Dar el nu citește tratate."),
          C("„Îl atac prin surprindere.”", [-1, 3, 1], "Surpriza e arma săracului. Dar a eroilor."),
          C("„Îi dau un sticker cu un urs.”", [0, 3, 2], "Sticker cu urs! Un atac de contra-propagandă. Genial.")
        ]],
      ["Gydus coboară vocea.",
        ["Se zice că Iazov ne privește de pe un acoperiș. Nu e adevărat. Sper."],
        [
          C("„Iazov e doar un mit.”", [1, 1, 1], "Mit sau nu, nu-l provoca."),
          C("„Aduc un binoclu.”", [0, 3, 1], "Binoclu! Hai să-l prindem."),
          C("„Facem un plan de evacuare.”", [2, 0, 2], "Plan de evacuare. Înțeleaptă.")
        ]],
      ["Un om cu un sac pe umăr trece pe stradă.",
        ["Atenție! Spionaj! Ăla poate fi un Boykisser deghizat în gunoier."],
        [
          C("Îl urmărești de la distanță.", [0, 3, 1], "Agent secret! Dar nu da cu pantofii de bordură."),
          C("„E doar un gunoier, Gydus.”", [1, 0, 1], "Mă rog. Dar sacul lui era suspect."),
          C("Îi arunci un covrig, să vezi cum reacționează.", [-1, 4, 1], "Covrig-ul e testul final. A zâmbit. Nu e Boykisser.")
        ]],
      ["Gydus se urcă pe bancă, cu o crenguță ca stindard.",
        ["Cine este pentru Heteș Bloc? Cine jură loialitate?"],
        [
          C("Ridici mâna dreaptă, solemn.", [1, 2, 2], "Jurământ acceptat. Ești recrutată."),
          C("Ridici ambele mâini și strigi.", [-1, 4, 1], "Strigătul de luptă! Veți fi auzită până la Veta."),
          C("„Eu jur doar dacă primesc o medalie.”", [0, 2, 0], "Medalie? Hmm. O să-ți fac una din capac de sticlă.")
        ]],
      ["Gydus lasă crenguța jos și respiră ușurat.",
        ["Războiul e lung. Dar cel puțin nu mai sunt singur în el."],
        [
          C("„Nu ești singur.”", [1, 1, 3], "Mersi mi se spune! Pe bune."),
          C("„Eu sunt doar în prima linie.”", [0, 3, 1], "Prima linie. Respect."),
          C("„Să-ți facem și tu un tun de stickere.”", [1, 2, 2], "Tun de stickere! Acum vorbim.")
        ]]
    ]);

    // ==================== ZIUA 12 — TELEFOANE ====================
    day(12, [
      ["Ziua 12 — Gydus nu-și mai ridică ochii din telefon.",
        ["Am optzeci și șapte de notificări. Nu mă pot opri."],
        [
          C("Îi iei telefonul din mână.", [-2, 2, 0], "Hei! Dă-l înapoi. Dar... mersi."),
          C("„Hai să le citim împreună.”", [1, 1, 2], "Împreună e mai amuzant."),
          C("„Uită-te la mine o secundă.”", [1, 1, 3], "O secundă. Două. Bine, trei.")
        ]],
      ["Gydus îți arată un meme cu un urs care merge.",
        ["Câinele latră, ursul merge! Cum ți se pare?"],
        [
          C("Râzi cu poftă.", [1, 2, 2], "Râsul tău e tare. Îmi place."),
          C("„Nu e prea bun.”", [-1, 1, -1], "Nu e bun?! E capodoperă."),
          C("„Fac eu unul mai bun.”", [0, 3, 1], "Provocare acceptată. Îl vreau mâine.")
        ]],
      ["Ți-a sunat telefonul.",
        ["Cine e? Dacă e secret, nu răspunde."],
        [
          C("„E mama. Întreabă dacă am mâncat.”", [1, 0, 3], "Mamele întreabă mereu. E semn de dragoste."),
          C("„E o prietenă. Vrea bârfă.”", [0, 2, 1], "Nu trebuie să afle nimic."),
          C("„E un număr necunoscut.”", [0, 1, 0], "Atunci nu răspunde. Poate e Boykisser.")
        ]],
      ["Gydus tastează un mesaj și îl șterge.",
        ["Eu scriu mesaje și le șterg. Ție ți se întâmplă?"],
        [
          C("„Mereu. Nu mă mulțumește niciodată.”", [1, 0, 3], "Deci suntem la fel."),
          C("„Niciodată. Trimit și gata.”", [0, 3, 1], "Curajoasă. Dar uneori ar trebui să te gândești."),
          C("„Depinde pe cine scriu.”", [1, 1, 2], "Cine e persoana pentru care ștergi cel mai mult?")
        ]],
      ["Gydus îți arată o fotografie mai întunecată.",
        ["Am fotografiat blocul la apus. Merită postată?"],
        [
          C("„Da, e frumoasă.”", [1, 1, 3], "Atunci o postez. Cu un titlu: «Acasă»."),
          C("„Nu. E prea personală.”", [1, 0, 2], "Personală... Bine. O păstrez doar pentru mine."),
          C("„Doar cu un filtru retro.”", [0, 3, 1], "Retro! Aprobat.")
        ]],
      ["Gydus își închide telefonul brusc.",
        ["Văd că ai citit mesajul meu și n-ai răspuns. Nu că mă supără."],
        [
          C("„Îmi pare rău. Eram ocupată.”", [2, 0, 3], "Ocupată. Aha. Acceptat."),
          C("„Nu răspund imediat la nimeni.”", [-1, 1, 0], "Nimeni nu e eu."),
          C("„Mi-a fost jenă să răspund.”", [1, 1, 3], "Jenă? De mine? Ești amuzantă.")
        ]],
      ["Gydus își pune telefonul în buzunar.",
        ["Mâine lăsăm telefoanele acasă. Doar noi și cartierul."],
        [
          C("„Perfect.”", [1, 1, 2], "Perfect. Fără notificări, fără stres."),
          C("„Nu pot trăi fără telefon.”", [-1, 0, 0], "Atunci o să te învăț. Încet."),
          C("„Sigur, dar mă gândesc la tine.”", [1, 1, 3], "La mine? Ah. Mersi mi se spune!")
        ]]
    ]);

    // ==================== ZIUA 13 — GELOZIA ====================
    day(13, [
      ["Ziua 13 — Un băiat înalt, în trening, se apropie de voi.",
        ["Ăsta e Astro Hetes. Prieten vechi. Mai mult sau mai puțin."],
        [
          C("„Salut, eu sunt...”", [1, 1, 2], "Astro, ea e o prietenă. Gata cu prezentările."),
          C("Rămâi un pas în spate.", [0, 0, 1], "Nu mușcă. Dar latră puțin."),
          C("Îl privești cu suspiciune.", [0, 3, 1], "Așa mă uit și eu la toată lumea. Te înțeleg.")
        ]],
      ["Astro Hetes zâmbește strâmb.",
        ["~Astro Hetes: „Deci tu ești fata despre care tot vorbește?”", "Nu vorbesc tot timpul! Doar... des."],
        [
          C("„Sper că vorbește frumos.”", [1, 2, 2], "~Astro Hetes: „Doar lucruri bune. Și puțin despre Brawl Stars.”"),
          C("„Probabil exagerează.”", [0, 1, 1], "~Astro Hetes: „Nu exagerează. Serios.”"),
          C("„Mă bucur să te cunosc.”", [1, 1, 2], "~Astro Hetes: „Și eu. Să nu-l superi, că are ochi laser.”")
        ]],
      ["Astro îi dă un cot lui Gydus.",
        ["~Astro Hetes: „Hai la o partidă. Voi doi contra mea.”"],
        [
          C("„Accept! Hai!”", [0, 3, 2], "Alături de mine. Hai să-l zdrobim."),
          C("„Nu, vă las pe voi doi.”", [1, 0, 1], "Nu fugi. E doar un joc."),
          C("„Gydus decide.”", [1, 1, 2], "Eu decid că joci. Hai.")
        ]],
      ["Partida se încinge. Astro râde tare.",
        ["Astro mă lasă de obicei să câștig. Dar azi te lasă pe tine. Nu înțeleg.", "Ce crezi?"],
        [
          C("„Poate vrea să mă impresioneze.”", [0, 2, 1], "Mmm. Să nu te impresionezi prea tare."),
          C("„Probabil îi place de tine, nu de mine.”", [1, 1, 2], "De mine? Nu cred."),
          C("„Nu mă interesează.”", [0, 1, 0], "Bine. Să jucăm.")
        ]],
      ["Astro pleacă, cu mâinile ridicate, ca și cum ar ceda.",
        ["A plecat. În sfârșit.", "Mi-a fost frică să nu te fure de lângă mine."],
        [
          C("„Nu mă fură nimeni.”", [1, 2, 3], "Mersi. Rar aud asta."),
          C("„Ești gelos?” zâmbești.", [0, 3, 1], "Eu? Nu. Poate puțin."),
          C("Taci și îl privești.", [0, 1, 2], "Taci. Mă sperie și mă calmează deodată.")
        ]],
      ["Gydus își împletește degetele și se uită în pământ.",
        ["Trebuie să-ți spun ceva. Te plac. Nu știu dacă se vede."],
        [
          C("„Și eu te plac.”", [3, 2, 3], "Serios? Mersi mi se spune!", { memory: 'reciprocat' }),
          C("„Am nevoie de timp.”", [1, 0, 1], "Timp. Îl ai. Nu mă grăbesc."),
          C("„Mă bucur, dar suntem prieteni.”", [0, -1, 0], "Prieteni. Aha. E ok. Cred.")
        ]],
      ["Seara. Gydus își freacă gâtul, roșu la față.",
        [() => hasMemory(s, 'reciprocat') ? "Nu pot să cred că ai zis asta. Ne vedem mâine, da?" : "Dacă ai nevoie de timp, îl ai. Ne vedem mâine."],
        [
          C("„Pe mâine.”", [1, 1, 2], "Pe mâine. Să dormi bine."),
          C("„Ți-am zis ce simt, ai grijă de el.”", [1, 1, 3], "Voi avea grijă. Promit."),
          C("Pleci fără să spui nimic.", [-2, 0, -2], "A plecat. Hmm. OK.")
        ]]
    ]);

    // ==================== ZIUA 14 — ACOPERIȘUL ====================
    day(14, [
      ["Ziua 14 — Gydus te conduce spre scara de serviciu.",
        ["Azi îți arăt locul meu preferat din tot cartierul. Nu spune nimănui."],
        [
          C("„Promit.”", [1, 1, 3], "Atunci hai."),
          C("„Mă faci curioasă.”", [1, 2, 1], "Asta e ideea."),
          C("„E periculos?”", [0, -1, 1], "Puțin. Dar merită.")
        ]],
      ["Scara de metal scârțâie sub picioare.",
        ["Obligatoriu: urci fără să te uiți în jos. Tu de care ești?"],
        [
          C("„Mi-e frică de înălțime.”", [1, -1, 3], "Atunci te țin de mână. Dacă vrei."),
          C("„Nu mi-e frică de nimic.”", [-1, 3, 1], "Să vedem asta. Sus e vânt."),
          C("„Mă uit doar la tine.”", [1, 2, 2], "Atunci o să urc foarte încet.")
        ]],
      ["Acoperișul. Vânt, antene și un orizont roșiatic.",
        ["Bine ai venit pe acoperișul Heteș Bloc. Aici sunt rege."],
        [
          C("„Înclin capul, Maiestate.”", [0, 3, 2], "Ridică-te, supus fidel!"),
          C("„Rege sau paznic?”", [1, 1, 1], "Amândouă. Mai ales paznic."),
          C("„E mai frumos decât credeam.”", [1, 1, 3], "Mersi mi se spune! E foarte frumos în fiecare seară.")
        ]],
      ["Gydus întinde o pătură veche pe beton.",
        ["Aici vin când vreau să dispar de pe lume. Tu unde mergi când vrei asta?"],
        [
          C("„În camera mea, cu muzică.”", [1, 1, 2], "Muzica ne salvează pe toți."),
          C("„Într-o plimbare lungă.”", [1, 1, 2], "Plimbarea lungă. Și eu fac asta."),
          C("„Nu dispar. Mă confrunt.”", [0, 3, 1], "Curajoasă. Dar uneori dispariția e necesară.")
        ]],
      ["Stelele se aprind una câte una.",
        ["Alege o stea. Dacă o botezi, e a ta."],
        [
          C("O botezi «Bobi».", [1, 2, 2], "Bobi stea. Se potrivește."),
          C("O botezi «Aurora».", [1, 1, 2], "Aurora. E frumoasă. Ca tine."),
          C("O botezi «Gydus».", [0, 3, 3], "Eu? O stea?")
        ]],
      ["Gydus își țuguie buzele și se uită în gol.",
        ["Pot să-ți spun un secret? Mi-e frică că într-o zi blocul o să dispară și o să rămân fără nimic."],
        [
          C("„Eu voi fi acolo.”", [1, 1, 3], "Mersi. Nu știu cum să-ți răspund."),
          C("„Atunci facem alt bloc.”", [1, 3, 2], "Alt bloc! Heteș Bloc II. Îmi place."),
          C("„Blocurile nu dispar așa ușor.”", [1, 0, 1], "Poate ai dreptate. Dar mi-e frică.")
        ]],
      ["Vântul se potolește. Gydus își sprijină capul de perete.",
        ["Rămânem aici până răsare luna?"],
        [
          C("„Da. Rămânem.”", [1, 1, 3], "Mă bucur. E mai bine în doi."),
          C("„Mai bine coborâm, e frig.”", [1, 0, 1], "Frigul se rezolvă. Dar bine."),
          C("„Doar dacă îmi dai jacheta.”", [0, 3, 2], "Jacheta! Moștenire sovietică. Cu grijă.")
        ]]
    ]);

    // ==================== ZIUA 15 — ÎNCREDEREA ====================
    day(15, [
      ["Ziua 15 — Gydus e serios, fără glume.",
        ["Am o întrebare. Nu e despre phonk. Nu e despre Brawl Stars.", "Ești aici pentru mine sau pentru poveste?"],
        [
          C("„Pentru tine.”", [1, 1, 3], "Mersi mi se spune! Sper să fie adevărat."),
          C("„Pentru amândouă.”", [1, 2, 2], "Sinceră. Apreciez."),
          C("„Nu știu încă.”", [-1, 0, 0], "Cinstit. Dar nu e ce speram.")
        ]],
      ["Gydus se joacă cu fermoarul jachetei.",
        ["Mulți oameni au plecat din viața mea fără să spună nimic.", "Tu ce faci când ceva te doare?"],
        [
          C("„Vorbesc despre asta.”", [1, 1, 3], "Atunci ești mai curajoasă decât mine."),
          C("„Tac și aștept să treacă.”", [0, 1, 1], "Ca mine. Dar nu ajută."),
          C("„Fug de problemă.”", [-1, 0, -1], "Fugi. Dar te întorci?")
        ]],
      ["Gydus scoate un plic cu poze vechi.",
        ["Astea sunt poze cu prietenii care au plecat. Nu le-am aruncat.", "Tu păstrezi lucruri de la cei plecați?"],
        [
          C("„Da, și îmi sunt dragi.”", [1, 1, 3], "Atunci ne înțelegem."),
          C("„Nu, le arunc ca să merg mai departe.”", [0, 2, 0], "Practică. Eu n-am putut."),
          C("„Păstrez doar ce mă face să zâmbesc.”", [1, 1, 2], "Bună regulă. O s-o iau.")
        ]],
      ["Gydus așază pozele în ordine, ca într-un joc de cărți.",
        ["Nu-ți cer să-mi promiți ceva mare. Doar să nu dispari fără să-mi spui."],
        [
          C("„Îți promit.”", [1, 1, 3], "Atunci pot să respir mai ușor."),
          C("„Nu pot promite totul.”", [0, 0, 1], "Cinstit. Prefer cinstea."),
          C("„Dacă plec, te anunț primul.”", [1, 1, 3], "Primul. Mersi.")
        ]],
      ["Gydus se uită la cer.",
        ["Dacă ai alege o singură amintire cu mine din toate zilele astea, care ar fi?"],
        [
          C("Ploaia și lumânarea.", [1, 1, 3], "Ploaia cu lumânarea. Și pentru mine."),
          C("Acoperișul și stelele.", [1, 2, 3], "Stelele. Da. Aș putea trăi acolo."),
          C("Dansul de pe asfalt.", [1, 3, 2], "Dansul! Începutul unei prietenii bune.")
        ]],
      ["Gydus zâmbește pentru prima oară azi.",
        ["Ai trecut un test pe care nu l-am anunțat."],
        [
          C("„Ce test?”", [1, 1, 1], "Testul răbdării. Ai trecut cu bine."),
          C("„Sper că am luat zece.”", [0, 3, 1], "Zece. Poate nouă și jumătate."),
          C("„Nu-mi plac testele ascunse.”", [-1, 1, 0], "Nici mie. Dar uneori sunt necesare.")
        ]],
      ["Gydus îți întinde mâna.",
        ["Mă ții de mână până la scară? Nu e nimic special. E doar o glumă. Sau nu."],
        [
          C("Îi iei mâna.", [1, 1, 3], "Mersi. Am mâna rece."),
          C("„Doar până la scară.”", [1, 1, 2], "Scara e destul. Mai vedem."),
          C("„Mai încolo. Când sunt pregătită.”", [1, 0, 1], "Mai încolo. Ok.")
        ]]
    ]);

    // ==================== ZIUA 16 — MISIUNEA HETEȘ ====================
    day(16, [
      ["Ziua 16 — Gydus a ascuns în cartier trei bilete cu ghicitori.",
        ["Misiunea Heteș. Găsește-le pe toate până la apus. Eu te ajut doar cu privirea."],
        [
          C("„Încep chiar acum.”", [1, 2, 1], "Așa mă bucur. Pornește."),
          C("„Vreau un indiciu.”", [0, 0, 1], "Un singur indiciu: uită-te sub lucruri."),
          C("„Nu mă pricep la ghicitori.”", [-1, -1, 0], "O să te descurci. Sau nu. Hai.")
        ]],
      ["Primul bilet e lipit sub bancă.",
        ["«Te ține când ești obosit, dar nu are mâini. Ce este?»"],
        [
          C("„O bancă.”", [1, 2, 2], "Corect! Ai ochi bun."),
          C("„Un copac.”", [0, 1, 1], "Aproape. Copacul nu e așa comod."),
          C("„Un rucsac.”", [-1, 0, 0], "Rucsacul are mâner, nu mâini. Dar mai încearcă.")
        ]],
      ["Al doilea bilet e prins cu o agrafă de gardul din spate.",
        ["«Am taste, dar nu deschid nicio ușă. Ce sunt?»"],
        [
          C("„O tastatură.”", [1, 2, 2], "Corect. Ești mai bună decât credeam."),
          C("„Un pian.”", [0, 1, 1], "Pianul chiar are taste. Dar n-are cuvinte."),
          C("„Un telefon.”", [0, 1, 0], "Telefonul. Hmm. Poate pe vremuri.")
        ]],
      ["Doamna Veta îți face semn de la balcon.",
        ["Veta ține al treilea bilet. Ți-l dă doar dacă răspunzi corect: câte pisici are?"],
        [
          C("„Una.”", [0, 0, 0], "~Veta: „Una? Ha! Am patru. Mai încearcă data viitoare.” Dar tot ți-a aruncat biletul."),
          C("„Trei.”", [0, 1, 1], "~Veta: „Aproape, fetițo! Patru, cu cea de la parter.”"),
          C("„Nu știu, dar toate sunt frumoase.”", [1, 2, 3], "~Veta: „Ce fată cu bun-simț! Poftim biletul.”")
        ]],
      ["Biletul final te trimite sub panoul HETEȘ BLOC.",
        ["Ultima ghicitoare: «Sunt mai mult decât un bloc. Sunt...» Termină-mi fraza."],
        [
          C("„...un acasă.”", [1, 1, 3], "Un acasă. Ai înțeles tot."),
          C("„...o familie.”", [1, 1, 3], "O familie. Hmm. Rău nu e."),
          C("„...un secret.”", [0, 3, 1], "Un secret. Interesant. Dar nu e răspunsul meu.")
        ]],
      ["Sub panou stă un pachet mic înfășurat în ziar.",
        ["Premiul pentru câștigătoare. Nu e mare lucru, dar e din suflet."],
        [
          C("Îl desfaci cu grijă.", [1, 1, 2], "Înăuntru: un capac de sticlă pictat ca o medalie."),
          C("Îl deschizi repede, curioasă.", [0, 2, 1], "Înăuntru: un capac de sticlă pictat ca o medalie. L-ai rupt puțin."),
          C("„Mai întâi spune-mi ce e.”", [0, 1, 1], "Nu se spune. Se descoperă.")
        ]],
      ["Gydus aplaudă ușor, ca într-un film.",
        ["Misiunea e gata. Pun numele tău pe zidul blocului, cu cretă."],
        [
          C("„Scrie-l mare.”", [0, 3, 1], "Mare, cu majuscule. Ca la tribunal."),
          C("„Scrie-l mic, lângă al tău.”", [1, 1, 3], "Lângă al meu. Mi se pare corect."),
          C("„Nu e nevoie de nume.”", [1, 0, 1], "Modestă. Dar o să-l scriu oricum.")
        ]]
    ]);

    // ==================== ZIUA 17 — CADOURILE ====================
    day(17, [
      ["Ziua 17 — Gydus ține o pungă de hârtie ascunsă la spate.",
        ["Ți-am adus ceva. Dar nu te uiți până nu zic eu."],
        [
          C("Închizi ochii.", [1, 1, 3], "Ascultătoare! Mulțumesc."),
          C("Te uiți printre degete.", [-1, 2, 1], "Te văd! Nu e nimic de văzut încă."),
          C("„Nu merit nimic.”", [0, -1, 1], "Ba da. Taci și închide ochii.")
        ]],
      ["Gydus caută printre foi de ziar.",
        ["Nu am hârtie de cadou. Ce culoare de ambalaj preferi: roșu, negru sau galben?"],
        [
          C("„Roșu.”", [1, 2, 1], "Roșu. Culoarea revoluției."),
          C("„Negru.”", [0, 3, 1], "Negru. Misterios și elegant."),
          C("„Galben.”", [1, 1, 2], "Galben. Ca lumina din veioza mea.")
        ]],
      ["Gydus îți pune în palmă un breloc mic, tăiat din plastic.",
        ["Bobi cu ochi laser. L-am făcut din trei bucăți de plastic și răbdare."],
        [
          C("„E perfect!”", [1, 1, 3], "Perfect? Ți se pare, dar mulțumesc."),
          C("„Seamănă cu tine.”", [0, 3, 2], "Cu mine? Ochii, poate."),
          C("„Mi-l atârn de geantă imediat.”", [1, 1, 3], "Atunci Bobi merge cu tine peste tot.")
        ]],
      ["Gydus se uită la tine cu emoție.",
        ["Ți-a plăcut? Fii sinceră, nu mă supăr."],
        [
          C("„Am lacrimi în ochi.”", [1, 0, 3], "Nu plânge. Sau plânge, dar discret."),
          C("„Mi-a plăcut mult. Ești talentat.”", [1, 2, 2], "Mersi mi se spune! Asta contează."),
          C("„Mi-a plăcut, dar are o ureche strâmbă.”", [0, 2, 2], "Strâmbă. Aia e semnătura mea.")
        ]],
      ["Gydus își freacă mâinile, nerăbdător.",
        ["Mi-ai adus și tu ceva? Nu e obligatoriu, dar speram."],
        [
          C("Îi dai un desen făcut de tine.", [1, 2, 3], "Un desen de la tine. O să-l încadrez."),
          C("Îi dai o ciocolată Rom.", [1, 1, 2], "Rom! Amintire de la chioșc. Perfect."),
          C("„Ți-am adus o melodie nouă.”", [1, 3, 2], "O melodie! O pun pe boxă mâine.")
        ]],
      ["Gydus ține darul tău cu amândouă mâinile.",
        ["Nu știu cum să-ți mulțumesc. Cuvintele nu-mi ies."],
        [
          C("„Nu trebuie să spui nimic.”", [1, 1, 3], "Atunci tac. Dar îți mulțumesc în gând."),
          C("„Zâmbește și e destul.”", [1, 2, 2], "Zâmbesc. Uite. Gata?"),
          C("„Mă bucur că te-ai bucurat.”", [1, 1, 3], "Mă bucur și eu. Foarte.")
        ]],
      ["Gydus își prinde brelocul de rucsac și îl privește.",
        ["Îl port de acum. Chiar și când mă duc la Costel după shaormă."],
        [
          C("„Costel o să te întrebe de ce.”", [1, 2, 1], "O să-i zic că e talisman."),
          C("„Îl pierzi, nu-l mai primești.”", [0, 1, 0], "Nu-l pierd. Îl păzește Bobi."),
          C("„Și eu îl port pe al meu.”", [1, 2, 3], "Perfect. Suntem sincronizați.")
        ]]
    ]);

    // ==================== ZIUA 18 — MĂRTURISIREA ====================
    day(18, [
      ["Ziua 18 — Gydus stă pe bancă, cu o floare de câmp în mână.",
        ["Am găsit-o lângă gard. Nu știu dacă e floare sau buruiană."],
        [
          C("„E floare, dacă o iubești.”", [1, 1, 3], "Atunci e floare. O țin pentru tine."),
          C("„Buruiană. Dar e frumoasă.”", [0, 2, 1], "Buruiană frumoasă. Perfect rezumat."),
          C("„O punem într-un pahar?”", [1, 1, 2], "Pahar de apă. Ca la mama.")
        ]],
      ["Gydus învârte floarea între degete.",
        ["Vreau să te întreb ceva important. Nu te grăbi.", "Ce vrei tu de la ce e între noi?"],
        [
          C("„Să rămânem aproape.”", [1, 1, 3], "Aproape. Mi se pare bine."),
          C("„Să vedem unde ne duce.”", [1, 1, 1], "Încă o variantă. O notez."),
          C("„Nu știu. Mă tem de răspuns.”", [1, 0, 2], "Și mie mi-e teamă. Suntem doi.")
        ]],
      ["Gydus respiră adânc de trei ori.",
        ["Am scris o scrisoare. N-am curaj s-o citesc."],
        [
          C("„Citește-o.”", [1, 1, 3], "Mm. Bine. Dar nu râde."),
          C("„Spune-mi pe scurt.”", [1, 2, 2], "Pe scurt... mmm. Da."),
          C("„Nu e nevoie de scrisoare.”", [1, 1, 2], "Atunci o rup. Dar o scriu din nou.")
        ]],
      ["Gydus se oprește și te privește în ochi, fără glume.",
        ["Te iubesc. Nu mai pot să mă ascund după glume."],
        [
          C("„Și eu te iubesc.”", [4, 3, 4], "Serios? Mersi mi se spune! Asta e peak!", { memory: 'iubire_confirmata' }),
          C("„Am nevoie de timp. Nu sunt sigură.”", [0, 0, 0], "Timpul e al tău. Eu nu mă mișc."),
          C("„Mulțumesc, dar nu pot.”", [-3, -2, -3], "Ok. Nu e ușor de auzit. Dar mulțumesc că ai fost sinceră.")
        ]],
      ["Gydus pare că n-a respirat de o veșnicie.",
        [() => hasMemory(s, 'iubire_confirmata') ? "Nu-mi vine să cred. Am spus-o și n-a căzut cerul." : "Am spus-o. Și mi-a fost mai ușor decât credeam."],
        [
          C("Râzi și îl îmbrățișezi.", [1, 1, 3], "Îmbrățișare! Hmm. Mă topesc."),
          C("Îi strângi mâna.", [1, 1, 2], "Mâna ta e caldă. Mersi."),
          C("Rămâi tăcută lângă el.", [1, 0, 2], "Tăcerea ta e ok. Chiar și așa.")
        ]],
      ["Gydus își șterge ochii cu mâneca jachetei.",
        ["Ce facem acum? Nu am plan pentru situația asta."],
        [
          C("„Mergem la un dans phonk.”", [1, 3, 2], "Phonk! Normal. Hai."),
          C("„Mergem după o shaormă.”", [1, 1, 2], "Shaormă de sărbătoare. Cu ceapă."),
          C("„Stăm aici, doar atât.”", [1, 1, 3], "Stăm. Nu ne grăbim.")
        ]],
      ["Se întunecă. Gydus nu pare să vrea să plece.",
        ["Mâine mai e o zi. Dar vreau să rămânem așa cât mai mult."],
        [
          C("„Rămânem.”", [1, 1, 3], "Atunci rămânem, măcar o oră."),
          C("„Ne vedem mâine, promit.”", [1, 1, 2], "Mâine. Da. Pe mâine."),
          C("„Nu pot să stau mai mult.”", [-1, 0, 0], "Înțeleg. Dar mi-ar fi plăcut.")
        ]]
    ]);

    // ==================== ZIUA 19 — SEARA DINAINTE ====================
    day(19, [
      ["Ziua 19 — Gydus pare liniștit, dar ochii îl dau de gol.",
        ["Mâine e ultima zi. Nu vreau să vorbesc despre asta, dar trebuie."],
        [
          C("„Hai să vorbim despre asta.”", [1, 1, 3], "Atunci vorbim. Încet."),
          C("„Hai să ne distrăm azi.”", [1, 2, 1], "Distracție! Mă bucur. Dar mâine tot vine."),
          C("„Mi-e teamă și mie.”", [1, 0, 3], "Atunci suntem doi speriați.")
        ]],
      ["Gydus scoate un album mic, făcut din foi legate cu sfoară.",
        ["Ți-am făcut un album cu tot ce am trăit. Poze, desene, un sticker rupt."],
        [
          C("„Arată-mi.”", [1, 1, 3], "Prima pagină e cu banca."),
          C("„Mi-l dai?”", [1, 1, 2], "Mâine. Poate."),
          C("„E prea frumos ca să-l ating.”", [1, 0, 2], "Nu-i făcut din sticlă. Atinge-l.")
        ]],
      ["Gydus deschide o pagină cu stickerul Boykisser rupt.",
        ["Stickerul ăsta... i-am dat drumul. Nu mai e dușmanul. E o amintire."],
        [
          C("„Ai crescut, Gydus.”", [1, 1, 3], "Poate. Cu ajutorul tău."),
          C("„Armata Boykisser tremură.”", [0, 3, 1], "Tremură, dar nu a murit."),
          C("„Îl păstrăm pe toate paginile.”", [0, 2, 1], "Doar aici. Nu abuzăm.")
        ]],
      ["Gydus pune pe boxă o melodie lentă, nu phonk.",
        ["Dansăm încet? Fără pași. Doar legănat."],
        [
          C("Accepți și te legeni cu el.", [1, 2, 3], "Mm. Așa. Încet."),
          C("„Nu știu dansa încet.”", [0, 0, 1], "Nici eu. Hai să învățăm."),
          C("„Doar un refren.”", [1, 1, 2], "Un refren. Bun.")
        ]],
      ["Muzica se oprește. Gydus își ține capul ușor aplecat.",
        ["Promite-mi că n-o să uiți banca."],
        [
          C("„Niciodată.”", [1, 1, 3], "Atunci nici banca nu te uită."),
          C("„Mă întorc să o vizitez.”", [1, 1, 3], "Să vii. O să ai loc."),
          C("„Voi încerca.”", [0, 0, 1], "Încercarea e începutul.")
        ]],
      ["Gydus scrie ceva într-un caiet mic.",
        ["Scriu pentru mâine. Ce vrei să fie ultimul lucru pe care ți-l spun?"],
        [
          C("„Un mulțumesc.”", [1, 1, 3], "Un mulțumesc. Simplu. Frumos."),
          C("„Un «pe curând».”", [1, 1, 3], "Pe curând. Mi se pare corect."),
          C("„O glumă proastă, ca de obicei.”", [1, 3, 2], "Glumă proastă! O să mă gândesc la una bună.")
        ]],
      ["Luna e sus. Orașul doarme.",
        ["Mâine ne vedem aici, la prima oră. Nu întârzia."],
        [
          C("„Nu întârzii.”", [1, 1, 2], "Excelent. Somn ușor."),
          C("„Vin mai devreme.”", [1, 2, 3], "Mai devreme? Atunci nici nu mă culc."),
          C("„Ești sigur că e ultima zi?”", [0, 0, 1], "Zile sunt multe. Dar astea au fost ale noastre.")
        ]]
    ]);

    // ==================== ZIUA 20 — FINALUL ====================
    s.DIALOG['20-m0'] = {
      scene: "Ziua 20 — Ultima zi. Gydus te așteaptă cu căștile în mână.",
      lines: ["Douăzeci de zile.", "A fost o călătorie lungă.", "Ce vrei să fie azi: o mărturisire, o prietenie sau o provocare?"],
      choices: [
        C("„Vreau să fim împreună.”", [2, 2, 2], "După tot ce-am trecut... Bine. Ascult.", { next: '20-m1-confess' }),
        C("„Vreau să rămânem prieteni.”", [1, 1, 2], "Prieteni. Sună bine.", { next: '20-m1-friends' }),
        C("„Vreau să te provoc.”", [-1, 4, 0], "Provocare? Îmi place.", { next: '20-m1-challenge' })
      ]
    };
    s.DIALOG['20-m1-confess'] = {
      scene: "Gydus își ține respirația.",
      lines: [() => (s.state.trust >= TRUST_TO_ENTER && s.state.aura >= 70) ? "Cred că e un da. Și din partea mea." : "Poate că încă nu suntem acolo. Dar încerc."],
      choices: [
        C("„Spune-mi ce simți.”", [2, 1, 2], () => (s.state.trust >= TRUST_TO_ENTER && s.state.aura >= 70) ? "Mă simt ca la prima etapă din Brawl Stars: emoționat și fericit." : "Simt că mai avem timp. Dar îl vreau cu tine.", { next: '20-m2' })
      ]
    };
    s.DIALOG['20-m1-friends'] = {
      scene: "Gydus zâmbește larg.",
      lines: ["Heteș Bloc e mereu deschis pentru tine."],
      choices: [C("„Mersi.”", [1, 1, 3], "Mersi mi se spune! Prietenia e baza.", { next: '20-m2' })]
    };
    s.DIALOG['20-m1-challenge'] = {
      scene: "Gydus își trosnește degetele.",
      lines: ["Vreau o ultimă revanșă. Cine pierde, spune adevărul."],
      choices: [C("„Hai!”", [0, 3, 1], "Jocul începe acum. Fără milă.", { next: '20-m2' })]
    };
    s.DIALOG['20-m2'] = {
      scene: "Gydus se așază lângă tine.",
      lines: ["Dacă ai putea lua acasă o singură bucată din cartier, care ar fi?"],
      choices: [
        C("„Banca.”", [1, 1, 3], "Banca! O să fie geloasă dacă o iau.", { next: '20-m3' }),
        C("„Pe Bobi.”", [1, 2, 2], "Bobi nu pleacă fără mine. Dar poate vizitează.", { next: '20-m3' }),
        C("„Panoul HETEȘ BLOC.”", [0, 3, 2], "Panoul! Veta ar plânge.", { next: '20-m3' })
      ]
    };
    s.DIALOG['20-m3'] = {
      scene: "Mihăiță apare pe bicicletă, cu o hârtie îndoită în mână.",
      lines: ["~Mihăiță: „Am făcut un desen pentru voi. E cadou de despărțire.”", "Mihăiță, ești mic, dar ai suflet mare."],
      choices: [
        C("Îl iei și îi mulțumești.", [1, 1, 3], "Mihăiță a roșit. E cel mai bun agent al meu.", { next: '20-m4' }),
        C("„Pune-l pe peretele blocului.”", [0, 3, 2], "Pe perete! Cu bandă. Se face.", { next: '20-m4' }),
        C("„Și tu primești o ciocolată Rom.”", [1, 1, 3], "Ciocolată! Mihăiță e fericit.", { next: '20-m4' })
      ]
    };
    s.DIALOG['20-m4'] = {
      scene: "Doamna Veta se apleacă de la balcon.",
      lines: ["~Veta: „Fetițo! Să te întorci! Fără tine, Gydus e prea tăcut.”"],
      choices: [
        C("„Mă întorc, doamna Veta.”", [1, 1, 3], "Vezi? Chiar și Veta te vrea înapoi.", { next: '20-m5' }),
        C("„Îi țin companie dacă îmi dați o prăjitură.”", [0, 3, 1], "Veta a zâmbit. Am o prăjitură garantată.", { next: '20-m5' }),
        C("Îi trimiți un zâmbet larg.", [1, 1, 2], "Veta are ochii în lacrimi. Nu spune nimănui.", { next: '20-m5' })
      ]
    };
    s.DIALOG['20-m5'] = {
      scene: "Gydus ia o fotografie din buzunar.",
      lines: ["Ultima poză. Dar fără pozat. Doar stăm."],
      choices: [
        C("Te așezi lângă el, relaxată.", [1, 2, 3], "Perfect. Click.", { next: '20-m6', memory: 'poza_20' }),
        C("Faci o grimasă.", [0, 3, 1], "Hahaha! Asta o pun pe pereți.", { next: '20-m6', memory: 'poza_20' }),
        C("„Nu vreau poze, vreau amintiri.”", [1, 1, 2], "Atunci rămânem cu amintirile.", { next: '20-m6' })
      ]
    };
    s.DIALOG['20-m6'] = {
      scene: "Soarele coboară după bloc. Gydus se ridică încet de pe bancă.",
      lines: ["Asta e finalul.", "Sau doar începutul. Să vedem împreună."],
      choices: [
        { text: "„Să vedem.”", next: 'ENDING_CALC', stats: { patience: +2, aura: +2, trust: +2 } },
        { text: "„Îți mulțumesc pentru toate.”", next: 'ENDING_CALC', stats: { patience: +2, aura: +1, trust: +3 } },
        { text: "„Pe curând, Gydus.”", next: 'ENDING_CALC', stats: { patience: +2, aura: +2, trust: +2 } }
      ]
    };
  }

  // ============================================================
  // ENDING CALCULATOR — cu achievements
  // ============================================================
  function calculateEnding(s) {
    const trust = s.state.trust || 0;
    const aura = s.state.aura || 0;
    const patience = s.state.patience || 0;
    const inLove = hasMemory(s, 'iubire_confirmata');
    const reciprocated = hasMemory(s, 'reciprocat');

    // === GOOD END: Împreună ===
    if (inLove && trust >= 60 && aura >= 70) {
      unlockDatingAchievement(s, 'datingAuraLaura');
      return { id: 'good-love', title: 'Împreună cu Gydus 💕', text: "Ai câștigat inima lui Gydus. După 20 de zile, ați dansat phonk pe blocul CCCP până la răsărit. Heteș Bloc e casa voastră. Sfârșit fericit.", mood: 'mogger' };
    }

    // === Aproape de inimă ===
    if ((reciprocated || inLove) && trust >= 50) {
      unlockDatingAchievement(s, 'datingFriendzone');
      return { id: 'good-close', title: 'Aproape de inimă', text: "Gydus te place, dar încă nu e sigur. Ai ajuns aproape de finalul fericit. Poate data viitoare.", mood: 'mogger' };
    }

    // === Prietenie ===
    if (trust >= 50 && patience >= 60) {
      unlockDatingAchievement(s, 'datingFriendzone');
      return { id: 'friendship', title: 'Prietenia Heteș', text: "Nu ai câștigat inima lui Gydus, dar ai câștigat prietenia lui. Heteș Bloc e mereu deschis pentru tine.", mood: 'cool' };
    }

    // === Laser (din ziua 3) ===
    if (getFlag(s, 'd3_laser')) {
      return { id: 'laser', title: 'Ochi Laser: Sfârșitul', text: "Gydus a declanșat laserul. Ai supraviețuit, dar aura ta e pe minus. Actul următor? Cine știe.", mood: 'laser-mad' };
    }

    // === Cringe ===
    if (trust < 30 && aura < 40) {
      unlockDatingAchievement(s, 'datingMad');
      return { id: 'cringe', title: 'Cringe Total', text: "Ai eșuat la ambele capitole. Gydus nu prea mai vrea să vorbească cu tine. Poate data viitoare vei fi mai puțin cringe.", mood: 'annoyed' };
    }

    // === Final Neutru ===
    unlockDatingAchievement(s, 'datingFriendzone');
    return { id: 'neutral', title: 'Final Neutru', text: "Ai supraviețuit celor 20 de zile. Gydus e curios ce urmează. Poate actul 2.", mood: 'cool' };
  }

  // ============================================================
  // ROOT + TRANSITIONS
  // ============================================================
  function ensureRoot(s) {
    if (s.root && document.body.contains(s.root)) return s.root;
    const r = document.createElement('div');
    r.id = 'gydus-dating-root-' + s.sessionId;
    r.style.cssText = `position: fixed; inset: 0; z-index: 200; background: #111; color: #fff; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; display: none; flex-direction: column; overflow: hidden;`;
    document.body.appendChild(r);
    s.root = r;
    return r;
  }

  function playDayTransition(s, nextDay, callback, quote, enterNow) {
    if (s.inTransition) { if (callback) callback(); return; }
    s.inTransition = true;
    const r = ensureRoot(s);
    const overlay = document.createElement('div');
    overlay.style.cssText = `position: absolute; inset: 0; z-index: 999; background: #000; color: #ffcc00; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: 'Segoe UI', sans-serif; font-size: 56px; font-weight: bold; text-shadow: 0 0 30px rgba(255,204,0,0.8); opacity: 0; transition: opacity 0.6s ease; pointer-events: none;`;
    const inside = s.state.invitedInside || !!enterNow;
    overlay.innerHTML = `<div style="letter-spacing: 6px; text-transform: uppercase;">Ziua ${nextDay} / 20</div><div style="font-size: 18px; color: #00ffcc; margin-top: 16px; letter-spacing: 2px;">Heteș Bloc · ${inside ? 'Înăuntru' : 'Afară'}</div>${enterNow ? `<div style="font-size: 16px; color: #ffcc00; margin-top: 14px;">Gydus te-a invitat înăuntru 🏠</div>` : ''}${quote ? `<div style="font-size: 17px; color: #ddd; margin-top: 22px; max-width: 80%; text-align: center; font-family: Georgia, serif; font-style: italic; letter-spacing: 0;">${quote}</div>` : ''}`;
    r.appendChild(overlay);
    playTransitionTick();
    requestAnimationFrame(() => { overlay.style.opacity = '1'; });
    setTimeout(() => {
      overlay.style.opacity = '0';
      setTimeout(() => { overlay.remove(); s.inTransition = false; if (callback) callback(); }, 600);
    }, 1400);
  }

  // ============================================================
  // MENU
  // ============================================================
  function renderMenu(s) {
    s.mode = 'MENU';
    s.modActive = true;
    const r = ensureRoot(s);
    r.style.display = 'flex';
    silenceMainMenuAudio(s);
    startAudioGuard(s);
    stopBadEndSong(s);
    initAudio(s);
    playBGM(s);

    const slotsHtml = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      const info = getSlotInfo(i);
      if (info) {
        const isFinished = info.finished || info.ending;
        slotsHtml.push(`
          <div class="gd-slot gd-slot-filled ${isFinished ? 'gd-slot-finished' : ''}" data-slot="${i}">
            <div class="gd-slot-title">Slot ${i + 1}</div>
            <div class="gd-slot-info">Ziua ${info.day} / 20</div>
            <div class="gd-slot-info">Aură: ${info.aura} · Răbdare: ${info.patience} · Trust: ${info.trust || 20}</div>
            ${info.invitedInside ? `<div class="gd-slot-inside">🏠 Înăuntru</div>` : `<div class="gd-slot-outside">🚪 Afară</div>`}
            ${info.ending ? `<div class="gd-slot-ending">Final: ${info.ending}</div>` : ''}
            ${isFinished ? `<div class="gd-slot-finished-label">✅ Finalizat</div>` : ''}
            <div class="gd-slot-actions">
              ${isFinished
                ? `<button class="gd-btn gd-btn-small gd-btn-delete" data-slot="${i}">Șterge slot</button>`
                : `<button class="gd-btn gd-btn-small gd-btn-load" data-slot="${i}">Încarcă</button><button class="gd-btn gd-btn-small gd-btn-delete" data-slot="${i}">Șterge</button>`}
            </div>
          </div>
        `);
      } else {
        slotsHtml.push(`
          <div class="gd-slot gd-slot-empty" data-slot="${i}">
            <div class="gd-slot-title">Slot ${i + 1}</div>
            <div class="gd-slot-info">— Gol —</div>
            <div class="gd-slot-actions"><button class="gd-btn gd-btn-small gd-btn-new" data-slot="${i}">Începe</button></div>
          </div>
        `);
      }
    }

    r.innerHTML = `
      <style>
        #${r.id} .gd-menu-bg { position: absolute; inset: 0; background: url('${IMG_BG_OUTSIDE}') center/cover no-repeat; opacity: 0.55; }
        #${r.id} .gd-menu-bg::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.75) 100%); }
        #${r.id} .gd-menu-content { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%; padding: 20px; gap: 14px; overflow-y: auto; }
        #${r.id} .gd-title { font-size: 44px; font-weight: bold; color: #ffcc00; text-shadow: 3px 3px 0 #000, 0 0 25px rgba(255,204,0,0.5); letter-spacing: 2px; text-align: center; }
        #${r.id} .gd-subtitle { font-size: 18px; color: #00ffcc; text-shadow: 2px 2px 0 #000; text-align: center; }
        #${r.id} .gd-gydus-preview { width: 200px; height: 200px; object-fit: contain; filter: drop-shadow(0 0 25px rgba(255,204,0,0.6)); }
        #${r.id} .gd-slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; width: 100%; max-width: 900px; }
        #${r.id} .gd-slot { background: rgba(0,0,0,0.8); border: 2px solid #555; border-radius: 8px; padding: 12px; text-align: center; font-size: 12px; display: flex; flex-direction: column; gap: 6px; }
        #${r.id} .gd-slot-filled { border-color: #ffcc00; }
        #${r.id} .gd-slot-finished { border-color: #00ffcc; }
        #${r.id} .gd-slot-finished-label { color: #00ffcc; font-size: 11px; font-weight: bold; background: rgba(0,255,204,0.15); padding: 3px 8px; border-radius: 4px; }
        #${r.id} .gd-slot-inside { color: #ffcc00; font-size: 11px; font-weight: bold; }
        #${r.id} .gd-slot-outside { color: #888; font-size: 11px; }
        #${r.id} .gd-slot-title { font-weight: bold; color: #ffcc00; font-size: 14px; }
        #${r.id} .gd-slot-info { color: #ccc; font-size: 11px; }
        #${r.id} .gd-slot-ending { color: #00ffcc; font-size: 11px; font-weight: bold; }
        #${r.id} .gd-slot-actions { display: flex; gap: 4px; justify-content: center; margin-top: auto; }
        #${r.id} .gd-btn { padding: 10px 18px; font-size: 14px; font-weight: bold; cursor: pointer; border: none; border-radius: 6px; background: #333; color: #fff; transition: all 0.2s; text-align: center; }
        #${r.id} .gd-btn:hover { background: #444; transform: scale(1.03); }
        #${r.id} .gd-btn-small { padding: 6px 10px; font-size: 11px; }
        #${r.id} .gd-btn-load { background: #2ecc71; color: #000; }
        #${r.id} .gd-btn-new { background: #3498db; color: #000; }
        #${r.id} .gd-btn-delete { background: #c0392b; color: #fff; }
        #${r.id} .gd-btn-back { background: #555; color: #fff; font-size: 16px; padding: 12px 30px; margin-top: 10px; }
        #${r.id} .gd-mute-btn { position: absolute; top: 20px; right: 20px; z-index: 5; padding: 8px 16px; font-size: 13px; font-weight: bold; background: rgba(0,0,0,0.7); color: #ffcc00; border: 1px solid #ffcc00; border-radius: 6px; cursor: pointer; }
      </style>
      <div class="gd-menu-bg"></div>
      <button class="gd-mute-btn" id="gd-mute-btn">${s.bgmMuted ? '🔇 Audio OFF' : '🔊 Audio ON'}</button>
      <div class="gd-menu-content">
        <div class="gd-title">GYDUS DATING SIMULATOR</div>
        <div class="gd-subtitle">20 de zile × 7 momente</div>
        <img class="gd-gydus-preview" src="${GYDUS_IMGS.cool}" alt="Gydus">
        <div class="gd-slots">${slotsHtml.join('')}</div>
        <button class="gd-btn gd-btn-back" id="gd-back-menu">← Înapoi la meniul principal</button>
      </div>
    `;

    r.querySelectorAll('.gd-btn-new').forEach(btn => {
      btn.addEventListener('click', () => {
        const slot = parseInt(btn.dataset.slot, 10);
        s.currentSlot = slot; s.state = newState(); s.currentDay = 1; s.currentMomentId = '1-m0'; s.mode = 'PLAYING';
        saveToSlot(s, s.currentSlot); renderGame(s);
      });
    });
    r.querySelectorAll('.gd-btn-load').forEach(btn => {
      btn.addEventListener('click', () => {
        const slot = parseInt(btn.dataset.slot, 10);
        const loaded = loadFromSlot(slot);
        if (!loaded || loaded.finished || loaded.ending) return;
        s.currentSlot = slot; s.state = loaded; s.currentDay = s.state.day || 1; s.currentMomentId = s.state.moment || (s.currentDay + '-m0'); s.mode = 'PLAYING';
        if (!s.DIALOG[s.currentMomentId]) { s.currentMomentId = s.currentDay + '-m0'; s.state.moment = s.currentMomentId; }  // salvări vechi (momente de „Continuă”)
        renderGame(s);
      });
    });
    r.querySelectorAll('.gd-btn-delete').forEach(btn => {
      btn.addEventListener('click', () => {
        const slot = parseInt(btn.dataset.slot, 10);
        if (confirm(`Ștergi slotul ${slot + 1}?`)) { deleteSlot(slot); renderMenu(s); }
      });
    });
    const backBtn = r.querySelector('#gd-back-menu');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        stopBGM(s, true); stopBadEndSong(s); s.modActive = false; stopAudioGuard(s); r.style.display = 'none';
        if (typeof window.playMenuMusic === 'function') window.playMenuMusic();
        if (typeof window.backToMain === 'function') window.backToMain();
      });
    }
    const muteBtn = r.querySelector('#gd-mute-btn');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => { const m = toggleMute(s); muteBtn.textContent = m ? '🔇 Audio OFF' : '🔊 Audio ON'; });
    }
  }

  // ============================================================
  // GAME RENDER
  // ============================================================
  function renderGame(s) {
    s.mode = 'PLAYING';
    s.modActive = true;
    const r = ensureRoot(s);
    r.style.display = 'flex';
    silenceMainMenuAudio(s);
    stopBadEndSong(s);
    initAudio(s);
    playBGM(s);

    const dialog = s.DIALOG[s.currentMomentId];
    if (!dialog) { console.warn('Moment lipsă:', s.currentMomentId); return; }

    s.fullLines = dialog.lines.map(l => typeof l === 'function' ? l() : l).filter(l => l).map(fmtLine);
    // răspunsul lui Gydus la alegerea anterioară (fără ecran separat „Continuă”)
    if (s.state.pendingReply) s.fullLines.unshift(s.state.pendingReply);
    s.lineSFX = s.fullLines.map(line => detectSfx(line));

    const mood = computeMood(s);
    const gydusImg = GYDUS_IMGS[mood] || GYDUS_IMGS.cool;
    const bgImg = s.state.invitedInside ? IMG_BG_INSIDE : IMG_BG_OUTSIDE;

    const visibleChoices = [];
    dialog.choices.forEach(c => {
      if (typeof c === 'function') { const r2 = c(); if (!r2.hidden) visibleChoices.push(r2); }
      else if (!(typeof c.hidden === 'function' ? c.hidden() : c.hidden)) visibleChoices.push(c);
    });

    const choicesHtml = visibleChoices.map((c, idx) => `<button class="gd-choice" data-idx="${idx}">${c.text}</button>`).join('');

    r.innerHTML = `
      <style>
        #${r.id} .gd-game-stage { position: absolute; inset: 0; overflow: hidden; }
        #${r.id} .gd-game-bg { position: absolute; inset: 0; background: url('${bgImg}') center/cover no-repeat; opacity: 0.85; transition: background 1s ease; }
        #${r.id} .gd-game-bg::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.05) 40%, rgba(0,0,0,0.55) 75%, rgba(0,0,0,0.85) 100%); }
        #${r.id} .gd-gydus-center { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -52%); width: auto; height: 68vh; max-width: 55vw; object-fit: contain; filter: drop-shadow(0 8px 25px rgba(0,0,0,0.8)) drop-shadow(0 0 30px rgba(255,204,0,0.35)); pointer-events: none; z-index: 2; }
        #${r.id} .gd-gydus-center.laser { filter: drop-shadow(0 8px 25px rgba(0,0,0,0.8)) drop-shadow(0 0 45px rgba(255,0,0,0.9)); }
        #${r.id} .gd-top-bar { position: absolute; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: 10px 18px; z-index: 5; background: linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 100%); }
        #${r.id} .gd-day-label { font-weight: bold; color: #ffcc00; font-size: 16px; text-shadow: 2px 2px 0 #000; }
        #${r.id} .gd-stats { display: flex; gap: 12px; align-items: center; }
        #${r.id} .gd-stat { display: flex; align-items: center; gap: 5px; }
        #${r.id} .gd-stat-label { font-size: 10px; color: #ccc; }
        #${r.id} .gd-stat-bar { width: 70px; height: 12px; background: rgba(0,0,0,0.6); border-radius: 6px; overflow: hidden; border: 1px solid #555; }
        #${r.id} .gd-stat-fill { height: 100%; transition: width 0.3s; }
        #${r.id} .gd-stat-fill.patience { background: #3498db; }
        #${r.id} .gd-stat-fill.aura { background: #ffcc00; }
        #${r.id} .gd-stat-fill.trust { background: #2ecc71; }
        #${r.id} .gd-stat-value { font-size: 10px; color: #fff; font-weight: bold; min-width: 22px; }
        #${r.id} .gd-dialog-box { position: absolute; left: 0; right: 0; bottom: 0; z-index: 4; padding: 0 20px 14px 20px; display: flex; flex-direction: column; gap: 10px; }
        #${r.id} .gd-scene-bar { align-self: center; background: rgba(0,0,0,0.75); padding: 6px 16px; border-radius: 20px; font-size: 12px; color: #00ffcc; font-style: italic; border: 1px solid rgba(0,255,204,0.35); max-width: 80%; text-align: center; }
        #${r.id} .gd-lines { background: rgba(0,0,0,0.85); border: 2px solid rgba(255,204,0,0.6); border-radius: 12px; padding: 14px 20px; font-size: 17px; line-height: 1.55; color: #fff; min-height: 92px; max-height: 30vh; overflow-y: auto; cursor: pointer; box-shadow: 0 0 25px rgba(0,0,0,0.7); font-family: 'Georgia', serif; }
        #${r.id} .gd-line { margin-bottom: 6px; }
        #${r.id} .gd-line:last-child { margin-bottom: 0; }
        #${r.id} .gd-choices { display: flex; flex-direction: column; gap: 6px; max-width: 760px; align-self: center; width: 100%; max-height: 30vh; overflow-y: auto; }
        #${r.id} .gd-choice { padding: 10px 16px; font-size: 14px; font-weight: bold; cursor: pointer; border: 2px solid rgba(255,204,0,0.5); border-radius: 8px; background: rgba(20,20,30,0.92); color: #fff; text-align: left; transition: all 0.2s; }
        #${r.id} .gd-choice:hover { background: #ffcc00; color: #000; border-color: #ffcc00; transform: translateX(4px); }
        #${r.id} .gd-corner-btns { position: absolute; bottom: 14px; right: 18px; z-index: 6; display: flex; gap: 8px; }
        #${r.id} .gd-btn-menu { background: rgba(192,57,43,0.9); color: #fff; padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; font-weight: bold; font-size: 12px; }
        #${r.id} .gd-save-btn { background: rgba(243,156,18,0.9); color: #000; font-size: 12px; padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; font-weight: bold; }
        #${r.id} .gd-save-btn.saved { background: #2ecc71; }
        #${r.id} .gd-mute-btn-sm { position: absolute; top: 14px; right: 18px; z-index: 6; padding: 6px 12px; font-size: 11px; font-weight: bold; background: rgba(0,0,0,0.7); color: #ffcc00; border: 1px solid #ffcc00; border-radius: 5px; cursor: pointer; }
        #${r.id} .gd-location { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); z-index: 6; padding: 6px 14px; font-size: 12px; font-weight: bold; background: rgba(0,0,0,0.7); border-radius: 5px; }
        #${r.id} .gd-location.outside { color: #aaa; border: 1px solid #555; }
        #${r.id} .gd-location.inside { color: #ffcc00; border: 1px solid #ffcc00; }
        @media (max-width: 768px) {
          #${r.id} .gd-gydus-center { height: 50vh; max-width: 85vw; }
          #${r.id} .gd-lines { font-size: 14px; padding: 10px 14px; min-height: 70px; }
          #${r.id} .gd-choice { font-size: 12px; padding: 8px 12px; }
        }
      </style>
      <div class="gd-game-stage">
        <div class="gd-game-bg"></div>
        <img class="gd-gydus-center ${mood === 'laser-mad' ? 'laser' : ''}" src="${gydusImg}" alt="Gydus">
        <div class="gd-top-bar">
          <div class="gd-day-label">Ziua ${s.currentDay} / 20</div>
          <div class="gd-stats">
            <div class="gd-stat"><span class="gd-stat-label">Răbdare</span><div class="gd-stat-bar"><div class="gd-stat-fill patience" style="width:${s.state.patience}%"></div></div><span class="gd-stat-value patience">${s.state.patience}</span></div>
            <div class="gd-stat"><span class="gd-stat-label">Aură</span><div class="gd-stat-bar"><div class="gd-stat-fill aura" style="width:${s.state.aura}%"></div></div><span class="gd-stat-value aura">${s.state.aura}</span></div>
            <div class="gd-stat"><span class="gd-stat-label">Trust</span><div class="gd-stat-bar"><div class="gd-stat-fill trust" style="width:${s.state.trust || 20}%"></div></div><span class="gd-stat-value trust">${s.state.trust || 20}</span></div>
          </div>
        </div>
        <div class="gd-location ${s.state.invitedInside ? 'inside' : 'outside'}" id="gd-location">${s.state.invitedInside ? '🏠 Înăuntru' : '🚪 Afară'}</div>
        <div class="gd-dialog-box">
          <div class="gd-scene-bar">${typeof dialog.scene === 'function' ? dialog.scene() : (dialog.scene || '')}</div>
          <div class="gd-lines" id="gd-lines-click"></div>
          <div class="gd-choices" style="visibility:hidden;">${choicesHtml}</div>
        </div>
        <div class="gd-corner-btns">
          <button class="gd-save-btn" id="gd-save-btn">💾 Salvează</button>
          <button class="gd-btn-menu" id="gd-game-menu">← Meniu (mod)</button>
        </div>
        <button class="gd-mute-btn-sm" id="gd-mute-btn-sm">${s.bgmMuted ? '🔇 OFF' : '🔊 ON'}</button>
      </div>
    `;

    const linesBox = r.querySelector('#gd-lines-click');
    if (linesBox) linesBox.addEventListener('click', () => { if (s.typingActive) finishTypingImmediately(s); });

    startTypewriter(s, s.fullLines, s.lineSFX);

    r.querySelectorAll('.gd-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        clearTyping(s);
        const idx = parseInt(btn.dataset.idx, 10);
        const choice = visibleChoices[idx];
        if (!choice) return;

        if (choice.sfx === 'laser') playSfx(s, 'laser');
        applyStats(s, choice.stats);
        showStatFeedback(s, choice.stats);
        updateStatsUI(s);
        if (choice.flag) Object.keys(choice.flag).forEach(k => setFlag(s, k, choice.flag[k]));
        if (choice.memory) setMemory(s, choice.memory);

        // ⚠️ Verifică ending (BAD END dacă patience <= 0)
        const ending = checkEnding(s);
        if (ending) {
          s.state.ending = ending.id; s.state.finished = true; s.state.endingData = ending;
          // ⚠️ Deblochează achievement-ul GYDUS TE URASTEEE
          unlockDatingAchievement(s, 'datingMad');
          saveToSlot(s, s.currentSlot);
          renderEnding(s, ending);
          return;
        }

        // Replica lui Gydus se salvează și apare la începutul momentului următor (fără ecran „Continuă”)
        const replyRaw = typeof choice.reply === 'function' ? choice.reply() : choice.reply;
        s.state.pendingReply = replyRaw ? fmtLine(replyRaw) : null;

        if (choice.next === 'DAY_END') endDay(s);
        else if (choice.next === 'ENDING_CALC') {
          s.state.pendingReply = null;
          const endingData = calculateEnding(s);
          s.state.ending = endingData.id; s.state.finished = true; s.state.endingData = endingData;
          saveToSlot(s, s.currentSlot); renderEnding(s, endingData);
        } else {
          s.currentMomentId = choice.next;
          s.state.moment = s.currentMomentId;
          const m = s.currentMomentId.match(/^(\d+)-/);
          if (m) { s.currentDay = parseInt(m[1], 10); s.state.day = s.currentDay; }
          saveToSlot(s, s.currentSlot);
          renderGame(s);
        }
      });
    });

    const saveBtn = r.querySelector('#gd-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => { saveToSlot(s, s.currentSlot); saveBtn.textContent = '✅ Salvat!'; saveBtn.classList.add('saved'); setTimeout(() => { saveBtn.textContent = '💾 Salvează'; saveBtn.classList.remove('saved'); }, 1500); });

    const menuBtn = r.querySelector('#gd-game-menu');
    if (menuBtn) menuBtn.addEventListener('click', () => { clearTyping(s); saveToSlot(s, s.currentSlot); renderMenu(s); });

    const muteBtn = r.querySelector('#gd-mute-btn-sm');
    if (muteBtn) muteBtn.addEventListener('click', () => { const m = toggleMute(s); muteBtn.textContent = m ? '🔇 OFF' : '🔊 ON'; });
  }

  function endDay(s) {
    const quote = s.state.pendingReply; s.state.pendingReply = null;
    if (s.currentDay >= 20) {
      const endingData = calculateEnding(s);
      s.state.ending = endingData.id; s.state.finished = true; s.state.endingData = endingData;
      saveToSlot(s, s.currentSlot); renderEnding(s, endingData); return;
    }
    const nextDay = s.currentDay + 1;
    saveToSlot(s, s.currentSlot);
    // invitația înăuntru: doar din ziua 8, dacă trust-ul e suficient
    const enterNow = !s.state.invitedInside && s.state.trust >= INVITE_TRUST && nextDay >= 8;
    playDayTransition(s, nextDay, () => {
      s.currentDay = nextDay;
      s.state.day = s.currentDay;
      s.currentMomentId = s.currentDay + '-m0';
      s.state.moment = s.currentMomentId;
      if (s.state.patience < 100) s.state.patience = clamp(s.state.patience + 1, 0, 100);
      if (enterNow) {
        s.state.invitedInside = true;
        setMemory(s, 'invitat_inăuntru');
      }
      // laserul ține doar o zi
      s.state.flags.laserActive = false;
      saveToSlot(s, s.currentSlot);
      renderGame(s);
    }, quote, enterNow);
  }

  function renderEnding(s, endingData) {
    const ending = endingData || s.state.endingData || { id: 'default', title: 'Sfârșit', text: 'Sfârșitul poveștii.', mood: 'cool' };
    const isBad = ending.id === 'bad-patience';
    s.mode = isBad ? 'ENDING_BAD' : 'ENDING_GOOD';
    s.modActive = true;
    const r = ensureRoot(s);
    r.style.display = 'flex';
    silenceMainMenuAudio(s);
    initAudio(s);
    if (isBad) playBadEndSong(s);
    else { stopBadEndSong(s); playBGM(s); }

    const gydusImg = GYDUS_IMGS[ending.mood] || GYDUS_IMGS.cool;
    const isLaser = ending.mood === 'laser-mad';
    if (isLaser) playSfx(s, 'laser');
    const bgImg = isBad ? IMG_BLOC : (s.state.invitedInside ? IMG_BG_INSIDE : IMG_BG_OUTSIDE);

    r.innerHTML = `
      <style>
        #${r.id} .gd-ending-stage { position: absolute; inset: 0; overflow: hidden; }
        #${r.id} .gd-ending-bg { position: absolute; inset: 0; background: url('${bgImg}') center/cover no-repeat; opacity: 0.85; }
        #${r.id} .gd-ending-bg::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.85) 100%); }
        #${r.id} .gd-ending-gydus { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%); height: 55vh; max-width: 50vw; object-fit: contain; filter: drop-shadow(0 8px 25px rgba(0,0,0,0.8)) drop-shadow(0 0 30px rgba(255,204,0,0.5)); z-index: 2; }
        #${r.id} .gd-ending-gydus.laser { filter: drop-shadow(0 8px 25px rgba(0,0,0,0.8)) drop-shadow(0 0 50px rgba(255,0,0,0.95)); }
        #${r.id} .gd-ending-content { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 20px; background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.9) 40%); }
        #${r.id} .gd-ending-title { font-size: 36px; font-weight: bold; color: ${isBad ? '#ff3333' : '#ffcc00'}; text-shadow: 3px 3px 0 #000; text-align: center; }
        #${r.id} .gd-ending-text { font-size: 15px; color: #eee; max-width: 700px; line-height: 1.6; text-align: center; font-family: 'Georgia', serif; }
        #${r.id} .gd-ending-stats { font-size: 13px; color: #aaa; background: rgba(0,0,0,0.6); padding: 8px 18px; border-radius: 8px; border: 1px solid #444; }
        #${r.id} .gd-ending-actions { display: flex; gap: 12px; margin-top: 6px; }
        #${r.id} .gd-ending-actions .gd-btn { padding: 10px 22px; font-size: 14px; font-weight: bold; cursor: pointer; border: none; border-radius: 8px; background: #555; color: #fff; }
        #${r.id} .gd-ending-actions .gd-btn-retry { background: #c0392b; color: #fff; }
      </style>
      <div class="gd-ending-stage">
        <div class="gd-ending-bg"></div>
        <img class="gd-ending-gydus ${isLaser ? 'laser' : ''}" src="${gydusImg}" alt="Gydus">
        <div class="gd-ending-content">
          <div class="gd-ending-title">${ending.title}</div>
          <div class="gd-ending-text">${ending.text}</div>
          <div class="gd-ending-stats">Ziua ${s.state.day} / 20 · Răbdare: <strong>${s.state.patience}</strong> · Aură: <strong>${s.state.aura}</strong> · Trust: <strong>${s.state.trust || 20}</strong></div>
          <div class="gd-ending-actions">
            <button class="gd-btn" id="gd-ending-menu">← Meniu (mod)</button>
            ${isBad ? `<button class="gd-btn gd-btn-retry" id="gd-ending-retry">🔄 Încearcă din nou</button>` : ''}
          </div>
        </div>
      </div>
    `;

    const menuBtn = r.querySelector('#gd-ending-menu');
    if (menuBtn) menuBtn.addEventListener('click', () => { stopBadEndSong(s); renderMenu(s); });

    const retryBtn = r.querySelector('#gd-ending-retry');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        stopBadEndSong(s);
        deleteSlot(s.currentSlot);
        s.state = newState(); s.currentDay = 1; s.currentMomentId = '1-m0'; s.mode = 'PLAYING';
        saveToSlot(s, s.currentSlot); renderGame(s);
      });
    }
  }

  // ============================================================
  // ENTRY POINTS
  // ============================================================
  window.startGydusDatingSim = function () {
    session = createSession();
    initDialog(session);
    ensureRoot(session);
    session.modActive = true;
    renderMenu(session);
  };

  window.closeGydusDatingSim = function () {
    if (!session) return;
    if (session.root) session.root.style.display = 'none';
    clearTyping(session);
    stopBGM(session, true);
    stopBadEndSong(session);
    session.modActive = false;
    stopAudioGuard(session);
    if (typeof window.playMenuMusic === 'function') window.playMenuMusic();
  };

})();