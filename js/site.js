/* Reed Interdonato — portfolio interactions. No dependencies. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- nav: scrolled state, active section, clock ---------------- */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 12);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const links = $$('#navList a');
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['launchpad', 'projects', 'timeline', 'skills', 'about', 'contact'].forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });

  const clock = $('#clock');
  const tick = () => {
    const t = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' }).format(new Date());
    clock.innerHTML = `<i></i>Scottsdale, AZ · ${t}`;
  };
  tick(); setInterval(tick, 30000);

  /* ---------------- mobile sheet ---------------- */
  const sheet = $('#sheet'), menuBtn = $('#menuBtn');
  const setSheet = open => {
    sheet.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) $('a', sheet).focus(); else menuBtn.focus({ preventScroll: true });
  };
  menuBtn.addEventListener('click', () => setSheet(true));
  $('#sheetClose').addEventListener('click', () => setSheet(false));
  $$('a', sheet).forEach(a => a.addEventListener('click', () => setSheet(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) setSheet(false); });

  /* ---------------- reveal + count-up ---------------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    $$('[data-count]', e.target).forEach(countUp);
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach(el => io.observe(el));

  function countUp(el) {
    if (el.dataset.done) return; el.dataset.done = 1;
    const end = +el.dataset.count, fmt = n => n.toLocaleString('en-US');
    if (reduce) { el.textContent = fmt(end); return; }
    const t0 = performance.now(), dur = 1300;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(end * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------------- hero figure: every MLB pitch shape ---------------- */
  const COLORS = ['#E0461E', '#C9962C', '#2B4BD8', '#1D8A68'];
  const FAM = { FF: 0, SI: 0, FC: 1, SL: 2, ST: 2, CU: 2, KC: 2, SV: 2, CH: 3, FS: 3 };
  const NAMES = { FF: '4-seam', SL: 'slider', CU: 'curveball', CH: 'changeup' };
  const GNAME = ['fastball', 'cutter', 'breaking ball', 'offspeed'];
  const cv = $('#pitchCanvas'), box = $('#figCanvas'), tip = $('#figTip');
  let pts = [], mine = [], filter = -1, W = 0, H = 0, dpr = 1, t0 = 0, hover = null, raf = 0;

  const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
  const lim = 25;

  function layout() {
    const r = box.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  const pad = () => ({ l: 34, r: 14, t: 14, b: 40 });
  const sx = x => { const p = pad(); return p.l + (x + lim) / (2 * lim) * (W - p.l - p.r); };
  const sy = y => { const p = pad(); return p.t + (lim - y) / (2 * lim) * (H - p.t - p.b); };
  const ease = k => 1 - Math.pow(1 - k, 4);

  function draw(now) {
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const el = reduce ? 1e9 : now - t0;
    const p = pad();
    // grid + axes
    ctx.strokeStyle = '#E4DDCD'; ctx.lineWidth = 1; ctx.font = '11px Inter, system-ui, sans-serif'; ctx.fillStyle = '#857F73';
    for (let v = -20; v <= 20; v += 10) {
      ctx.beginPath(); ctx.moveTo(sx(v) + .5, p.t); ctx.lineTo(sx(v) + .5, H - p.b); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.l, sy(v) + .5); ctx.lineTo(W - p.r, sy(v) + .5); ctx.stroke();
      ctx.textAlign = 'center'; ctx.fillText(v, sx(v), H - p.b + 13);
      ctx.textAlign = 'right'; ctx.fillText(v, p.l - 6, sy(v) + 3);
    }
    ctx.strokeStyle = '#17150F'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx(0) + .5, p.t); ctx.lineTo(sx(0) + .5, H - p.b); ctx.moveTo(p.l, sy(0) + .5); ctx.lineTo(W - p.r, sy(0) + .5); ctx.stroke();
    ctx.fillStyle = '#4F4B43'; ctx.textAlign = 'right';
    ctx.fillText('horizontal break, in  · arm side →', W - p.r, H - 4);
    ctx.save(); ctx.translate(11, p.t); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'right'; ctx.fillText('induced vertical break, in', 0, 0); ctx.restore();

    let busy = false;
    // MLB cloud
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i], k = Math.max(0, Math.min(1, (el - q.d) / 1400)); if (k < 1) busy = true;
      const e = ease(k), x = q.x0 + (sx(q.hb) - q.x0) * e, y = q.y0 + (sy(q.ivb) - q.y0) * e;
      const on = filter < 0 || filter === q.g || (filter === 0 && q.g === 1);
      ctx.globalAlpha = (on ? .55 : .08) * (.35 + .65 * e);
      ctx.fillStyle = k < .6 ? '#B5AC9B' : COLORS[q.g];
      ctx.beginPath(); ctx.arc(x, y, W < 420 ? 1.7 : 2.2, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // my bullpen
    const k2 = Math.max(0, Math.min(1, (el - 2000) / 900)); if (k2 < 1) busy = true;
    for (const m of mine) {
      const on = filter < 0 || filter === m.g;
      ctx.globalAlpha = (on ? 1 : .2) * k2;
      const x = sx(m.hb), y = sy(m.ivb), r = 4.2 * (.6 + .4 * ease(k2));
      ctx.fillStyle = COLORS[m.g]; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#17150F'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, r + 2.4, 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (hover) {
      ctx.strokeStyle = '#17150F'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hover.px, hover.py, 8, 0, 6.283); ctx.stroke();
    }
    if (busy) raf = requestAnimationFrame(draw); else raf = 0;
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };

  function start(data) {
    $('#figN').textContent = `n = ${data.mlb.length.toLocaleString('en-US')}`;
    layout();
    pts = data.mlb.map(([g, hb, ivb], i) => ({ g, hb, ivb, x0: rand() * W, y0: H * (.15 + .7 * rand()), d: 120 + (i % 400) * 2 + rand() * 500 }));
    mine = data.reed.map(([t, hb, ivb, v]) => ({ t, hb, ivb, v, g: FAM[t] ?? 0 }));
    t0 = performance.now(); redraw();
  }

  function startWhenVisible() {
    if (!cv) return;
    const vis = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; vis.disconnect();
      fetch('assets/data/pitches.json').then(r => r.json()).then(start).catch(() => { box.innerHTML = '<p class="mono muted" style="padding:20px">Chart data could not load. See the live lab.</p>'; });
    }, { threshold: .1 });
    vis.observe(box);
  }
  startWhenVisible();

  addEventListener('resize', () => { if (!pts.length) return; layout(); t0 = -1e9; redraw(); });

  box.addEventListener('pointermove', e => {
    if (!pts.length) return;
    const r = box.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 144;
    for (const m of mine) { if (filter >= 0 && filter !== m.g) continue; const d = (sx(m.hb) - mx) ** 2 + (sy(m.ivb) - my) ** 2; if (d < bd) { bd = d; best = { m, mine: true }; } }
    if (!best) { bd = 64; for (const q of pts) { if (filter >= 0 && !(filter === q.g || (filter === 0 && q.g === 1))) continue; const d = (sx(q.hb) - mx) ** 2 + (sy(q.ivb) - my) ** 2; if (d < bd) { bd = d; best = { m: q, mine: false }; } } }
    if (best) {
      const m = best.m, px = sx(m.hb), py = sy(m.ivb);
      hover = { px, py };
      tip.innerHTML = best.mine
        ? `<b>My ${NAMES[m.t] || m.t}</b> · ${m.v.toFixed(1)} mph<br>IVB ${m.ivb.toFixed(1)}″ · HB ${m.hb.toFixed(1)}″`
        : `<b>MLB ${GNAME[m.g]}</b> (pitcher avg)<br>IVB ${m.ivb.toFixed(1)}″ · HB ${m.hb.toFixed(1)}″`;
      tip.style.left = px + 'px'; tip.style.top = py + 'px'; tip.classList.add('on');
    } else { hover = null; tip.classList.remove('on'); }
    redraw();
  });
  box.addEventListener('pointerleave', () => { hover = null; tip.classList.remove('on'); redraw(); });
  $$('.fig .seg button').forEach(b => b.addEventListener('click', () => {
    filter = +b.dataset.g; $$('.fig .seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); redraw();
  }));

  /* ---------------- launchpad: hover peek + in-page viewer ---------------- */
  const peek = $('#peek');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $$('.pad-row').forEach(row => {
    const shot = row.dataset.shot;
    if (fine && shot) {
      row.addEventListener('pointerenter', () => { peek.style.backgroundImage = `url("${shot}")`; peek.classList.add('on'); });
      row.addEventListener('pointerleave', () => peek.classList.remove('on'));
      row.addEventListener('pointermove', e => { peek.style.left = (e.clientX + 210) + 'px'; peek.style.top = e.clientY + 'px'; });
    }
    const open = $('[data-open]', row);
    if (open) open.addEventListener('click', () => openViewer(row.dataset.url, row.dataset.name));
  });
  $$('[data-open-url]').forEach(b => b.addEventListener('click', () => openViewer(b.dataset.openUrl, b.dataset.openName)));

  const viewer = $('#viewer'), frame = $('#vFrame'), load = $('#vLoad'), stage = $('#vStage');
  let lastFocus = null, slowTimer = 0;
  function openViewer(url, name) {
    if (!viewer.showModal) { window.open(url, '_blank', 'noopener'); return; }
    lastFocus = document.activeElement;
    $('#vUrl').textContent = url.replace(/^https?:\/\//, '');
    $('#vTitle').textContent = `Live preview: ${name}`;
    $('#vNew').href = url;
    $('#vLoadTxt').textContent = `Loading ${name}…`;
    load.classList.remove('gone');
    frame.src = url;
    clearTimeout(slowTimer);
    slowTimer = setTimeout(() => { $('#vLoadTxt').innerHTML = `Still loading. <a href="${url}" target="_blank" rel="noopener">Open ${name} in a new tab ↗</a>`; }, 9000);
    viewer.showModal(); document.body.style.overflow = 'hidden';
  }
  frame.addEventListener('load', () => { if (frame.src && frame.src !== 'about:blank') { clearTimeout(slowTimer); load.classList.add('gone'); } });
  const closeViewer = () => viewer.close();
  $('#vClose').addEventListener('click', closeViewer);
  viewer.addEventListener('close', () => { frame.src = 'about:blank'; document.body.style.overflow = ''; clearTimeout(slowTimer); if (lastFocus) lastFocus.focus({ preventScroll: true }); });
  viewer.addEventListener('click', e => { if (e.target === viewer) closeViewer(); });
  $$('.viewer .seg button').forEach(b => b.addEventListener('click', () => {
    $$('.viewer .seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
    stage.classList.toggle('phone', b.dataset.size === 'phone');
  }));

  /* ---------------- rock fight tabs ---------------- */
  const tabs = $$('#rfTabs [role=tab]'), rfImg = $('#rfImg');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[n].focus(); select(n); }
    });
    t.tabIndex = i ? -1 : 0;
  });
  function select(i) {
    const t = tabs[i];
    tabs.forEach(x => { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; });
    rfImg.style.opacity = 0;
    const im = new Image(); im.src = t.dataset.img;
    const swap = () => { rfImg.src = t.dataset.img; rfImg.alt = `Rock Fight Hoops ${t.textContent} page`; rfImg.style.opacity = 1; };
    im.decode ? im.decode().then(swap, swap) : (im.onload = swap);
    $('#rfAddr').textContent = 'rockfightsports.com/#' + t.textContent.toLowerCase();
    $('#rfNote').textContent = t.dataset.note;
  }

  /* ---------------- stuff+ scale ---------------- */
  $$('#stuffScale .pt').forEach(p => { p.style.left = ((+p.dataset.v - 70) / 60 * 100) + '%'; });

  /* ---------------- reviewdle tiles ---------------- */
  const tiles = $$('#tiles i');
  if (tiles.length) {
    const seq = ['r', 'r', 'y', 'g'];
    let n = 0;
    const play = () => {
      tiles.forEach(t => t.className = '');
      n = 0;
      const step = () => {
        if (n >= seq.length) { setTimeout(play, 2600); return; }
        const i = n++, t = tiles[i];
        t.classList.add('flip');
        setTimeout(() => { t.classList.remove('flip'); t.classList.add(seq[i]); }, 200);
        setTimeout(step, 650);
      };
      step();
    };
    const ob = new IntersectionObserver(es => { if (es[0].isIntersecting) { ob.disconnect(); if (reduce) tiles.slice(0, 4).forEach((t, i) => t.classList.add(seq[i])); else play(); } });
    ob.observe($('#tiles'));
  }

  /* ---------------- MST: Kruskal's and lazy Prim's, for real ---------------- */
  const svg = $('#mstSvg');
  if (svg) {
    const V = [[60, 90], [190, 50], [330, 80], [470, 40], [590, 120], [110, 240], [250, 190], [390, 220], [540, 270], [300, 320]];
    const E = [[0,1],[0,5],[1,2],[1,6],[0,6],[2,3],[2,6],[2,7],[3,4],[3,7],[4,7],[4,8],[5,6],[5,9],[6,7],[6,9],[7,8],[7,9],[8,9]]
      .map(([a, b]) => ({ a, b, w: Math.round(Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1]) / 10) }));
    const L = 'ABCDEFGHIJ';
    const ns = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, parent) => { const el = document.createElementNS(ns, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); parent.appendChild(el); return el; };
    E.forEach(e => {
      e.g = mk('g', { class: 'e' }, svg);
      mk('line', { x1: V[e.a][0], y1: V[e.a][1], x2: V[e.b][0], y2: V[e.b][1] }, e.g);
      const t = mk('text', { x: (V[e.a][0] + V[e.b][0]) / 2, y: (V[e.a][1] + V[e.b][1]) / 2 + 4, 'text-anchor': 'middle' }, e.g); t.textContent = e.w;
    });
    const vg = V.map(([x, y], i) => { const g = mk('g', { class: 'v' }, svg); mk('circle', { cx: x, cy: y, r: 14 }, g); const t = mk('text', { x, y: y + 4, 'text-anchor': 'middle' }, g); t.textContent = L[i]; return g; });

    const log = $('#mstLog'), wOut = $('#mstW');
    let timer = 0, running = false;
    const sleep = ms => new Promise(r => { timer = setTimeout(r, reduce ? 0 : ms); });
    const reset = () => { clearTimeout(timer); running = false; E.forEach(e => e.g.setAttribute('class', 'e')); vg.forEach(g => g.setAttribute('class', 'v')); log.textContent = 'Press run to build the tree one edge at a time.'; wOut.textContent = ''; };
    const lbl = e => `${L[e.a]}–${L[e.b]} (${e.w})`;

    async function kruskal(id) {
      const parent = V.map((_, i) => i), size = V.map(() => 1);
      const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
      let total = 0, taken = 0;
      for (const e of [...E].sort((p, q) => p.w - q.w)) {
        if (id !== runId) return;
        e.g.setAttribute('class', 'e try'); log.innerHTML = `Kruskal · lightest edge left: <b>${lbl(e)}</b>`;
        await sleep(420);
        let ra = find(e.a), rb = find(e.b);
        if (ra !== rb) {
          if (size[ra] < size[rb]) [ra, rb] = [rb, ra];
          parent[rb] = ra; size[ra] += size[rb]; total += e.w; taken++;
          e.g.setAttribute('class', 'e ok'); vg[e.a].setAttribute('class', 'v on'); vg[e.b].setAttribute('class', 'v on');
          log.innerHTML = `Kruskal · ${lbl(e)} joins two trees → <b>keep</b>`;
        } else { e.g.setAttribute('class', 'e no'); log.innerHTML = `Kruskal · ${lbl(e)} would make a cycle → skip`; }
        wOut.textContent = `weight ${total}`;
        await sleep(260);
        if (taken === V.length - 1) break;
      }
      E.forEach(e => { if (!e.g.classList.contains('ok')) e.g.setAttribute('class', 'e no'); });
      log.innerHTML = `Kruskal done · <b>${V.length - 1} edges</b>, union-find with path compression + union by size`;
      wOut.textContent = `total ${total}`;
    }
    async function prim(id) {
      const inT = V.map(() => false); let total = 0;
      const pq = [];
      const visit = v => { inT[v] = true; vg[v].setAttribute('class', 'v on'); E.forEach(e => { if (e.a === v || e.b === v) pq.push(e); }); };
      visit(0); log.innerHTML = 'Prim · start at <b>A</b>';
      await sleep(400);
      while (pq.length) {
        if (id !== runId) return;
        pq.sort((p, q) => p.w - q.w); const e = pq.shift();
        if (inT[e.a] && inT[e.b]) { if (!e.g.classList.contains('ok')) e.g.setAttribute('class', 'e no'); continue; }
        e.g.setAttribute('class', 'e try'); log.innerHTML = `Prim · cheapest edge out of the tree: <b>${lbl(e)}</b>`;
        await sleep(420);
        e.g.setAttribute('class', 'e ok'); total += e.w; visit(inT[e.a] ? e.b : e.a);
        wOut.textContent = `weight ${total}`;
        await sleep(240);
      }
      E.forEach(e => { if (!e.g.classList.contains('ok')) e.g.setAttribute('class', 'e no'); });
      log.innerHTML = `Prim done · same tree weight as Kruskal's, from a single growing tree`;
      wOut.textContent = `total ${total}`;
    }
    let runId = 0;
    $$('#mst [data-run]').forEach(b => b.addEventListener('click', () => {
      reset(); runId++;
      if (b.dataset.run === 'kruskal') kruskal(runId); else if (b.dataset.run === 'prim') prim(runId);
    }));
  }

  /* ---------------- trivia ---------------- */
  const Q = [
    ['How far is the pitching rubber from the back of home plate?', ['60 ft 6 in', '58 ft', '62 ft 3 in'], 0],
    ['William & Mary received its royal charter in which year?', ['1776', '1693', '1701'], 1],
    ['Which film won Best Picture at the 1995 Academy Awards?', ['Pulp Fiction', 'The Shawshank Redemption', 'Forrest Gump'], 2],
    ['In golf, what is one stroke under par on a hole called?', ['Birdie', 'Eagle', 'Bogey'], 0],
    ['What does the "S" in SQL stand for?', ['Simple', 'Structured', 'Standard'], 1],
    ['How many outs are in a full nine-inning game for one team?', ['24', '27', '30'], 1]
  ];
  const tq = $('#tq');
  if (tq) {
    let qi = 0, right = 0, asked = 0;
    const ta = $('#ta'), score = $('#tscore');
    const show = () => {
      const [q, opts, ans] = Q[qi % Q.length];
      tq.textContent = q; ta.innerHTML = '';
      opts.forEach((o, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = o;
        b.addEventListener('click', () => {
          asked++; if (i === ans) right++;
          [...ta.children].forEach((x, k) => { x.disabled = true; if (k === ans) x.classList.add('right'); else if (k === i) x.classList.add('wrong'); });
          score.textContent = `${right} / ${asked}`;
        });
        ta.appendChild(b);
      });
    };
    $('#tnext').addEventListener('click', () => { qi++; show(); });
    show();
  }
})();
