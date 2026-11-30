/* Decorative scenery: twinkling stars, string lights and falling snow. */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  /* ---------- Stars ---------- */
  function makeStars() {
    const host = document.getElementById('stars');
    if (!host) return;
    const count = Math.round(Math.min(120, Math.max(40, window.innerWidth / 12)));
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      const r = Math.random();
      const size = r < 0.12 ? 3 : r < 0.5 ? 2 : 1.4;
      s.className = 'star';
      s.style.cssText =
        `left:${(Math.random() * 100).toFixed(2)}%;` +
        `top:${(Math.pow(Math.random(), 1.5) * 72).toFixed(2)}%;` +
        `width:${size}px;height:${size}px;` +
        `--d:${(2.5 + Math.random() * 4).toFixed(2)}s;` +
        `--delay:${(-Math.random() * 6).toFixed(2)}s`;
      frag.appendChild(s);
    }
    host.appendChild(frag);
  }

  /* ---------- String lights ---------- */
  const BULB_COLORS = ['#ff4d4d', '#ffd24d', '#4dd97a', '#5aa9ff', '#ff7ad9', '#ffa64d'];

  function buildLights() {
    const svg = document.getElementById('lights');
    if (!svg) return;
    const w = Math.max(320, document.documentElement.clientWidth);
    if (svg.dataset.w === String(w)) return;
    svg.dataset.w = String(w);

    const top = 4;
    const sag = w < 600 ? 34 : 46;
    const swags = Math.max(2, Math.round(w / 300));
    const seg = w / swags;
    const perSwag = Math.max(4, Math.round(seg / 46));

    let wire = `M0 ${top}`;
    let hooks = '';
    let bulbs = '';
    let colorIndex = 0;

    for (let i = 0; i < swags; i++) {
      const x0 = i * seg;
      const x1 = x0 + seg;
      wire += ` Q${(x0 + seg / 2).toFixed(1)} ${top + 2 * sag} ${x1.toFixed(1)} ${top}`;
      hooks += `<circle class="hook" cx="${x1.toFixed(1)}" cy="${top}" r="3"/>`;

      for (let k = 0; k < perSwag; k++) {
        const t = (k + 0.5) / perSwag;
        const x = x0 + seg * t;
        const y = top + 4 * sag * t * (1 - t);
        const slope = Math.atan2(4 * sag * (1 - 2 * t), seg) * (180 / Math.PI);
        const color = BULB_COLORS[colorIndex++ % BULB_COLORS.length];
        const delay = (-Math.random() * 3).toFixed(2);
        const dur = (2.2 + Math.random() * 1.6).toFixed(2);
        bulbs +=
          `<g class="bulb" style="color:${color};--d:${delay}s;--t:${dur}s" ` +
          `transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(slope * 0.5).toFixed(1)})">` +
          `<rect class="bulb-cap" x="-3.2" y="-1" width="6.4" height="7" rx="1.5"/>` +
          `<ellipse class="bulb-glass" cx="0" cy="13.5" rx="5.4" ry="8.4"/>` +
          `<ellipse class="bulb-shine" cx="-1.8" cy="10.5" rx="1.4" ry="3"/>` +
          `</g>`;
      }
    }

    svg.setAttribute('viewBox', `0 0 ${w} 96`);
    svg.innerHTML = `<path class="wire" d="${wire}"/>${hooks}${bulbs}`;
  }

  /* ---------- Village: fit the far reindeer walk to the visible scene ---------- */
  // The village SVG scales with its height (viewBox centred on x=720, 320 high), so how much
  // of the landscape shows depends on the screen width. The herd (about 180 wide) walks in
  // from just past the right edge to just past the left one, always at the same pace.
  function fitVillage() {
    const village = document.querySelector('.village');
    const svg = village && village.querySelector('svg');
    if (!svg) return;
    const { width, height } = svg.getBoundingClientRect();
    if (!width || !height) return;
    const half = (width * 320) / height / 2;
    const from = Math.round(720 + half + 20);
    const to = Math.round(720 - half - 200);
    const seconds = Math.round((from - to) / 5.4);
    if (village.dataset.walk === `${from}/${to}`) return;
    village.dataset.walk = `${from}/${to}`;
    village.style.setProperty('--walk-from', `${from}px`);
    village.style.setProperty('--walk-to', `${to}px`);
    village.style.setProperty('--walk-time', `${seconds}s`);
  }

  /* ---------- Snow ---------- */
  function startSnow() {
    const canvas = document.getElementById('snow');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let flakes = [];
    let last = 0;
    let wind = 0;

    function makeFlake(anywhere) {
      const r = Math.random() * 2.3 + 0.6;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -6 - Math.random() * 20,
        r,
        vy: 0.22 + r * 0.26 + Math.random() * 0.25,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.4 + Math.random() * 0.9,
        alpha: 0.4 + Math.random() * 0.5,
      };
    }

    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      for (const f of flakes) {
        if (dt) {
          f.sway += f.swaySpeed * dt;
          f.y += f.vy * dt * 60;
          f.x += (Math.sin(f.sway) * 0.35 + wind) * dt * 60;
          if (f.y > h + 6) Object.assign(f, makeFlake(false));
          if (f.x > w + 6) f.x = -6;
          else if (f.x < -6) f.x = w + 6;
        }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(180, (w * h) / 9000) * (reduceMotion ? 0.4 : 1));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
      if (reduceMotion) draw(0);
    }

    function frame(t) {
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;
      wind = Math.sin(t / 7000) * 0.25;
      draw(dt);
      requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener('resize', debounce(resize, 150));
    if (!reduceMotion) requestAnimationFrame(frame);
  }

  makeStars();
  buildLights();
  window.addEventListener('resize', debounce(buildLights, 150));
  fitVillage();
  window.addEventListener('resize', debounce(fitVillage, 150));
  startSnow();
})();
