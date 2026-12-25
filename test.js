// Checks the rock, the wells and the network. Run it with: node test.js
// To see whether the network was unlucky with the first six wells, redraw them 200 times: node test.js 200
const assert = require('assert'), fresh = () => { delete require.cache[require.resolve('./rock.js')]; return require('./rock.js'); }, Rock = fresh();
const WELLS = 60, share = (a, b) => (100 * a / b).toFixed(1) + '%', near = (a, b, by) => assert(Math.abs(a - b) <= by, a + ' should be close to ' + b);
const room = r => (2.65 - r.dense) / 1.65; // porosity from density, for sandstone

// 1. Archie: a clean sand with a quarter of its water left reads 16 times as high as the same sand full of water
const sand = (water, fluid) => Rock.read({ kind: 'oil', shale: 0, pores: .25, water, fluid });
near(sand(1, 'water').resist, 1.6, .001); near(sand(.25, 'oil').resist, 25.6, .001);

// 2. The field notes describe what the curves do
const middle = kind => { const log = Rock.sample(kind), i = 34, r = {}; for (const c of ['gamma', 'resist', 'dense', 'neutron']) r[c] = log[c][i]; return r; }, rock = {};
for (const kind in Rock.KINDS) rock[kind] = middle(kind);
assert(rock.shale.gamma > 90 && rock.shale.neutron - room(rock.shale) > .2);
near(rock.water.neutron, room(rock.water), .05); near(rock.oil.neutron, room(rock.oil), .05); near(rock.hot.neutron, room(rock.hot), .05);
assert(rock.oil.resist > 4 * rock.water.resist && rock.hot.gamma > 90);
assert(room(rock.gas) - rock.gas.neutron > .1);
assert(rock.tight.resist > rock.oil.resist && room(rock.tight) < .05 && rock.tight.neutron < .05);
assert(rock.coal.dense < 1.9 && rock.coal.neutron > .45);

// 3. Each well is 200 feet, has a water sand, and comes out the same for everybody
const again = fresh();
for (let n = 1; n <= 200; n++) {
  const log = Rock.well(n);
  assert.strictEqual(log.base - log.top, 200); assert.strictEqual(log.rock.length, 400);
  assert(log.beds.some(b => b.kind === 'water'));
  assert.deepStrictEqual(again.well(n).resist, log.resist);
}

// 4. The curves are enough. This analyst sees nothing else and follows the field notes.
const analyst = log => {
  const feet = Rock.worth(log).length, mean = (c, f) => (log[c][2 * f] + log[c][2 * f + 1]) / 2;
  const rows = Array.from({ length: feet }, (_, f) => {
    const dense = mean('dense', f), neutron = mean('neutron', f), porosity = room({ dense }), gap = neutron - porosity, pores = Math.sqrt((porosity ** 2 + neutron ** 2) / 2);
    return { sand: dense > 1.9 && gap < .15 && pores > .12, clean: gap < .06, wet: mean('resist', f) * pores ** 2 };
  });
  let ruler = Infinity; // the lowest reading over five feet of clean sand, with porosity taken out
  for (let f = 0; f + 5 <= feet; f++) { const five = rows.slice(f, f + 5); if (five.every(r => r.sand && r.clean)) ruler = Math.min(ruler, five.reduce((s, r) => s + r.wet, 0) / 5); }
  const plan = Rock.aim(rows.map(r => r.sand ? (r.wet > 3.5 * ruler ? 1 : -1) : 0));
  return plan.total < 5 ? [] : plan.guns;
};
const score = (value, guns) => guns.length ? guns.reduce((s, g) => s + value.slice(g, g + Rock.GUN).reduce((a, b) => a + b, 0), 0) : Rock.aim(value).total ? 0 : 10;
let most = 0, byNotes = 0, byNetwork = 0; const table = [];
for (let n = 1; n <= WELLS; n++) {
  const log = Rock.well(n), value = Rock.worth(log), best = Rock.aim(value).total || 10, it = score(value, Rock.rival(n).call(log).guns);
  most += best; byNotes += score(value, analyst(log)); byNetwork += it; table.push('well ' + n + ': ' + it + ' of ' + best);
}
assert(byNotes / most > .97);
console.log('All checks pass.');
console.log('First ' + WELLS + ' wells: ' + most + ' points. The field notes take ' + byNotes + ' (' + share(byNotes, most) + '). The network takes ' + byNetwork + ' (' + share(byNetwork, most) + ').');
for (const line of table) console.log(line);

// The same six plans with other random numbers: new porosity, water, clay and noise in each bed
const redraws = +process.argv[2] || 0, source = require('fs').readFileSync(require.resolve('./rock.js'), 'utf8'), scores = [[], [], [], [], [], []];
for (let i = 0; i < redraws; i++) {
  const module = {}; new Function('module', source.replace('9131 * n', 10001 + 2 * i + ' * n'))(module);
  scores.forEach((list, k) => { const other = module.exports, log = other.well(k + 1); list.push(score(other.worth(log), other.rival(k + 1).call(log).guns)); });
}
if (redraws) scores.forEach((list, k) => console.log('well ' + (k + 1) + ' over ' + redraws + ' redraws: average ' + (list.reduce((a, b) => a + b) / redraws).toFixed(1) + ', from ' + Math.min(...list) + ' to ' + Math.max(...list)));
