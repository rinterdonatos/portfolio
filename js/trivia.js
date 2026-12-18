/* Trivia night: a 3 x 3 board in the spirit of the classic quiz-show format.
   Right answers add the clue's value, wrong answers subtract it. */
(() => {
  'use strict';
  const board = document.getElementById('jBoard');
  if (!board) return;
  const $ = id => document.getElementById(id);

  const CATS = [
    { name: 'Sports', clues: [
      { v: 100, q: 'How many players does each basketball team have on the court at once?', a: ['5', '6', '7', '4'], c: 0 },
      { v: 200, q: 'Which golfer has won the most men\u2019s major championships, with 18?', a: ['Tiger Woods', 'Jack Nicklaus', 'Walter Hagen', 'Ben Hogan'], c: 1 },
      { v: 300, q: 'Who threw the only perfect game in World Series history, in 1956?', a: ['Sandy Koufax', 'Bob Gibson', 'Don Larsen', 'Whitey Ford'], c: 2 } ] },
    { name: 'At the Movies', clues: [
      { v: 100, q: 'Which 1997 film became the first ever to earn $1 billion at the worldwide box office?', a: ['Jurassic Park', 'Independence Day', 'The Lion King', 'Titanic'], c: 3 },
      { v: 200, q: 'What was the first animated film nominated for the Academy Award for Best Picture?', a: ['Beauty and the Beast', 'Toy Story', 'Snow White and the Seven Dwarfs', 'The Lion King'], c: 0 },
      { v: 300, q: 'Which film won Best Picture at the very first Academy Awards?', a: ['The Jazz Singer', 'Wings', 'Sunrise', 'Metropolis'], c: 1 } ] },
    { name: 'World & Science', clues: [
      { v: 100, q: 'What is the capital city of Australia?', a: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], c: 2 },
      { v: 200, q: 'Which planet has the shortest day in the solar system, at under 10 hours?', a: ['Mercury', 'Jupiter', 'Earth', 'Neptune'], c: 1 },
      { v: 300, q: 'Who was the first person to win Nobel Prizes in two different sciences?', a: ['Albert Einstein', 'Linus Pauling', 'Niels Bohr', 'Marie Curie'], c: 3 } ] }
  ];
  const TOTAL = CATS.length * 3, MAX = CATS.reduce((s, c) => s + c.clues.reduce((t, k) => t + k.v, 0), 0);
  let score = 0, done = new Set(), open = null, opener = null;

  function build() {
    board.innerHTML = '';
    CATS.forEach((cat, ci) => {
      const col = document.createElement('div'); col.className = 'jep-col'; col.setAttribute('role', 'row');
      col.innerHTML = `<div class="jep-cat" role="columnheader">${cat.name}</div>`;
      cat.clues.forEach((cl, qi) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'jep-cell'; b.dataset.key = `${ci}-${qi}`;
        b.setAttribute('role', 'gridcell');
        b.setAttribute('aria-label', `${cat.name} for ${cl.v}`);
        b.innerHTML = `<span>${cl.v}</span>`;
        b.addEventListener('click', () => reveal(ci, qi, b));
        col.appendChild(b);
      });
      board.appendChild(col);
    });
  }

  function updateScore() {
    $('jScore').textContent = score.toLocaleString('en-US');
    $('jScore').classList.toggle('neg', score < 0);
    const left = TOTAL - done.size;
    $('jLeft').textContent = left ? `${left} clue${left > 1 ? 's' : ''} left` : 'Board cleared';
  }

  function reveal(ci, qi, btn) {
    const key = `${ci}-${qi}`;
    if (done.has(key) || open) return;
    open = { ci, qi, key }; opener = btn;
    const cl = CATS[ci].clues[qi];
    $('jMeta').textContent = `${CATS[ci].name} · ${cl.v}`;
    $('jQ').textContent = cl.q;
    $('jRes').textContent = ''; $('jRes').className = 'jep-result';
    $('jBack').hidden = true;
    const opts = $('jOpts'); opts.innerHTML = '';
    cl.a.forEach((txt, i) => {
      const o = document.createElement('button');
      o.type = 'button'; o.className = 'jep-opt';
      o.innerHTML = `<i>${'ABCD'[i]}</i>${txt}`;
      o.addEventListener('click', () => answer(i));
      opts.appendChild(o);
    });
    const clue = $('jClue');
    clue.style.top = board.offsetTop + 'px';
    clue.style.minHeight = board.offsetHeight + 'px';
    clue.hidden = false;
    requestAnimationFrame(() => { $('jClue').classList.add('on'); opts.firstChild.focus({ preventScroll: true }); });
  }

  function answer(i) {
    if (!open || open.answered) return;
    open.answered = true;
    const cl = CATS[open.ci].clues[open.qi], right = i === cl.c;
    score += right ? cl.v : -cl.v;
    done.add(open.key);
    [...$('jOpts').children].forEach((o, k) => {
      o.disabled = true;
      if (k === cl.c) o.classList.add('right'); else if (k === i) o.classList.add('wrong');
    });
    const res = $('jRes');
    res.textContent = right ? `Correct! +${cl.v}` : `Not quite. The answer is ${cl.a[cl.c]}. \u2212${cl.v}`;
    res.className = 'jep-result ' + (right ? 'ok' : 'bad');
    opener.classList.add('used', right ? 'got' : 'miss');
    opener.disabled = true;
    opener.innerHTML = `<span>${right ? '\u2713' : '\u2717'}</span>`;
    opener.setAttribute('aria-label', `${CATS[open.ci].name} for ${cl.v}, answered ${right ? 'correctly' : 'incorrectly'}`);
    updateScore();
    const back = $('jBack'); back.hidden = false;
    back.textContent = done.size === TOTAL ? 'See final score' : 'Back to the board';
    back.focus({ preventScroll: true });
  }

  function close() {
    $('jClue').classList.remove('on');
    setTimeout(() => { $('jClue').hidden = true; }, 250);
    open = null;
    if (done.size === TOTAL) finish();
    else {
      const next = board.querySelector('.jep-cell:not(.used)');
      (next || board).focus({ preventScroll: true });
    }
  }

  function finish() {
    const right = board.querySelectorAll('.jep-cell.got').length;
    $('jFinalScore').textContent = score.toLocaleString('en-US');
    let line;
    if (score === MAX) line = 'A perfect board. We should be on the same trivia team.';
    else if (score >= MAX * .6) line = `${right} of 9 right. That would win most trivia nights.`;
    else if (score > 0) line = `${right} of 9 right. A respectable night out.`;
    else line = `${right} of 9 right. Tough board. Run it back?`;
    $('jFinalMsg').textContent = line;
    $('jFinal').hidden = false;
    requestAnimationFrame(() => $('jFinal').classList.add('on'));
    $('jAgain').focus({ preventScroll: true });
  }

  function restart() {
    score = 0; done = new Set(); open = null;
    $('jFinal').classList.remove('on'); $('jFinal').hidden = true;
    $('jClue').classList.remove('on'); $('jClue').hidden = true;
    build(); updateScore();
    board.querySelector('.jep-cell').focus({ preventScroll: true });
  }

  $('jBack').addEventListener('click', close);
  $('jAgain').addEventListener('click', restart);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open && open.answered) close(); });
  build(); updateScore();
  window.__trivia = { state: () => ({ score, done: [...done], open: open && open.key, finished: !$('jFinal').hidden }), cats: CATS };
})();
