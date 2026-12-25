// Pay zone: four lessons, then as many wells as you like against a small neural network.
// rock.js makes the wells and log.js draws them. Nothing here talks to a server.

(() => {
  const { GUN, KINDS } = Rock, { INK, RULE, QUIET, BLUE, CURVES, over, add, path, clamp, comma, typical } = Log;
  const ALL = Object.keys(CURVES), $ = (find, from = document) => from.querySelector(find), $$ = (find, from = document) => [...from.querySelectorAll(find)];
  const sum = list => list.reduce((a, b) => a + b, 0), span = n => Array.from({ length: n }, (_, i) => i);
  const make = (name, attrs, ...kids) => { const e = document.createElement(name); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };

  // Scores stay in this browser. A private window can refuse storage, and the game works without it.
  const memory = { wells: {} };
  try { Object.assign(memory, JSON.parse(localStorage.getItem('pay-zone'))); } catch { /* start fresh */ }
  const keep = () => { try { localStorage.setItem('pay-zone', JSON.stringify(memory)); } catch { /* play on */ } };

  let page = null;
  const say = text => { $('.say', page).textContent = text; };
  const reads = (log, k, curve) => CURVES[curve].say(typical(log, k)[curve]) + { gamma: ' API', resist: ' ohm-m' }[curve];
  const at = (log, k) => comma(log.tops[k]) + ' feet';
  const signed = n => String(n).replace('-', '−');
  const only = (log, ...kinds) => log.beds.map((b, k) => kinds.includes(b.kind) ? k : -1).filter(k => k >= 0);

  // ---------- The lessons ----------

  // Tap beds on the log, then check them
  const tapping = (log, curves, wanted, words) => {
    const picked = new Set(), button = $('.go', page);
    let done = false;
    const beds = log.beds.map((b, k) => {
      const t = typical(log, k), e = make('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Bed ' + (k + 1) + ', ' + comma(log.tops[k]) + ' to ' + comma(log.tops[k] + b.feet) + ' feet. ' + curves.map(c => CURVES[c].name + ' ' + CURVES[c].say(t[c])).join(', ') });
      e.addEventListener('click', () => {
        if (!picked.delete(k)) picked.add(k);
        e.setAttribute('aria-pressed', picked.has(k)); button.disabled = !picked.size; say(''); Log.draw();
      });
      return e;
    });
    button.disabled = true;
    Log.show({
      log, curves, plain: words.plain,
      column: k => done ? log.beds[k].kind : picked.has(k) ? words.paint : words.known && words.known(k),
      place: v => { if (!over.children.length) over.append(...beds); beds.forEach((e, k) => { e.style.top = v.y(log.tops[k]) - v.head + 'px'; e.style.height = v.tall * log.beds[k].feet / v.feet + 'px'; }); }
    });
    button.addEventListener('click', () => {
      const wrong = [...picked].find(k => !wanted.includes(k));
      if (wrong != null) return say(words.wrong(wrong));
      if (picked.size < wanted.length) return say(words.missing(picked.size));
      done = true; beds.forEach(e => { e.disabled = true; }); say(words.right); Log.reveal();
      button.replaceWith(make('a', { class: 'go', href: words.next[0] }, words.next[1]));
    });
  };

  const lessons = {
    start() { const log = Rock.cover(); Log.show({ log, curves: ALL, cover: true, column: k => log.beds[k].kind }); },

    sand() {
      const log = Rock.lesson(0);
      tapping(log, ['gamma'], only(log, 'water'), {
        plain: true, paint: 'water', next: ['#oil', 'Next: find the oil'],
        wrong: k => 'The bed at ' + at(log, k) + ' reads ' + reads(log, k, 'gamma') + '. That is shale. Look for the beds where the curve swings left.',
        missing: n => 'You have ' + n + ' of 4. Look for another place where the curve swings left.',
        right: 'That is all four. Log analysts draw a line about halfway between the sand and the shale, and they call it the cutoff.'
      });
    },

    oil() {
      const log = Rock.lesson(1);
      tapping(log, ['gamma', 'resist'], only(log, 'oil'), {
        paint: 'oil', known: k => log.beds[k].kind === 'shale' ? 'shale' : 'water', next: ['#room', 'Next: check for room'],
        wrong: k => log.beds[k].kind === 'shale' ? 'The bed at ' + at(log, k) + ' is shale. Its gamma ray sits at the right.' : 'The sand at ' + at(log, k) + ' reads ' + reads(log, k, 'resist') + '. It is full of salt water.',
        missing: () => 'One down. Look for another sand where resistivity swings right.',
        right: 'Both found. In the middle sand the oil floats on water, and resistivity drops where one gives way to the other. Analysts call that line the oil-water contact.'
      });
    },

    room() {
      const log = Rock.lesson(2), marked = only(log, 'oil', 'tight', 'gas'), tags = {}, picks = {}, button = $('.go', page);
      const scene = { log, curves: ALL, tags, column: k => tags[k] ? picks[k] : log.beds[k].kind };
      $('.names', page).replaceChildren(...marked.map((k, i) => {
        const letter = tags[k] = 'ABC'[i], set = make('fieldset', {}, make('legend', {}, letter));
        for (const [kind, name] of [['oil', 'Oil'], ['gas', 'Gas'], ['tight', 'No room']]) {
          const input = make('input', { type: 'radio', name: 'bed' + letter });
          input.addEventListener('change', () => { picks[k] = kind; button.disabled = Object.keys(picks).length < 3; say(''); Log.draw(); });
          set.append(make('label', {}, input, name));
        }
        return set;
      }));
      button.disabled = true; Log.show(scene);
      button.addEventListener('click', () => {
        const wrong = marked.find(k => picks[k] !== log.beds[k].kind);
        if (wrong != null) return say('Look at ' + tags[wrong] + ' again. ' + {
          oil: 'Its two porosity lines run together, well to the left of solid rock.',
          gas: 'Its two porosity lines cross, and the blue fill marks where.',
          tight: 'Both porosity lines sit at the right, so the rock has no room.'
        }[log.beds[wrong].kind]);
        scene.tags = null; Log.draw(); $$('.names input', page).forEach(i => { i.disabled = true; });
        say('All three. B reads ' + reads(log, marked[1], 'resist') + ', the most on this log, and there is no oil in it. You needed all four curves to see that.');
        button.replaceWith(make('a', { class: 'go', href: '#water' }, 'Next: count the water'));
      });
    },

    water() {
      const log = Rock.lesson(3), [high] = only(log, 'oil'), [low] = only(log, 'water'), sand = log.beds[high], pores = $('#pores'), wet = $('#wet');
      const near = k => [log.tops[k] - 1, log.tops[k] + log.beds[k].feet + 1];
      let done = false;
      const scene = { log, curves: ALL, model: log, window: [near(high), near(low)], column: k => k === high && !done ? null : log.beds[k].kind };
      const move = () => {
        const p = pores.value / 100, s = wet.value / 100, room = Math.abs(p - sand.pores) < .013, water = Math.abs(s - sand.water) < .025;
        for (const i of [pores, wet]) {
          i.setAttribute('aria-valuetext', i.value + '%'); $('output[for=' + i.id + ']').textContent = i.value + '%';
          i.style.setProperty('--at', 100 * (i.value - i.min) / (i.max - i.min) + '%');
        }
        scene.model = Rock.record(log.beds.map((b, k) => k === high ? { ...b, pores: p, water: s } : k === low ? { ...b, pores: p } : b), log.top);
        if (room && water && !done) {
          const times = Math.round(typical(log, high).resist / typical(log, low).resist);
          done = true; $('.act', page).hidden = false;
          say('That is a match. The upper sand reads ' + times + ' times as high as the wet one. Water fills about 1 ÷ √' + times + ' of its room, or ' + Math.round(100 / Math.sqrt(times)) + '%. Oil fills the rest.');
        } else if (!done) say(room ? 'The room is right, and the lower sand matches. Now take water out of the upper sand.' : 'The blue porosity lines sit too far ' + (p < sand.pores ? 'right. Give the rock more room.' : 'left. Give the rock less room.'));
        Log.draw();
      };
      pores.addEventListener('input', move); wet.addEventListener('input', move);
      move(); Log.show(scene);
    }
  };

  // ---------- The wells ----------

  const HINTS = [
    ['You have three guns, and each one opens 10 feet of rock. Tap the log to place a gun, then drag it where you want it.', 'A foot of oil or gas scores 1, and a foot of water costs 1. Each well has a water sand in it. Find that first, because it is your ruler.'],
    ['Oil and gas float on water, so the top of a sand can hold oil while the bottom holds water.', 'Keep your guns above the line where resistivity drops.'],
    ['This well crosses a rock you have not met.', 'If a bed looks too good, open the field notes under the log.'],
    ['One sand down here gives off as many gamma rays as shale.', 'Check each bed that looks like shale against the other curves.'],
    ['The water in this rock is far saltier, so each sand reads lower than you are used to. Measure against the wet one.', 'From here on a well can also be dry. If you find no pay, plug it.'],
    ['The water in this rock has little salt in it, so wet sand reads high on its own.', 'Look for a sand that stands out from the others.']
  ];
  const USUAL = ['You have three guns of 10 feet each. A foot of pay scores 1 and a foot of water costs 1. If the well is dry, plug it.', ''];

  const well = n => {
    const log = Rock.well(n), value = Rock.worth(log), feet = value.length, best = Rock.aim(value).total, max = best || 10, guns = [], network = Rock.rival(n);
    const before = $('.before', page), after = $('.after', page), rack = $('.rack', page), shoot = $('.shoot', page), rival = $('.rival', page);
    let done = false, theirs = null;
    const scene = { log, curves: ALL, guns: true, column: k => done ? log.beds[k].kind : null };
    [$('.intro', page).textContent, $('.tip', page).textContent] = HINTS[n - 1] || USUAL;
    $('.plug', page).hidden = n < 5;

    // The network studies while you read, a little at a time
    const past = n === 1 ? 'the same four lessons' : 'the lessons and ' + (n === 2 ? 'well 1' : n === 3 ? 'wells 1 and 2' : n > 41 ? 'the last 40 wells' : 'wells 1 to ' + (n - 1)), here = page;
    rival.textContent = 'A neural network is studying ' + past + '.';
    const study = () => { if (page !== here || done) return; if (network.study(120)) rival.textContent = 'A neural network has studied ' + past + '. It has made its call.'; else setTimeout(study, 30); };
    setTimeout(study, Log.calm ? 60 : 1700);

    // Placing guns
    const range = g => comma(log.top + g.at) + ' to ' + comma(log.top + g.at + GUN);
    const free = (want, mine) => span(feet).flatMap(d => [want - d, want + d]).find(s => s >= 0 && s <= feet - GUN && guns.every(g => g === mine || Math.abs(g.at - s) >= GUN));
    const put = (want, focus) => { const s = free(want); if (guns.length === 3 || s == null) return; guns.push({ at: s }); sync(); if (focus) guns[guns.length - 1].e.focus({ preventScroll: true }); };
    const move = (g, want) => { const s = free(clamp(want, 0, feet - GUN), g); if (s !== g.at) { g.at = s; sync(); } };
    const drop = g => { guns.splice(guns.indexOf(g), 1); sync(); };
    const handle = g => {
      const e = make('div', { class: 'gun', role: 'slider', tabindex: '0', 'aria-orientation': 'vertical', 'aria-valuemin': log.top, 'aria-valuemax': log.base - GUN });
      let grip = 0;
      e.addEventListener('pointerdown', p => { if (!done) { e.setPointerCapture(p.pointerId); grip = Log.depthAt(p) - log.top - g.at; } });
      e.addEventListener('pointermove', p => { if (e.hasPointerCapture(p.pointerId)) move(g, Math.round(Log.depthAt(p) - log.top - grip)); });
      e.addEventListener('click', p => p.stopPropagation());
      e.addEventListener('blur', () => Log.point(null));
      e.addEventListener('keydown', p => {
        const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, PageUp: -GUN, PageDown: GUN }[p.key];
        if (done || (!by && p.key !== 'Delete' && p.key !== 'Backspace')) return;
        p.preventDefault();
        if (!by) return drop(g);
        const near = guns.find(o => o !== g && Math.abs(o.at - g.at - by) < GUN);
        move(g, near ? near.at + Math.sign(by) * GUN : g.at + by); Log.point(log.top + g.at + GUN / 2);
      });
      return e;
    };
    const sync = () => {
      rack.replaceChildren(...span(3).map(i => {
        const g = guns[i], b = make('button', { type: 'button', 'aria-label': (g ? 'Remove' : 'Place') + ' gun ' + (i + 1) }, g ? 'Remove' : 'Place');
        b.addEventListener('click', () => { if (g) drop(g); else put(feet / 2, true); });
        b.hidden = i > guns.length;
        return make('li', {}, make('span', {}, 'Gun ' + (i + 1) + (g ? ', ' + range(g) + ' ft' : '')), b);
      }));
      shoot.disabled = !guns.length; Log.draw();
    };
    scene.place = v => {
      const size = v.tall * GUN / feet, slack = 9 * feet / v.tall, down = s => v.head + v.tall * s / feet;
      const block = (x, y, w, side, color) => {
        add(v.guns, 'rect', { x, y, width: w, height: size, rx: 2, fill: color });
        for (const i of span(5)) { const from = side > 0 ? x + w : x, s = size / 5; add(v.guns, 'path', { d: path([[from, y + s * (i + .15)], [from + 7 * side, y + s * (i + .5)], [from, y + s * (i + .85)]]) + 'Z', fill: color }); }
      };
      for (const l of v.labels) if (guns.some(g => l.d > log.top + g.at - slack && l.d < log.top + g.at + GUN + slack)) l.e.remove();
      guns.forEach((g, i) => {
        const y = down(g.at), mean = c => sum(log[c].slice(2 * g.at, 2 * g.at + 2 * GUN)) / (2 * GUN);
        add(v.guns, 'rect', { x: v.left, y, width: v.right - v.left, height: size, fill: BLUE, 'fill-opacity': .1 });
        for (const edge of [y, y + size]) add(v.guns, 'line', { x1: v.left, x2: v.right, y1: edge, y2: edge, stroke: BLUE, 'stroke-width': 1.5 });
        block(v.left - 27, y, 20, 1, BLUE); add(v.guns, 'text', { x: v.left - 17, y: y + size / 2 + 5, 'text-anchor': 'middle', style: 'fill:#fff' }, i + 1);
        if (!g.e) over.append(g.e = handle(g));
        g.e.style.top = y - v.head + 'px'; g.e.style.height = size + 'px'; g.e.setAttribute('aria-label', 'Gun ' + (i + 1)); g.e.setAttribute('aria-valuenow', log.top + g.at);
        g.e.setAttribute('aria-valuetext', range(g) + ' feet. ' + ALL.map(c => CURVES[c].name + ' ' + CURVES[c].say(mean(c))).join(', '));
      });
      if (theirs) for (const s of theirs) block(v.rockX + v.rock + 9, down(s), v.phone ? 8 : 18, -1, INK);
      for (const e of [...over.children]) if (!guns.some(g => g.e === e)) e.remove();
    };
    over.onclick = e => { if (!done) put(Math.round(Log.depthAt(e) - log.top - GUN / 2)); };
    sync(); Log.show(scene);

    // Open the well, score both sides, and explain
    const finish = plugged => {
      if (plugged) guns.length = 0;
      const mine = guns.map(g => g.at);
      theirs = network.call(log).guns; done = true; Log.point(null); before.hidden = true; after.hidden = false; Log.reveal();
      const tally = list => list.length ? sum(list.map(g => sum(value.slice(g, g + GUN)))) : best ? 0 : 10, you = tally(mine), it = tally(theirs);
      if (!memory.wells[n]) { memory.wells[n] = [you, it]; keep(); }

      // One dot for each foot: filled for pay, open for water, small for nothing
      const dots = (list, color) => {
        const box = make('span', {}), svg = add(box, 'svg', { width: 150, height: 45, 'aria-hidden': 'true' });
        list.forEach((g, row) => value.slice(g, g + GUN).sort((a, b) => b - a).forEach((v, i) => add(svg, 'circle', { cx: 15 * i + 7.5, cy: 15 * row + 7.5, r: v ? 5 : 2, fill: v > 0 ? color : v ? '#fff' : QUIET, stroke: v < 0 ? color : 'none', 'stroke-width': 1.5 })));
        return box;
      };
      const card = (name, points, list, color) => make('div', {}, make('p', {}, name), make('p', { class: 'points' }, make('strong', {}, signed(points)), best ? ' of ' + max : ' points'), list.length ? dots(list, color) : make('p', {}, best ? 'Plugged it' : 'Plugged a dry well'));
      $('.score', page).replaceChildren(card('You', you, mine, BLUE), card('The network', it, theirs, INK));

      const opened = list => { const c = {}; for (const g of list) for (const i of span(GUN)) { const k = log.beds[log.rock[2 * (g + i)]].kind; c[k] = (c[k] || 0) + 1; } return c; };
      const left = list => { const open = new Set(list.flatMap(g => span(GUN).map(i => g + i))); return log.beds.map((b, k) => ({ k, kind: b.kind, feet: KINDS[b.kind].worth > 0 ? span(b.feet).filter(i => !open.has(log.tops[k] - log.top + i)).length : 0 })).filter(m => m.feet > 5).sort((a, b) => b.feet - a.feet); };
      const hit = opened(mine), its = opened(theirs), lines = [], some = f => f + (f === 1 ? ' foot' : ' feet'), called = kind => KINDS[kind].name.toLowerCase();
      const ruler = CURVES.resist.say(Math.min(...only(log, 'water').map(k => typical(log, k).resist))) + ' ohm-m';
      if (you === max) lines.push(!best ? 'Right call. There was no pay in this well.' : best === 30 ? 'You opened all the pay that three guns can reach.' : 'You opened all the pay in this well.');
      else {
        const missed = best && left(mine)[0];
        if (!best) lines.push('This well was dry. The right call was to plug it.');
        if (hit.water) lines.push('You opened ' + some(hit.water) + ' of water sand. The wet sand here reads ' + ruler + '.');
        if (hit.coal) lines.push('You spent ' + some(hit.coal) + ' on coal. Both porosity lines run off the left edge there, and no sand at this depth has that much room.');
        if (hit.tight) lines.push('You spent ' + some(hit.tight) + ' on tight rock. Its porosity lines sit at the right, so nothing flows.');
        if (missed) lines.push('You passed ' + some(missed.feet) + ' of ' + called(missed.kind) + ' at ' + at(log, missed.k) + '. ' + (missed.kind === 'gas' ? 'The two porosity lines cross there.' : missed.kind === 'hot' ? 'Its gamma ray looks like shale, but density and neutron run together.' : 'It reads ' + reads(log, missed.k, 'resist') + ' against ' + ruler + ' for the wet sand.'));
        else if (best && hit.shale && lines.length < 2) lines.push('You spent ' + some(hit.shale) + ' on shale. Nudge each gun until it sits inside the pay.');
      }
      const strange = Object.keys(its).find(k => its[k] > 5 && !network.seen.has(k) && KINDS[k].worth <= 0), lost = left(theirs).find(m => !network.seen.has(m.kind));
      if (strange) lines.push('The network had never met ' + called(strange) + ', and it opened ' + some(its[strange]) + ' of it.');
      else if (best && !theirs.length) lines.push('The network plugged this well and left ' + some(best) + ' of pay behind.');
      else if (its.water > 2) lines.push('The network opened ' + some(its.water) + ' of water sand.');
      else if (lost && it < max) lines.push('The network had never met ' + called(lost.kind) + ', and it left ' + some(lost.feet) + ' of it behind.');
      else if (best && it < max - 2) lines.push('The network missed ' + some(max - it) + ' of pay.');
      else if (you < it) lines.push(best ? 'The network found ' + (it === max ? 'all of it.' : some(it) + '.') : 'The network plugged it.');
      if (n === HINTS.length) lines.push('That was the last well with a hint. The dice draw the rest.');
      $('.why', page).replaceChildren(...lines.map(t => make('p', {}, t)));

      const next = $('.next', page), tries = Object.values(memory.wells);
      next.textContent = 'Go to well ' + (n + 1); next.href = '#well-' + (n + 1);
      $('.total', page).textContent = tries.length > 1 ? 'Your first tries at ' + tries.length + ' wells: you ' + signed(sum(tries.map(t => t[0]))) + ', the network ' + signed(sum(tries.map(t => t[1]))) + '.' : '';
      $('.score', page).focus({ preventScroll: true });
    };
    shoot.addEventListener('click', () => finish(false)); $('.plug', page).addEventListener('click', () => finish(true));
    $('.copy', page).addEventListener('click', async e => {
      const link = location.href.split('#')[0] + '#well-' + n;
      try { await navigator.clipboard.writeText(link); e.target.textContent = 'Link copied'; } catch { prompt('Copy this link', link); }
    });
  };

  // ---------- Getting around ----------

  // Each visit to a step starts from a fresh copy of its section, with the log moved into it
  const title = document.title, fresh = {};
  Log.figure.remove(); for (const s of $$('.step')) fresh[s.dataset.step] = s.cloneNode(true);
  const open = () => {
    const hash = location.hash.slice(1), number = /^well-([0-9]{1,4})$/.exec(hash);
    let n = number ? Math.max(1, +number[1]) : 0;
    if (hash === 'wells') for (n = 1; memory.wells[n]; n++);
    const step = n ? 'well' : ['sand', 'oil', 'room', 'water'].includes(hash) ? hash : 'start';
    for (const s of $$('.step')) s.hidden = true;
    page = fresh[step].cloneNode(true); page.hidden = false; $('.step[data-step=' + step + ']').replaceWith(page); page.insertBefore(Log.figure, $('.desk', page));
    if (n) $('h1', page).textContent = 'Well ' + n;
    document.title = step === 'start' ? title : $('h1', page).textContent + ' | Pay zone';
    for (const a of $$('header nav a')) if (a.hash === (n ? '#wells' : '#' + step)) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    over.onclick = null; Log.figure.classList.toggle('playing', step !== 'start');
    if (n) well(n); else lessons[step]();
  };
  addEventListener('hashchange', () => { open(); scrollTo(0, 0); const h = $('h1', page); h.tabIndex = -1; h.focus({ preventScroll: true }); });

  // Field notes: each rock between two beds of shale
  for (const li of $$('.notes li')) {
    const log = Rock.sample(li.dataset.kind), svg = add(li, 'svg', { width: 208, height: 60, 'aria-hidden': 'true' });
    [['gamma'], ['resist'], ['dense', 'neutron']].forEach((set, i) => {
      add(svg, 'rect', { x: 72 * i + .5, y: .5, width: 63, height: 59, fill: 'none', stroke: RULE });
      for (const c of set) add(svg, 'path', { d: path(log[c].map((v, k) => [72 * i + 64 * clamp(CURVES[c].at(v), .02, .98), 60 * (k + .5) / log[c].length])), fill: 'none', stroke: INK, 'stroke-width': 1.6, 'stroke-dasharray': c === 'neutron' ? '4 3' : 'none' });
    });
    li.prepend(svg);
  }
  open();
})();
