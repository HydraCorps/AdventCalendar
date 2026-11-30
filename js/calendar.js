/* Advent calendar logic: doors, date locking, the day dialog and saved progress. */
(() => {
  'use strict';

  const CONFIG = window.ADVENT_CALENDAR || {};
  const YEAR = Number(CONFIG.year) || new Date().getFullYear();
  const ENTRIES = new Map((CONFIG.days || []).map((d) => [Number(d.day), d]));
  const TOTAL = 24;

  // Where each window sits (a fixed "shuffle", like a real calendar). The house has a
  // west wing, the main house and an east wing; CSS grid fills each part in this order.
  //   wings: 2 columns x 3 rows, the middle window is a double one
  //   main:  4 columns x 5 rows: a double window on top, and at the bottom the front
  //          door (24) between two tall windows
  // (On narrow screens the wings become 1 column and the main house 3; the same order
  // still fills every gap.)
  const HOUSE = {
    west: [13, 5, 18, 2, 9],
    main: [21, 12, 7, 1, 16, 20, 4, 15, 10, 23, 3, 6, 24, 19],
    east: [11, 8, 22, 17, 14],
  };
  const WIDE = new Set([12, 18, 22]);
  const TALL = { 6: 'l', 19: 'r' };
  const GRAND = 24;
  // These look like real windows (glass, curtains, snow spray); the others are painted shutters.
  const WINDOWS = new Set([1, 4, 6, 12, 18, 19, 22]);
  // What stands behind the glass of each real window (see .glass--* in styles.css).
  const GLASS = { 1: 'candles', 4: 'star', 6: 'candle', 12: 'bridge', 18: 'tree', 19: 'candle', 22: 'cat' };
  const STYLES = ['red', 'green', 'cream', 'mint', 'navy', 'gift', 'tartan'];
  const STYLE_DECOS = {
    red: ['star', 'bell', 'snowflake', 'tree'],
    green: ['snowflake', 'star', 'bell'],
    cream: ['holly', 'tree', 'star'],
    navy: ['star', 'snowflake'],
    window: ['snowflake', 'star'],
    tall: ['wreath'],
    grand: ['wreath'],
  };
  const SPARK_COLORS = ['#ffd76a', '#fff3c4', '#ff7a7a', '#7ae0a0'];

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Test mode: only works when opened from your own computer ---------- */
  const host = location.hostname;
  const isLocal =
    location.protocol === 'file:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.localhost');
  const params = new URLSearchParams(location.search);
  const fakeToday = isLocal ? parseDate(params.get('today')) : null;
  const unlockAll = isLocal && params.has('unlock-all');
  const testMode = Boolean(fakeToday || unlockAll);
  const STORAGE_KEY = testMode ? 'tea-advent:test' : `tea-advent:${YEAR}`;

  function parseDate(value) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : null;
  }

  /* ---------- Dates ---------- */
  const now = () => (fakeToday ? new Date(fakeToday) : new Date());
  const unlockDate = (day) => new Date(YEAR, 11, day); // local midnight, 1–24 December

  function isUnlocked(day) {
    return unlockAll || now() >= unlockDate(day);
  }

  function isToday(day) {
    const n = now();
    return n.getFullYear() === YEAR && n.getMonth() === 11 && n.getDate() === day;
  }

  function daysBetween(from, to) {
    const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round((b - a) / 86400000);
  }

  const validDay = (d) => Number.isInteger(d) && d >= 1 && d <= TOTAL;

  /* ---------- Dutch numbers in words ("Nog drieëntwintig nachtjes slapen") ---------- */
  const NL_UNITS = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien',
    'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien'];
  const NL_TENS = ['', '', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig', 'zeventig', 'tachtig', 'negentig'];

  function dutchNumber(n) {
    if (n < 20) return NL_UNITS[n];
    if (n < 100) {
      const tens = NL_TENS[Math.floor(n / 10)];
      const unit = n % 10;
      if (!unit) return tens;
      // "tweeëntwintig": a trema when the unit ends in an e
      const u = NL_UNITS[unit];
      return u + (u.endsWith('e') ? 'ën' : 'en') + tens;
    }
    if (n < 1000) {
      const h = Math.floor(n / 100);
      const rest = n % 100;
      return (h === 1 ? '' : NL_UNITS[h]) + 'honderd' + (rest ? dutchNumber(rest) : '');
    }
    return String(n);
  }

  // "Nog één nachtje slapen" / "Nog vijf nachtjes slapen"
  const sleepsLeft = (nights) =>
    nights === 1 ? 'Nog één nachtje slapen' : `Nog ${dutchNumber(nights)} nachtjes slapen`;

  /* ---------- Saved progress (this browser only) ---------- */
  const state = loadState();

  function loadState() {
    const s = { opened: [], revealed: [], guesses: {} };
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (_) {
      raw = null;
    }
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.opened)) s.opened = raw.opened.map(Number).filter(validDay);
      if (Array.isArray(raw.revealed)) s.revealed = raw.revealed.map(Number).filter(validDay);
      if (raw.guesses && typeof raw.guesses === 'object') {
        for (const [k, v] of Object.entries(raw.guesses)) {
          if (validDay(Number(k)) && typeof v === 'string') s.guesses[k] = v.slice(0, 500);
        }
      }
    }
    return s;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      /* storage blocked (private mode etc.) - the calendar still works, it just won't remember */
    }
  }

  const isOpened = (day) => isUnlocked(day) && state.opened.includes(day);

  /* ---------- Elements ---------- */
  const $ = (sel) => document.querySelector(sel);
  const houseEl = $('#house');
  const statusEl = $('#status-text');
  const progressEl = $('#progress');
  const toastEl = $('#toast');

  const dlg = $('#day-dialog');
  const dlgKicker = $('#dialog-kicker');
  const dlgImg = $('#dialog-img');
  const dlgMissing = $('#dialog-missing');
  const guessEl = $('#guess');
  const revealBtn = $('#reveal');
  const revealLabel = $('#reveal-label');
  const answerBox = $('#answer');
  const answerText = $('#answer-text');
  const answerNote = $('#answer-note');

  /* ---------- Build the doors ---------- */
  function faceMarkup(day, style, pos) {
    const decos = STYLE_DECOS[TALL[day] ? 'tall' : style];
    let deco = '';
    if (decos) {
      const a = decos[pos % decos.length];
      const b = decos[(pos + 1) % decos.length];
      deco =
        `<svg class="deco deco--a"><use href="#i-${a}"/></svg>` +
        `<svg class="deco deco--b"><use href="#i-${b}"/></svg>`;
    }
    const caption = day === GRAND ? '<span class="grand-caption">kerstavond</span>' : '';
    return `${deco}<span class="num"><span>${day}</span></span>${caption}`;
  }

  function buildDoors() {
    let pos = 0; // running count over the whole house, so neighbouring shutters differ
    let shutter = 0;
    for (const [part, days] of Object.entries(HOUSE)) {
      const frag = document.createDocumentFragment();
      days.forEach((day) => {
        const isWindow = WINDOWS.has(day);
        const style =
          day === GRAND ? 'grand'
          : isWindow ? 'window'
          : STYLES[shutter++ % STYLES.length];
        // windows open as a pair of casements, like the double doors
        const isDouble = WIDE.has(day) || day === GRAND || isWindow;
        const face = faceMarkup(day, style, pos++);
        const leaves = (isDouble ? ['l', 'r'] : ['l'])
          .map(
            (side) =>
              `<span class="leaf leaf--${side}" aria-hidden="true">` +
              `<span class="leaf-front"><span class="face">${face}</span></span>` +
              `<span class="leaf-back"></span></span>`
          )
          .join('');

        const li = document.createElement('li');
        li.className =
          'slot' +
          (WIDE.has(day) ? ' slot--wide' : '') +
          (TALL[day] ? ` slot--tall slot--tall-${TALL[day]}` : '') +
          (day === GRAND ? ' slot--grand' : '') +
          (isWindow ? ' slot--window' : '');
        li.innerHTML =
          `<button type="button" class="door door--${style}${isDouble ? ' door--double' : ''}` +
          `${GLASS[day] ? ` glass--${GLASS[day]}` : ''}" data-day="${day}">` +
          `<span class="door-inside" aria-hidden="true"></span>${leaves}` +
          `<span class="today-badge" aria-hidden="true">vandaag</span></button>`;
        frag.appendChild(li);
      });
      houseEl.querySelector(`[data-part="${part}"]`).replaceChildren(frag);
    }
  }

  function ensureThumb(btn, day) {
    const inside = btn.querySelector('.door-inside');
    if (inside.childElementCount || inside.classList.contains('no-thumb')) return;
    const entry = ENTRIES.get(day);
    if (!entry || !entry.image) {
      inside.classList.add('no-thumb');
      return;
    }
    const img = new Image();
    img.className = 'thumb';
    img.alt = '';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      img.remove();
      inside.classList.add('no-thumb');
    });
    img.src = entry.image;
    inside.appendChild(img);
  }

  function updateDoors() {
    houseEl.querySelectorAll('.door').forEach((btn) => {
      const day = Number(btn.dataset.day);
      const unlocked = isUnlocked(day);
      const open = isOpened(day);
      const today = isToday(day);

      btn.classList.toggle('is-locked', !unlocked);
      btn.classList.toggle('is-open', open);
      btn.classList.toggle('is-today', today);
      btn.classList.toggle('is-waiting', unlocked && !open && !today && !unlockAll);
      btn.parentElement.classList.toggle('slot--open', open);
      btn.parentElement.classList.toggle('slot--today', today);

      if (open) {
        ensureThumb(btn, day);
        btn.setAttribute('aria-label', `Day ${day}: opened. Show the label again`);
      } else if (unlocked) {
        btn.setAttribute('aria-label', `Day ${day}: open this door`);
      } else {
        btn.setAttribute('aria-label', `Day ${day}: locked until ${day} December`);
      }
      btn.setAttribute('aria-disabled', String(!unlocked));
    });
  }

  /* ---------- Status texts ---------- */
  function updateStatus() {
    const n = now();
    const dec1 = unlockDate(1);
    const waiting = [];
    for (let d = 1; d <= TOTAL; d++) if (isUnlocked(d) && !isOpened(d)) waiting.push(d);

    let text;
    if (unlockAll) {
      text = 'Test mode: every door is unlocked.';
    } else if (n < dec1) {
      const nights = daysBetween(n, dec1);
      text =
        nights === 1
          ? `${sleepsLeft(1)}… the first door opens tomorrow!`
          : `${sleepsLeft(nights)}… the first door opens on 1 December.`;
    } else if (n.getFullYear() === YEAR && n.getMonth() === 11 && n.getDate() <= TOTAL) {
      const d = n.getDate();
      if (!isOpened(d)) {
        const earlier = waiting.length - 1;
        text =
          d === TOTAL
            ? 'Kerstavond! The very last door is waiting for you.'
            : `Dag ${d}: a new door is waiting for you!`;
        if (earlier > 0) text += ` (Plus ${earlier} earlier ${earlier === 1 ? 'door' : 'doors'}.)`;
      } else if (waiting.length) {
        text = `${waiting.length} earlier ${waiting.length === 1 ? 'door is' : 'doors are'} still closed. Time to catch up!`;
      } else if (d === TOTAL) {
        text = 'Vrolijk kerstfeest! Every door is open.';
      } else {
        text = "Today's door is open. Tot morgen!";
      }
    } else {
      text = waiting.length
        ? `Vrolijk kerstfeest! ${waiting.length} ${waiting.length === 1 ? 'door is' : 'doors are'} still waiting.`
        : 'Vrolijk kerstfeest en een gelukkig nieuwjaar!';
    }
    statusEl.textContent = text;
  }

  function updateProgress() {
    const opened = Array.from({ length: TOTAL }, (_, i) => i + 1).filter(isOpened).length;
    const revealed = state.revealed.filter(isOpened).length;
    let text = opened === 0 ? 'No doors opened yet' : `${opened} of ${TOTAL} doors opened`;
    if (revealed) text += ` · ${revealed} ${revealed === 1 ? 'answer' : 'answers'} revealed`;
    progressEl.textContent = text;
  }

  function refresh() {
    updateDoors();
    updateStatus();
    updateProgress();
  }

  /* ---------- Little effects ---------- */
  let toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3400);
  }

  function wiggle(btn) {
    btn.classList.remove('wiggle');
    void btn.offsetWidth; // restart the animation
    btn.classList.add('wiggle');
  }

  function sparkle(target) {
    if (reduceMotion) return;
    const count = 14;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 38 + Math.random() * 42;
      const color = SPARK_COLORS[i % SPARK_COLORS.length];
      s.className = 'spark';
      s.style.background = color;
      s.style.color = color;
      s.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      s.style.setProperty('--dy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      target.appendChild(s);
      setTimeout(() => s.remove(), 950);
    }
  }

  function lockedMessage(day) {
    const nights = Math.max(1, daysBetween(now(), unlockDate(day)));
    return `${sleepsLeft(nights)}! Door ${day} opens on ${day} December.`;
  }

  /* ---------- Door clicks ---------- */
  houseEl.addEventListener('click', (event) => {
    const btn = event.target.closest('.door');
    if (!btn) return;
    const day = Number(btn.dataset.day);

    if (!isUnlocked(day)) {
      wiggle(btn);
      toast(lockedMessage(day));
      return;
    }

    if (btn.classList.contains('is-open')) {
      openDialog(day);
      return;
    }

    ensureThumb(btn, day);
    btn.classList.add('is-open');
    btn.parentElement.classList.add('slot--open');
    if (!state.opened.includes(day)) state.opened.push(day);
    saveState();
    sparkle(btn);
    refresh();
    setTimeout(() => openDialog(day), reduceMotion ? 0 : 750);
  });

  /* ---------- Day dialog ---------- */
  let currentDay = null;

  function showMissing(message) {
    dlgImg.hidden = true;
    dlgMissing.hidden = false;
    dlgMissing.textContent = message;
  }

  dlgImg.addEventListener('error', () => {
    if (currentDay === null || !dlgImg.getAttribute('src')) return;
    showMissing(`Couldn't load the picture "${dlgImg.getAttribute('src')}".`);
  });

  function setRevealed(on) {
    answerBox.hidden = !on;
    revealBtn.setAttribute('aria-expanded', String(on));
    revealLabel.textContent = on ? 'Hide answer' : 'Show answer';
  }

  function openDialog(day) {
    if (!isUnlocked(day)) return;
    const entry = ENTRIES.get(day) || {};
    currentDay = day;

    dlgKicker.textContent = `Dag ${day} · ${day} december`;
    dlgMissing.hidden = true;
    dlgImg.hidden = false;
    dlgImg.removeAttribute('src');
    dlgImg.alt = `Tea bag label for day ${day}`;
    if (entry.image) dlgImg.src = entry.image;
    else showMissing('No picture added for this day yet.');

    guessEl.value = state.guesses[day] || '';
    answerText.textContent = entry.answer || 'No answer added for this day yet.';
    answerNote.textContent = entry.note || '';
    answerNote.hidden = !entry.note;
    setRevealed(state.revealed.includes(day));

    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function closeDialog() {
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  }

  function saveGuess() {
    if (currentDay === null) return;
    const value = guessEl.value.trim();
    if (value) state.guesses[currentDay] = guessEl.value.slice(0, 500);
    else delete state.guesses[currentDay];
    saveState();
  }

  let guessTimer;
  guessEl.addEventListener('input', () => {
    clearTimeout(guessTimer);
    guessTimer = setTimeout(saveGuess, 300);
  });

  revealBtn.addEventListener('click', () => {
    if (currentDay === null) return;
    const on = revealBtn.getAttribute('aria-expanded') !== 'true';
    setRevealed(on);
    if (on) {
      if (!state.revealed.includes(currentDay)) state.revealed.push(currentDay);
      sparkle(revealBtn);
      answerBox.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      state.revealed = state.revealed.filter((d) => d !== currentDay);
    }
    saveState();
    updateProgress();
  });

  $('#dialog-close').addEventListener('click', closeDialog);

  // Close when clicking the dimmed backdrop (but not when a drag merely ends there).
  let downOnBackdrop = false;
  dlg.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === dlg; });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg && downOnBackdrop) closeDialog();
  });

  dlg.addEventListener('close', () => {
    clearTimeout(guessTimer);
    saveGuess();
    currentDay = null;
    refresh();
  });

  /* ---------- Test badge ---------- */
  if (testMode) {
    const badge = $('#test-badge');
    $('#test-badge-text').textContent = unlockAll
      ? 'Test mode · all doors unlocked'
      : `Test mode · pretending it's ${fakeToday.getDate()} ${fakeToday.toLocaleString('en', { month: 'long' })} ${fakeToday.getFullYear()}`;
    badge.hidden = false;
    $('#test-reset').addEventListener('click', () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
      location.reload();
    });
  }

  /* ---------- Go! ---------- */
  if (CONFIG.title) {
    $('#title').textContent = CONFIG.title;
    document.title = CONFIG.title;
  }
  if (CONFIG.subtitle) $('#subtitle').textContent = CONFIG.subtitle;

  buildDoors();
  houseEl.classList.add('no-anim');
  refresh();
  requestAnimationFrame(() => requestAnimationFrame(() => houseEl.classList.remove('no-anim')));

  // If the page stays open overnight, the next door unlocks by itself.
  if (!fakeToday) setInterval(refresh, 60 * 1000);
})();
