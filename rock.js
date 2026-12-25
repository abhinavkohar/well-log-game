// Rock in, log out. The physics, the wells, and the network you play against.
// Depth is in feet, resistivity in ohm-m, density in g/cm3. Pores, water and shale are shares from 0 to 1.

const Rock = (() => {
  const STEP = .5;     // one reading each half foot, as on many real logs
  const GUN = 10;      // feet of rock that one gun opens
  const BRINE = .1;    // resistivity of the water in the pores: about seawater, warmed to 150 F at 7,000 feet
  const CLAY = { gamma: 112, resist: 3, dense: 2.52, neutron: .36 };

  // The rocks. A foot of pay scores 1, a foot of wet sand costs 1, and the rest is worth nothing.
  const KINDS = {
    shale: { name: 'Shale', worth: 0 },
    water: { name: 'Water sand', worth: -1 },
    oil: { name: 'Oil sand', worth: 1 },
    gas: { name: 'Gas sand', worth: 1 },
    tight: { name: 'Tight rock', worth: 0 },
    coal: { name: 'Coal', worth: 0 },
    hot: { name: 'Hot sand', worth: 1 },
    shaly: { name: 'Shaly sand', worth: 1 }
  };

  // Random numbers with a fixed seed, so well 7 is the same well for everybody
  const dice = seed => () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  // ---------- The tools ----------

  // Density and hydrogen of what the tools see in the pores, with water as 1. They read the rock beside the hole,
  // where drilling mud has pushed part of the oil or gas away, so gas looks denser than it is.
  const FLUID = { water: [1.05, 1], oil: [.9, .97], gas: [.7, .55] };

  // One bed in, four readings out
  const read = (bed, field = {}) => {
    if (bed.kind === 'coal') return { gamma: 38, resist: 150, dense: 1.4, neutron: .53 };
    const clay = { ...CLAY, ...field.clay }, brine = field.brine || BRINE, fluid = FLUID[bed.fluid || 'water'];
    const grain = bed.kind === 'tight' ? 2.69 : bed.kind === 'hot' ? 2.62 : 2.65;
    return {
      gamma: 24 + (clay.gamma - 24) * bed.shale + (bed.kind === 'hot' ? 72 : 0),
      dense: (1 - bed.shale - bed.pores) * grain + bed.shale * clay.dense + bed.pores * fluid[0],
      neutron: bed.pores * fluid[1] + bed.shale * clay.neutron,
      // Archie (1942) for the sand, plus the Simandoux (1963) term for the current that runs through shale
      resist: 1 / (bed.pores ** 2 * bed.water ** 2 / brine + bed.shale * bed.water / clay.resist)
    };
  };

  // A tool averages the rock around it, so the edges of a bed come out rounded
  const blur = (list, feet) => {
    const s = feet / STEP, n = Math.ceil(3 * s), last = list.length - 1, k = [];
    for (let i = -n; i <= n; i++) k.push(Math.exp(-i * i / (2 * s * s)));
    const all = k.reduce((a, b) => a + b);
    return list.map((_, i) => k.reduce((sum, v, j) => sum + v * list[Math.max(0, Math.min(last, i + j - n))], 0) / all);
  };

  // Run the tools up a stack of beds. Without a seed the log has no noise.
  const record = (beds, top, seed, field) => {
    const rock = [], tops = [], pure = beds.map(b => read(b, field)), roll = seed == null ? () => .5 : dice(seed);
    let base = top;
    beds.forEach((b, k) => { tops.push(base); base += b.feet; for (let i = 0; i < b.feet / STEP; i++) rock.push(k); });
    const noise = () => { const a = blur(rock.map(() => roll() - .5), .5), b = blur(rock.map(() => roll() - .5), 2.5); return a.map((v, i) => 2 * v + 3 * b[i]); };
    const curve = (value, feet, size) => { const n = noise(); return blur(rock.map(k => value(pure[k])), feet).map((v, i) => v + size * n[i]); };
    return {
      beds, tops, top, base, rock, field: field || {},
      gamma: curve(p => p.gamma, 1.1, 12),
      resist: curve(p => Math.log10(p.resist), .9, .11).map(v => 10 ** v),
      dense: curve(p => p.dense, .7, .035),
      neutron: curve(p => p.neutron, 1, .024)
    };
  };

  // ---------- The wells ----------

  // Beds for a plan such as "shale 12, oil 20, water 18". Water right under oil or gas belongs to the same sand.
  const lay = (plan, roll) => {
    const r = (a, b) => a + (b - a) * roll();
    let above = {};
    return plan.split(', ').map(part => {
      const [kind, feet] = part.split(' '), bed = { kind, feet: +feet, shale: r(.03, .1), pores: r(.21, .28), water: r(.2, .32) };
      if (kind === 'shale') Object.assign(bed, { shale: r(.86, 1), pores: r(.01, .03), water: 1 });
      if (kind === 'tight') Object.assign(bed, { shale: 0, pores: r(.025, .035), water: 1 });
      if (kind === 'shaly') Object.assign(bed, { shale: r(.28, .36), pores: r(.16, .18), water: r(.42, .46) });
      if (kind === 'water') { bed.water = 1; if (above.fluid) Object.assign(bed, { shale: above.shale, pores: above.pores }); }
      if (['oil', 'hot', 'shaly'].includes(kind)) bed.fluid = 'oil';
      if (kind === 'gas') bed.fluid = 'gas';
      return above = bed;
    });
  };

  // The first six wells each bring in something new. After that, the dice draw them.
  const FIRST = [
    { brine: .1, plan: 'shale 18, oil 16, shale 20, tight 8, shale 16, water 26, shale 18, oil 24, shale 14, water 18, shale 22' },
    { brine: .08, plan: 'shale 16, gas 14, shale 18, water 20, shale 14, oil 22, water 18, shale 20, tight 10, shale 14, water 12, shale 22' },
    { brine: .32, plan: 'shale 14, water 22, shale 12, coal 12, shale 16, oil 14, shale 18, coal 10, shale 10, gas 24, water 14, shale 34' },
    { brine: .1, plan: 'shale 20, water 16, shale 14, hot 22, shale 22, tight 8, shale 12, oil 14, water 20, shale 16, coal 10, shale 26' },
    { brine: .035, plan: 'shale 18, tight 10, shale 14, water 28, shale 20, coal 12, shale 16, shaly 13, shale 17, water 24, shale 12, tight 6, shale 10' },
    { brine: .45, plan: 'shale 22, water 20, shale 18, coal 14, shale 12, tight 12, shale 24, water 30, shale 16, tight 8, shale 24' }
  ];
  // Later wells: up to three pay zones, some decoys, at least one water sand, and shale in between.
  // Shaly pay stays out of wells with nearly fresh water, where no curve would give it away.
  const invent = (roll, brine) => {
    const int = (a, b) => a + Math.floor((b - a + 1) * roll()), pick = list => list[int(0, list.length - 1)];
    const pays = roll() < .15 ? 0 : 1 + int(0, 2), choice = brine < .2 ? ['oil', 'gas', 'hot', 'shaly'] : ['oil', 'gas', 'hot'];
    for (;;) {
      const units = [['water ' + int(14, 24)]];
      for (let i = 0; i < pays; i++) { const kind = pick(choice), unit = [kind + ' ' + int(11, 22)]; if (kind !== 'shaly' && roll() < .5) unit.push('water ' + int(12, 20)); units.push(unit); }
      for (let i = pays ? 2 : 4; i > 0; i--) { const kind = pick(['water', 'tight', 'coal']); units.push([kind + ' ' + (kind === 'water' ? int(12, 22) : kind === 'coal' ? int(9, 13) : int(6, 11))]); }
      for (let i = units.length - 1; i > 0; i--) { const j = int(0, i); [units[i], units[j]] = [units[j], units[i]]; }
      const spare = 200 - units.flat().reduce((s, u) => s + +u.split(' ')[1], 0) - 8 * (units.length + 1);
      if (spare < 0) continue;
      const share = units.map(() => .3 + roll()), all = share.reduce((a, b) => a + b) + .8, gaps = share.map(s => 8 + Math.floor(spare * s / all));
      return units.flatMap((u, i) => ['shale ' + gaps[i], ...u]).concat('shale ' + (8 + spare - gaps.reduce((s, g) => s + g - 8, 0))).join(', ');
    }
  };
  const wells = {};
  const well = n => {
    if (wells[n]) return wells[n];
    const roll = dice(9131 * n + 13), r = (a, b) => a + (b - a) * roll(), first = FIRST[n - 1], brine = first ? first.brine : .025 * 24 ** roll(), plan = first ? first.plan : invent(roll, brine);
    const field = { brine, clay: n < 3 ? {} : { gamma: 112 + r(-15, 15), resist: 3 * 2 ** r(-.7, .8), dense: 2.52 + r(-.05, .05), neutron: .36 + r(-.05, .05) } };
    return wells[n] = Object.assign(record(lay(plan, roll), 6800 + n * 137 % 60 * 10, 31 * n + 5, field), { n, plan });
  };

  // The four lesson logs, and a bed of each rock for the field notes
  const LESSONS = [
    'shale 14, water 16, shale 12, water 10, shale 18, water 22, shale 10, water 8, shale 10',
    'shale 12, water 18, shale 14, oil 16, water 16, shale 16, oil 18, shale 10',
    'shale 10, oil 18, water 12, shale 16, tight 10, shale 16, gas 18, shale 20',
    'shale 12, oil 26, shale 14, water 26, shale 12'
  ];
  const lesson = i => {
    const beds = lay(LESSONS[i], dice(70 + i)), sands = beds.filter(b => b.kind !== 'shale');
    if (i === 3) Object.assign(sands[1], { pores: sands[0].pores, shale: sands[0].shale }); // the wet sand is the same rock
    return record(beds, 7000, 80 + i);
  };
  const cover = () => record(lay('shale 14, gas 14, oil 22, water 16, shale 20, coal 9, shale 18, water 24, shale 14, tight 8, shale 13, oil 18, shale 10', dice(5)), 7000, 6);
  const sample = kind => record(lay('shale 10, ' + kind + ' 14, shale 10', () => .5), 0);

  // ---------- The score ----------

  const worth = log => log.rock.filter((_, i) => i % 2 === 0).map(k => KINDS[log.beds[k].kind].worth);
  // The best places for up to three guns, given a value for each foot. Guns never overlap.
  const aim = (value, guns = 3) => {
    const sum = value.map((_, i) => value.slice(i, i + GUN).reduce((a, b) => a + b, 0)), end = value.length;
    let row = Array.from({ length: end + 1 }, () => ({ total: 0, guns: [] }));
    for (let g = 0; g < guns; g++) {
      const next = [row[0]];
      for (let i = 1; i <= end; i++) {
        let best = row[i].total > next[i - 1].total ? row[i] : next[i - 1];
        if (i >= GUN && row[i - GUN].total + sum[i - GUN] > best.total + 1e-9) best = { total: row[i - GUN].total + sum[i - GUN], guns: [...row[i - GUN].guns, i - GUN] };
        next.push(best);
      }
      row = next;
    }
    return row[end];
  };

  // ---------- The network ----------

  // It reads one foot at a time: four numbers in, two layers of ten units, and one number out, the feet of pay it expects.
  // Training uses only + - * / and square roots, so each browser gets the same network.
  const H = 10, SIZE = 4 * H + H + H * H + H + H + 1;
  const senses = log => worth(log).map((_, f) => {
    const mean = curve => (log[curve][2 * f] + log[curve][2 * f + 1]) / 2, tidy = v => Math.round(1e5 * v) / 1e5;
    return [tidy((mean('gamma') - 70) / 40), tidy((Math.log10(mean('resist')) - .8) / .7), tidy((mean('dense') - 2.3) / .2), tidy((mean('neutron') - .22) / .14)];
  });
  const network = logs => {
    const x = logs.flatMap(senses), y = logs.flatMap(worth), roll = dice(9), W1 = 0, B1 = 4 * H, W2 = B1 + H, B2 = W2 + H * H, W3 = B2 + H, B3 = W3 + H, STEPS = 2500;
    const w = new Float64Array(SIZE), g = new Float64Array(SIZE), m = new Float64Array(SIZE), u = new Float64Array(SIZE);
    const s1 = new Float64Array(H), s2 = new Float64Array(H), h1 = new Float64Array(H), h2 = new Float64Array(H), e2 = new Float64Array(H);
    const start = i => i < B1 ? 1.08 : i < W2 ? .6 : i < B2 ? .72 : i < W3 ? 0 : i < B3 ? .48 : 0;
    for (let i = 0; i < SIZE; i++) w[i] = (roll() + roll() + roll() - 1.5) * start(i);
    const bend = s => s / (1 + Math.abs(s)), slope = s => 1 / ((1 + Math.abs(s)) * (1 + Math.abs(s)));
    const ask = v => {
      let out = w[B3];
      for (let i = 0; i < H; i++) { let s = w[B1 + i]; for (let j = 0; j < 4; j++) s += w[W1 + 4 * i + j] * v[j]; s1[i] = s; h1[i] = bend(s); }
      for (let i = 0; i < H; i++) { let s = w[B2 + i]; for (let j = 0; j < H; j++) s += w[W2 + H * i + j] * h1[j]; s2[i] = s; h2[i] = bend(s); out += w[W3 + i] * h2[i]; }
      return out;
    };
    let t = 0, p1 = 1, p2 = 1;
    // Learn from 32 random feet at a time. Call it in small helpings so the page never stalls.
    const study = helping => {
      for (const stop = Math.min(STEPS, t + helping); t < stop; t++) {
        g.fill(0);
        for (let k = 0; k < 32; k++) {
          const pick = Math.floor(roll() * x.length), v = x[pick], e = ask(v) - y[pick];
          g[B3] += e;
          for (let i = 0; i < H; i++) { g[W3 + i] += e * h2[i]; e2[i] = e * w[W3 + i] * slope(s2[i]); g[B2 + i] += e2[i]; for (let j = 0; j < H; j++) g[W2 + H * i + j] += e2[i] * h1[j]; }
          for (let j = 0; j < H; j++) { let s = 0; for (let i = 0; i < H; i++) s += e2[i] * w[W2 + H * i + j]; s *= slope(s1[j]); g[B1 + j] += s; for (let q = 0; q < 4; q++) g[W1 + 4 * j + q] += s * v[q]; }
        }
        p1 *= .9; p2 *= .999;
        const rate = .01 * (1 - .9 * t / STEPS);
        for (let i = 0; i < SIZE; i++) { const d = g[i] / 32; m[i] = .9 * m[i] + .1 * d; u[i] = .999 * u[i] + .001 * d * d; w[i] -= rate * (m[i] / (1 - p1)) / (Math.sqrt(u[i] / (1 - p2)) + 1e-8); }
      }
      return t === STEPS;
    };
    // It takes its three best guns, and plugs the well when none of them promises even 3 feet of pay
    const call = log => {
      study(STEPS);
      const hope = senses(log).map(ask), guns = aim(hope).guns, feet = guns.map(a => hope.slice(a, a + GUN).reduce((s, v) => s + v, 0));
      return { hope, guns: Math.max(0, ...feet) < 3 ? [] : guns };
    };
    return { study, call, seen: new Set(logs.flatMap(log => log.beds.map(b => b.kind))) };
  };
  // Your opponent in well n has seen the lessons and the wells before it, 40 at most
  const rival = n => { const logs = LESSONS.map((_, i) => lesson(i)); for (let k = Math.max(1, n - 40); k < n; k++) logs.push(well(k)); return network(logs); };

  return { STEP, GUN, BRINE, KINDS, LESSONS, SIZE, dice, read, record, lay, lesson, cover, sample, well, worth, aim, network, rival };
})();
if (typeof module !== 'undefined') module.exports = Rock;
