// Draws a well log as SVG: the tracks, the curves, the rock column, and the tool that climbs the hole.

const Log = (() => {
  const INK = '#1c2b2a', MUTED = '#586765', RULE = '#dfe5e2', PALE = '#eef2f0', QUIET = '#8a9793', BLUE = '#2446e0', TINT = '#dfe4fb';
  const { STEP } = Rock, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const figure = document.querySelector('.log'), paper = figure.querySelector('svg'), over = figure.querySelector('.over');

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const comma = n => n.toLocaleString('en-US');
  const path = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const add = (parent, name, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    parent.append(e);
    return e;
  };

  // Each curve has a scale, from the left edge of its track (0) to the right edge (1).
  // Density and neutron share a track, scaled for sandstone, so they meet in sand full of liquid.
  const CURVES = {
    gamma: { name: 'Gamma ray', brief: 'Gamma', from: '0', to: '150 API', at: v => v / 150, say: v => String(Math.round(v)) },
    resist: { name: 'Resistivity', brief: 'Resist.', from: '0.2', to: '200 ohm-m', at: v => Math.log10(v / .2) / 3, say: v => String(v < 10 ? Math.round(10 * v) / 10 : Math.round(v)) },
    dense: { name: 'Density', from: '1.9', to: '2.9', at: v => v - 1.9, say: v => v.toFixed(2) },
    neutron: { name: 'Neutron', from: '45%', to: '−15%', at: v => (.45 - v) / .6, say: v => Math.round(100 * v) + '%' }
  };
  const LABEL = { shale: 'Shale', water: 'Water', oil: 'Oil', gas: 'Gas', tight: 'Tight', coal: 'Coal', hot: 'Hot', shaly: 'Shaly' };

  // Fills for the rock column. Blue is pay.
  const patterns = () => {
    const defs = add(paper, 'defs', {});
    const tile = (id, w, h, back, marks) => {
      const p = add(defs, 'pattern', { id, width: w, height: h, patternUnits: 'userSpaceOnUse' });
      add(p, 'rect', { width: w, height: h, fill: back });
      for (const [name, attrs] of marks) add(p, name, attrs);
    };
    const dots = color => [[3, 3], [9, 9]].map(c => ['circle', { cx: c[0], cy: c[1], r: 1.1, fill: color }]);
    const lines = (d, color, width) => ['path', { d, stroke: color, 'stroke-width': width, fill: 'none' }];
    tile('shale', 16, 10, '#e4e9e7', [lines('M1 3H9M9 8H16M0 8H1', QUIET, 1.2)]);
    tile('water', 12, 12, '#fff', dots(MUTED));
    tile('tight', 20, 12, '#fff', [lines('M0 .5H20M0 6.5H20M5 0V6M15 6V12', MUTED, 1)]);
    tile('coal', 4, 4, INK, []);
    tile('oil', 12, 12, BLUE, dots('#fff'));
    tile('gas', 14, 14, TINT, [[4, 4], [11, 11]].map(c => ['circle', { cx: c[0], cy: c[1], r: 2.4, fill: '#fff', stroke: BLUE, 'stroke-width': 1.2 }]));
    tile('hot', 14, 14, BLUE, [lines('M4 1V7M1 4H7M11 9V13M9 11H13', '#fff', 1.2)]);
    tile('shaly', 14, 12, BLUE, [lines('M1 3H8', '#fff', 1.4), ['circle', { cx: 11, cy: 9, r: 1.1, fill: '#fff' }]]);
    return defs;
  };

  // scene is what the log shows now:
  //   log      from Rock.record
  //   curves   the curves to draw
  //   column   bed number in, rock to paint out, or nothing for a blank
  //   tags     letters for the beds to name
  //   model    a second log to draw in blue, inside each [from, to] of window
  //   guns     true when the log needs room for guns
  //   place    runs after each drawing, to put buttons and guns on top
  let scene = null, view = null, turn = 0;

  const draw = () => {
    if (!scene || !figure.clientWidth) return;
    const { log, curves } = scene, w = figure.clientWidth, phone = w < 520, feet = log.base - log.top;
    const tracks = curves.includes('dense') ? [['gamma'], ['resist'], ['dense', 'neutron']] : curves.map(c => [c]);
    const head = phone ? 44 : 62, left = phone ? 44 : 62, gap = phone ? 7 : 16, right = scene.guns ? (phone ? 18 : 30) : 0;
    const rock = clamp(w * .15, w < 340 ? 44 : 50, 116), wide = Math.min(phone ? 220 : 300, (w - left - rock - right - gap * tracks.length) / tracks.length);
    const tall = phone ? (feet > 150 ? 540 : 420) : clamp(innerHeight - head - 120, 440, 720), rockX = left + tracks.length * (wide + gap);
    const y = d => head + tall * (d - log.top) / feet, h = head + tall + 8, first = phone ? 14 : 18, x = {}, labels = [];

    paper.setAttribute('width', w); paper.setAttribute('height', h); paper.setAttribute('viewBox', '0 0 ' + w + ' ' + h); paper.replaceChildren();
    paper.setAttribute('aria-label', 'Well log from ' + comma(log.top) + ' to ' + comma(log.base) + ' feet with ' + curves.map(c => CURVES[c].name.toLowerCase()).join(', '));
    const clip = add(add(patterns(), 'clipPath', { id: 'seen' }), 'rect', { x: 0, y: head - 2, width: w, height: tall + 4 });
    const grid = add(paper, 'g', {}), ink = add(paper, 'g', { 'clip-path': 'url(#seen)' });

    for (let d = log.top; d <= log.base; d += 10) {
      add(grid, 'line', { x1: left, x2: rockX - gap, y1: y(d), y2: y(d), stroke: d % 50 ? RULE : '#c9d3cf' });
      if (d % 20 === 0) labels.push({ d, e: add(paper, 'text', { x: left - 8, y: clamp(y(d) + 5, head + 10, head + tall), 'text-anchor': 'end' }, comma(d)) });
    }

    tracks.forEach((set, i) => {
      const x0 = left + i * (wide + gap), x1 = x0 + wide, dashed = c => c === 'neutron' ? { 'stroke-dasharray': '6 4' } : {};
      const trace = (data, c) => data[c].map((v, k) => [x0 + wide * clamp(CURVES[c].at(v), .004, .996), y(log.top + (k + .5) * STEP)]);
      x[set[0]] = x0;

      // Grid: ten steps to a decade for resistivity, five equal steps for the others
      if (i) add(grid, 'rect', { x: x0 - gap, y: head - 2, width: gap, height: tall + 4, fill: '#fff' });
      const steps = set[0] === 'resist' ? [.2, .4, .6, .8, 1, 2, 4, 6, 8, 10, 20, 40, 60, 80, 100, 200].map(v => [CURVES.resist.at(v), v === 1 || v === 10 || v === 100]) : [0, .2, .4, .6, .8, 1].map(u => [u, false]);
      for (const [u, decade] of steps) add(grid, 'line', { x1: x0 + wide * u, x2: x0 + wide * u, y1: head, y2: head + tall, stroke: decade ? '#c9d3cf' : RULE });
      add(paper, 'line', { x1: x0, x2: x1, y1: head, y2: head, stroke: INK, 'stroke-width': 1.5 });

      // Names and scales
      if (set.length === 1) {
        const c = CURVES[set[0]];
        add(paper, 'text', { x: x0, y: first, class: 'strong' }, wide < (set[0] === 'gamma' ? 78 : 71) ? c.brief : c.name);
        add(paper, 'text', { x: x0, y: head - 10 }, c.from);
        add(paper, 'text', { x: x1, y: head - 10, 'text-anchor': 'end' }, wide < 120 ? c.to.split(' ')[0] : c.to);
      } else set.forEach((name, k) => {
        const c = CURVES[name], ty = first + k * (phone ? 20 : 34);
        add(paper, 'line', { x1: x0, x2: x1, y1: ty + 6, y2: ty + 6, stroke: INK, 'stroke-width': 1.6, ...dashed(name) });
        add(paper, 'text', { x: phone ? x0 : (x0 + x1) / 2, y: ty, 'text-anchor': phone ? 'start' : 'middle', class: 'strong' }, c.name);
        if (!phone) { add(paper, 'text', { x: x0, y: ty }, c.from); add(paper, 'text', { x: x1, y: ty, 'text-anchor': 'end' }, c.to); }
      });

      // Shading: gray up to the gamma ray, gray where shale holds the porosity lines apart, blue where gas crosses them
      if (set[0] === 'gamma') { const p = trace(log, 'gamma'); add(ink, 'path', { d: path([[x0, p[0][1]], ...p, [x0, p[p.length - 1][1]]]) + 'Z', fill: PALE }); }
      if (set.length === 2) {
        const a = trace(log, 'dense'), b = trace(log, 'neutron');
        const shade = (test, color) => {
          let run = [];
          a.concat([null]).forEach((p, k) => {
            if (p && test(p[0] - b[k][0])) return run.push(k);
            if (run.length > 1) add(ink, 'path', { d: path([...run.map(j => a[j]), ...run.reverse().map(j => b[j])]) + 'Z', fill: color });
            run = [];
          });
        };
        shade(gap => gap > 0, PALE); shade(gap => gap < -.07 * wide, '#b9c4f7');
      }

      for (const c of set) add(ink, 'path', { d: path(trace(log, c)), fill: 'none', stroke: INK, 'stroke-width': 1.7, 'stroke-linejoin': 'round', ...dashed(c) });
      if (scene.model && set[0] !== 'gamma') for (const c of set) for (const [from, to] of scene.window) {
        const inside = trace(scene.model, c).filter(p => p[1] > y(from) && p[1] < y(to));
        add(ink, 'path', { d: path(inside), fill: 'none', stroke: BLUE, 'stroke-width': 2.6, 'stroke-linejoin': 'round', ...dashed(c) });
      }
    });

    // The rock column stays blank until somebody names the rock
    const column = add(paper, 'g', scene.reveal || scene.cover ? { 'clip-path': 'url(#seen)' } : {});
    add(paper, 'text', { x: rockX, y: first, class: 'strong' }, 'Rock');
    log.beds.forEach((bed, k) => {
      const kind = scene.column(k), y0 = y(log.tops[k]), y1 = y(log.tops[k] + bed.feet), mid = (y0 + y1) / 2, tag = scene.tags && scene.tags[k], pad = phone ? 2 : 5;
      if (kind) {
        add(column, 'rect', { x: rockX, y: y0, width: rock, height: y1 - y0, fill: 'url(#' + kind + ')' });
        add(column, 'line', { x1: rockX, x2: rockX + rock, y1: y0, y2: y0, stroke: INK, 'stroke-width': .75 });
        if (y1 - y0 > 17) {
          const name = tag || (scene.plain && kind === 'water' ? 'Sand' : LABEL[kind]);
          add(column, 'rect', { x: rockX + pad, y: mid - 9, width: name.length * 7.7 + 2 * pad, height: 18, rx: 3, fill: '#fff' });
          add(column, 'text', { x: rockX + 2 * pad, y: mid + 5, class: 'strong' }, name);
        }
      } else if (tag) add(paper, 'text', { x: rockX + rock / 2, y: mid + 6, 'text-anchor': 'middle', class: 'strong' }, tag);
      if (tag) for (const at of [y0, y1]) add(paper, 'line', { x1: left, x2: rockX + rock, y1: at, y2: at, stroke: BLUE, 'stroke-width': 1.5 });
    });
    add(paper, 'rect', { x: rockX, y: head, width: rock, height: tall, fill: 'none', stroke: INK, 'stroke-width': 1.5 });

    view = { y, x, labels, left, right: rockX - gap, wide, rockX, rock, head, tall, feet, phone, clip, guns: add(paper, 'g', {}), cross: add(paper, 'g', { 'aria-hidden': 'true' }) };
    over.style.left = left + 'px'; over.style.top = head + 'px'; over.style.width = rockX + rock - left + 'px'; over.style.height = tall + 'px';
    if (scene.place) scene.place(view);
  };

  // The tool climbs the hole and the curves appear behind it, the way crews record a real log
  const climb = () => {
    const mine = ++turn;
    if (calm || !view) return;
    const { clip, head, tall, left, phone } = view, time = scene.reveal ? 700 : scene.cover ? 2400 : 1500, start = performance.now();
    const tool = add(paper, 'g', {}), cable = add(tool, 'line', { x1: left - 5, x2: left - 5, y2: -26, stroke: INK });
    add(tool, 'rect', { x: left - 8.5, y: -28, width: 7, height: 30, rx: 3, fill: INK });
    if (scene.reveal) tool.remove();
    const frame = now => {
      if (mine !== turn) return tool.remove();
      const u = clamp((now - start) / time, 0, 1), at = head - 2 + (tall + 4) * (1 - u * u * (3 - 2 * u));
      clip.setAttribute('y', at); clip.setAttribute('height', head + tall + 2 - at);
      tool.setAttribute('transform', 'translate(0 ' + at + ')'); cable.setAttribute('y1', phone ? -at : -at - 200);
      if (u < 1) requestAnimationFrame(frame); else tool.remove();
    };
    frame(start);
  };
  const redraw = () => { turn++; draw(); };
  const show = next => { scene = next; over.replaceChildren(); redraw(); climb(); };
  const reveal = () => { scene.reveal = true; redraw(); climb(); };

  // A line across the log, with the reading of each curve at that depth
  const point = depth => {
    if (!view) return;
    const { cross, y, x, left, right, head, wide } = view, log = scene.log;
    cross.replaceChildren();
    if (depth == null) return;
    const k = clamp(Math.floor((depth - log.top) / STEP), 0, log.rock.length - 1), at = y(depth), ty = at < head + 24 ? at + 19 : at - 7;
    add(cross, 'line', { x1: left, x2: right, y1: at, y2: at, stroke: INK });
    add(cross, 'rect', { x: 0, y: at - 10, width: left - 3, height: 20, rx: 3, fill: INK });
    add(cross, 'text', { x: left - 8, y: at + 5, 'text-anchor': 'end', style: 'fill:#fff' }, comma(Math.round(depth)));
    for (const c of scene.curves) add(cross, 'text', { x: c === 'neutron' ? x.dense + wide - 4 : x[c] + 4, y: ty, 'text-anchor': c === 'neutron' ? 'end' : 'start', class: 'strong clear' }, CURVES[c].say(log[c][k]));
  };
  const depthAt = e => { const r = over.getBoundingClientRect(); return clamp(scene.log.top + view.feet * (e.clientY - r.top) / r.height, scene.log.top, scene.log.base - .01); };
  for (const type of ['pointermove', 'pointerdown']) over.addEventListener(type, e => { if (scene) point(depthAt(e)); });
  over.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') point(null); });

  // Redraw when the space for the log changes. A phone hiding its address bar does not count.
  let size = '';
  const fit = () => { const w = figure.clientWidth, now = w + (w < 520 ? '' : ' ' + innerHeight), old = size; size = now; if (old && now !== old && w) redraw(); };
  new ResizeObserver(fit).observe(figure); addEventListener('resize', fit);

  // The average reading in the middle half of a bed, away from its rounded edges
  const typical = (log, k) => {
    const from = log.tops[k] + log.beds[k].feet / 4, to = from + log.beds[k].feet / 2, out = {};
    for (const c in CURVES) { const v = log[c].filter((_, i) => { const d = log.top + (i + .5) * STEP; return d > from && d < to; }); out[c] = v.reduce((a, b) => a + b) / v.length; }
    return out;
  };

  return { INK, RULE, QUIET, BLUE, CURVES, figure, over, calm, add, path, clamp, comma, show, draw, reveal, point, depthAt, typical };
})();
