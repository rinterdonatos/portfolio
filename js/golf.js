/* Practice green: a three-hole putting game. Canvas, no dependencies.
   Drag back to aim (slingshot style) or use the keyboard. Walls bounce,
   sand slows the ball, water costs a stroke and replays from the last lie. */
(() => {
  'use strict';
  const cv = document.getElementById('golfCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const $ = id => document.getElementById(id);
  const hud = { hole: $('gHole'), par: $('gPar'), strokes: $('gStrokes'), pow: $('gPow'), msg: $('gMsg') };

  // Courses are authored in landscape (1000 x 560). On narrow screens the
  // whole layout is transposed into portrait so it stays big enough to play.
  const LW = 1000, LH = 560, BR = 9, CUP = 15, WALL = 22;
  const HOLES = [
    { name: 'The opener', par: 2, tee: [130, 280], cup: [860, 280],
      walls: [[470, 190, 60, 180]], sand: [], water: [], posts: [] },
    { name: 'The dogleg', par: 3, tee: [130, 460], cup: [870, 110],
      walls: [[330, 210, 30, 350], [640, 0, 30, 320]], sand: [[430, 30, 140, 90]], water: [], posts: [[500, 440, 24]] },
    { name: 'Over the water', par: 3, tee: [120, 280], cup: [880, 280],
      walls: [[300, 120, 26, 110], [300, 330, 26, 110]], sand: [[770, 390, 170, 100]],
      water: [[440, 0, 130, 232], [440, 328, 130, 232]], posts: [[700, 280, 30]] }
  ];

  let portrait = false, W = LW, H = LH, scale = 1, dpr = 1;
  let hi = 0, hole, ball, vel, lastLie, strokes = 0, scores = [null, null, null];
  let aim = 0, power = .5, dragging = null, sinking = 0, done = false, raf = 0, last = 0, busy = false;

  const T = ([x, y]) => portrait ? [y, x] : [x, y];
  const TR = ([x, y, w, h]) => portrait ? [y, x, h, w] : [x, y, w, h];
  function build(i) {
    const s = HOLES[i];
    return {
      name: s.name, par: s.par, tee: T(s.tee), cup: T(s.cup),
      walls: s.walls.map(TR), sand: s.sand.map(TR), water: s.water.map(TR),
      posts: s.posts.map(([x, y, r]) => [...T([x, y]), r])
    };
  }

  function size() {
    const box = cv.parentElement.getBoundingClientRect();
    const wantPortrait = box.width < 620;
    const flip = wantPortrait !== portrait;
    portrait = wantPortrait;
    W = portrait ? LH : LW; H = portrait ? LW : LH;
    dpr = Math.min(2, devicePixelRatio || 1);
    scale = box.width / W;
    cv.width = Math.round(W * scale * dpr); cv.height = Math.round(H * scale * dpr);
    cv.style.height = (H * scale) + 'px';
    if (flip && hole) {               // re-orient the hole and the ball in place
      hole = build(hi);
      ball = [ball[1], ball[0]]; vel = [vel[1], vel[0]]; lastLie = [lastLie[1], lastLie[0]];
      aim = Math.atan2(Math.cos(aim), Math.sin(aim));
    }
    draw();
  }

  function startHole(i) {
    hi = i; hole = build(i); ball = [...hole.tee]; lastLie = [...ball]; vel = [0, 0];
    strokes = 0; sinking = 0; done = false;
    aim = Math.atan2(hole.cup[1] - ball[1], hole.cup[0] - ball[0]); power = .5;
    msg(); updateHud(); draw();
  }
  function newRound() { scores = [null, null, null]; renderCard(); startHole(0); }

  function updateHud() {
    hud.hole.textContent = `${hi + 1} / 3`;
    hud.par.textContent = hole.par;
    hud.strokes.textContent = strokes;
    hud.pow.style.width = (power * 100) + '%';
  }
  function renderCard() {
    let tot = 0, all = true;
    scores.forEach((s, i) => {
      const td = $('s' + i); td.className = '';
      if (s == null) { td.textContent = '–'; all = false; return; }
      td.textContent = s; tot += s;
      if (s < HOLES[i].par) td.className = 'under'; else if (s > HOLES[i].par) td.className = 'over';
    });
    $('sT').textContent = scores.some(s => s != null) ? tot : '–';
    return all ? tot : null;
  }
  function msg(title, sub, btn) {
    if (!title) { hud.msg.classList.remove('on'); hud.msg.innerHTML = ''; return; }
    hud.msg.innerHTML = `<b>${title}</b><span>${sub || ''}</span>` + (btn ? `<button class="btn" type="button">${btn.label}</button>` : '');
    hud.msg.classList.add('on');
    if (btn) hud.msg.querySelector('button').addEventListener('click', btn.go);
  }
  const NAMES = { '-2': 'Eagle', '-1': 'Birdie', '0': 'Par', '1': 'Bogey', '2': 'Double bogey' };

  /* ---------------- physics ---------------- */
  const inRect = (p, [x, y, w, h], pad = 0) => p[0] > x - pad && p[0] < x + w + pad && p[1] > y - pad && p[1] < y + h + pad;

  function collideRect(r, rest) {
    const [x, y, w, h] = r;
    const cx = Math.max(x, Math.min(ball[0], x + w)), cy = Math.max(y, Math.min(ball[1], y + h));
    let dx = ball[0] - cx, dy = ball[1] - cy, d = Math.hypot(dx, dy);
    if (d >= BR) return;
    if (d === 0) { // centre inside the block: push out along the shallowest axis
      const pen = [ball[0] - x, x + w - ball[0], ball[1] - y, y + h - ball[1]], m = Math.min(...pen), k = pen.indexOf(m);
      dx = [-1, 1, 0, 0][k]; dy = [0, 0, -1, 1][k]; d = 1;
      ball[0] += dx * (m + BR); ball[1] += dy * (m + BR);
    } else { ball[0] = cx + dx / d * BR; ball[1] = cy + dy / d * BR; }
    const nx = dx / d, ny = dy / d, vn = vel[0] * nx + vel[1] * ny;
    if (vn < 0) { vel[0] -= (1 + rest) * vn * nx; vel[1] -= (1 + rest) * vn * ny; }
  }
  function collidePost([px, py, r]) {
    const dx = ball[0] - px, dy = ball[1] - py, d = Math.hypot(dx, dy);
    if (d >= r + BR || d === 0) return;
    const nx = dx / d, ny = dy / d;
    ball[0] = px + nx * (r + BR); ball[1] = py + ny * (r + BR);
    const vn = vel[0] * nx + vel[1] * ny;
    if (vn < 0) { vel[0] -= 1.8 * vn * nx; vel[1] -= 1.8 * vn * ny; }
  }

  function step(dt) {
    if (sinking) { sinking = Math.min(1, sinking + dt * 3); if (sinking >= 1) holed(); return; }
    const speed = Math.hypot(...vel);
    if (speed === 0) return;
    const sub = Math.ceil(speed * dt / 4);           // sub-steps keep fast putts from tunnelling
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      ball[0] += vel[0] * h; ball[1] += vel[1] * h;
      // borders
      if (ball[0] < WALL + BR) { ball[0] = WALL + BR; vel[0] = Math.abs(vel[0]) * .7; }
      if (ball[0] > W - WALL - BR) { ball[0] = W - WALL - BR; vel[0] = -Math.abs(vel[0]) * .7; }
      if (ball[1] < WALL + BR) { ball[1] = WALL + BR; vel[1] = Math.abs(vel[1]) * .7; }
      if (ball[1] > H - WALL - BR) { ball[1] = H - WALL - BR; vel[1] = -Math.abs(vel[1]) * .7; }
      hole.walls.forEach(r => collideRect(r, .7));
      hole.posts.forEach(collidePost);
      if (hole.water.some(r => inRect(ball, r))) { if (simMode) { simWater = true; return; } splash(); return; }
      // the cup: slow enough drops, fast lips out
      const dx = hole.cup[0] - ball[0], dy = hole.cup[1] - ball[1], dc = Math.hypot(dx, dy), v = Math.hypot(...vel);
      if (dc < CUP - 3) {
        if (v < 560) { vel = [0, 0]; ball = [...hole.cup]; sinking = .01; return; }
        const k = .55; vel[0] *= k; vel[1] *= k;                      // lip out
        vel[0] += -dy / dc * 60; vel[1] += dx / dc * 60;
      } else if (dc < CUP + 16 && v < 260) { vel[0] += dx / dc * 900 * h; vel[1] += dy / dc * 900 * h; } // cup break
    }
    // friction: rolling resistance plus a speed-proportional drag, more in sand
    const inSand = hole.sand.some(r => inRect(ball, r));
    const v = Math.hypot(...vel), drag = inSand ? 3.4 : .9, roll = inSand ? 140 : 55;
    const nv = Math.max(0, v - (roll + drag * v) * dt);
    if (nv < 7) { vel = [0, 0]; lastLie = [...ball]; aim = Math.atan2(hole.cup[1] - ball[1], hole.cup[0] - ball[0]); }
    else { vel[0] *= nv / v; vel[1] *= nv / v; }
  }

  function splash() {
    strokes++; vel = [0, 0]; ball = [...lastLie]; updateHud();
    msg('Splash', 'One-stroke penalty. Replay from where you were.');
    setTimeout(() => msg(), 1300);
  }
  function holed() {
    sinking = 0; done = true; scores[hi] = strokes;
    const total = renderCard(), diff = strokes - hole.par;
    const name = strokes === 1 ? 'Hole in one!' : (NAMES[diff] || (diff > 0 ? `+${diff}` : `${diff}`));
    if (hi < HOLES.length - 1) {
      msg(name, `${strokes} stroke${strokes > 1 ? 's' : ''} on a par ${hole.par}.`, { label: 'Next hole →', go: () => startHole(hi + 1) });
    } else {
      const toPar = total - 8, rel = toPar === 0 ? 'even par' : toPar > 0 ? `${toPar} over par` : `${-toPar} under par`;
      const verdict = toPar < 0 ? 'Better than scratch.' : toPar === 0 ? 'Scratch golf. Respect.' : 'Fun round. Play it again?';
      msg(`${total} strokes, ${rel}`, verdict, { label: 'New round', go: newRound });
    }
  }

  /* ---------------- input ---------------- */
  const atRest = () => !done && !sinking && vel[0] === 0 && vel[1] === 0;
  function shoot() {
    if (!atRest() || power < .04) return;
    const sp = 120 + power * 1180;
    vel = [Math.cos(aim) * sp, Math.sin(aim) * sp];
    lastLie = [...ball]; strokes++; updateHud(); msg(); loop();
  }
  const toLogical = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
  cv.addEventListener('pointerdown', e => {
    if (!atRest()) return;
    cv.setPointerCapture(e.pointerId); dragging = toLogical(e); msg(); loop();
  });
  cv.addEventListener('pointermove', e => {
    if (!dragging) return;
    const p = toLogical(e), dx = dragging[0] - p[0], dy = dragging[1] - p[1], d = Math.hypot(dx, dy);
    if (d > 6) { aim = Math.atan2(dy, dx); power = Math.min(1, d / 220); updateHud(); }
  });
  const release = () => { if (!dragging) return; dragging = null; shoot(); };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', () => { dragging = null; });
  cv.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { aim += (k === 'ArrowLeft' ? -1 : 1) * Math.PI / 90 * (e.shiftKey ? 5 : 1); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { power = Math.max(0, Math.min(1, power + (k === 'ArrowUp' ? .05 : -.05))); }
    else if (k === ' ' || k === 'Enter') { if (done && hud.msg.querySelector('button')) hud.msg.querySelector('button').click(); else shoot(); }
    else return;
    e.preventDefault(); updateHud(); draw();
  });
  $('gRetry').addEventListener('click', () => { scores[hi] = null; renderCard(); startHole(hi); cv.focus({ preventScroll: true }); });
  $('gNew').addEventListener('click', () => { newRound(); cv.focus({ preventScroll: true }); });

  /* ---------------- drawing ---------------- */
  function stripes() {
    const n = 10, horizontal = portrait;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? '#79B36A' : '#72AC64';
      if (horizontal) ctx.fillRect(0, i * H / n, W, H / n + 1); else ctx.fillRect(i * W / n, 0, W / n + 1, H);
    }
  }
  function draw() {
    if (!hole) return;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.fillStyle = '#3E7A4C'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(WALL, WALL, W - 2 * WALL, H - 2 * WALL); ctx.clip(); stripes(); ctx.restore();
    // sand
    hole.sand.forEach(([x, y, w, h]) => {
      ctx.fillStyle = '#E8D7A8'; rr(x, y, w, h, 30); ctx.fill();
      ctx.fillStyle = 'rgba(160,130,70,.25)';
      for (let i = 0; i < 40; i++) { const px = x + 10 + ((i * 53) % (w - 20)), py = y + 8 + ((i * 29) % (h - 16)); ctx.fillRect(px, py, 2, 2); }
    });
    // water
    hole.water.forEach(([x, y, w, h]) => {
      ctx.fillStyle = '#4F8FC6'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        const vertical = h > w;
        for (let t = 0; t <= 1; t += .05) {
          const a = vertical ? x + w * (k + .5) / 6 + Math.sin(t * 12 + k) * 3 : x + w * t;
          const b = vertical ? y + h * t : y + h * (k + .5) / 6 + Math.sin(t * 12 + k) * 3;
          t ? ctx.lineTo(a, b) : ctx.moveTo(a, b);
        }
        ctx.stroke();
      }
    });
    // walls and posts
    hole.walls.forEach(([x, y, w, h]) => { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 4, y + 5, w, h); ctx.fillStyle = '#E9E1CF'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#B9AE96'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h); });
    hole.posts.forEach(([x, y, r]) => { ctx.fillStyle = 'rgba(0,0,0,.18)'; circle(x + 4, y + 5, r); ctx.fill(); ctx.fillStyle = '#E9E1CF'; circle(x, y, r); ctx.fill(); ctx.strokeStyle = '#B9AE96'; ctx.lineWidth = 1.5; ctx.stroke(); });
    // border rail and the fringe outside it sit on top of hazards that run edge to edge
    ctx.fillStyle = '#3E7A4C'; ctx.fillRect(0, 0, W, WALL - 4); ctx.fillRect(0, H - WALL + 4, W, WALL - 4); ctx.fillRect(0, 0, WALL - 4, H); ctx.fillRect(W - WALL + 4, 0, WALL - 4, H);
    ctx.strokeStyle = '#E9E1CF'; ctx.lineWidth = 8; ctx.strokeRect(WALL - 4, WALL - 4, W - 2 * WALL + 8, H - 2 * WALL + 8);
    // tee marker
    ctx.fillStyle = 'rgba(255,255,255,.35)'; circle(hole.tee[0], hole.tee[1], 18); ctx.fill();
    // cup + flag
    const [cx, cy] = hole.cup;
    ctx.fillStyle = '#9CCB8B'; circle(cx, cy, CUP + 8); ctx.fill();
    ctx.fillStyle = '#17150F'; circle(cx, cy, CUP); ctx.fill();
    if (!sinking && !done) {
      ctx.strokeStyle = '#F5F1E8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 70); ctx.stroke();
      ctx.fillStyle = '#E0461E'; ctx.beginPath(); ctx.moveTo(cx, cy - 70); ctx.lineTo(cx + 34, cy - 60); ctx.lineTo(cx, cy - 50); ctx.fill();
    }
    // aim guide
    if (atRest()) {
      const len = 30 + power * 200;
      ctx.setLineDash([2, 9]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ball[0], ball[1]); ctx.lineTo(ball[0] + Math.cos(aim) * len, ball[1] + Math.sin(aim) * len); ctx.stroke();
      ctx.setLineDash([]);
      if (dragging) { ctx.strokeStyle = 'rgba(23,21,15,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ball[0], ball[1]); ctx.lineTo(ball[0] - Math.cos(aim) * power * 90, ball[1] - Math.sin(aim) * power * 90); ctx.stroke(); }
    }
    // ball
    if (!done) {
      const r = BR * (1 - sinking * .8);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; circle(ball[0] + 2, ball[1] + 3, r); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; circle(ball[0], ball[1], r); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
    }
    // hole label
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '600 15px Inter, system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`Hole ${hi + 1} · ${hole.name} · Par ${hole.par}`, W - WALL - 12, H - WALL - 12);
  }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

  function frame(t) {
    const dt = Math.min(.033, (t - last) / 1000 || .016); last = t;
    step(dt); draw();
    const moving = sinking || vel[0] || vel[1] || dragging;
    raf = moving ? requestAnimationFrame(frame) : 0;
  }
  function loop() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  new ResizeObserver(() => size()).observe(cv.parentElement);
  newRound();
  size();
  // expose a tiny hook for automated checks
  // simulate a putt without touching the visible game (used by automated checks)
  let simMode = false, simWater = false;
  function simFrom(pos, a, p) {
    const save = [ball, vel, lastLie, sinking, aim];
    ball = [...pos]; const sp = 120 + p * 1180; vel = [Math.cos(a) * sp, Math.sin(a) * sp]; sinking = 0;
    simMode = true; simWater = false;
    let res = 'stop';
    for (let n = 0; n < 4000; n++) {
      step(1 / 60);
      if (sinking) { res = 'in'; break; }
      if (simWater) { res = 'water'; break; }
      if (!vel[0] && !vel[1]) break;
    }
    const out = { res, pos: [...ball] };
    simMode = false; [ball, vel, lastLie, sinking, aim] = save;
    return out;
  }
  window.__golf = { sim: simFrom, tee: () => [...hole.tee], setHole: i => startHole(i), state: () => ({ hole: hi, strokes, ball: [...ball], vel: [...vel], done, scores: [...scores], portrait }), shoot: (a, p) => { aim = a; power = p; shoot(); } };
})();
