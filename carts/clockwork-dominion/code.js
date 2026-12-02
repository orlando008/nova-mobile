// Port of the NOVA-16 Clockwork Dominion simulation, story triggers, and panels.
const { min, max, floor, round, ceil, sqrt, sin, cos, log10 } = Math;
const ACT_NAMES = ['The Workshop', 'The Winding of the World', 'The Orrery'];
const GIFT_TIERS = [[1, 4, 5, 8, 9, 11, 12, 13, 21], [2, 3, 6, 7, 10, 14, 15, 16, 17, 18, 19, 22, 23], [20, 24, 25, 26]];
const HAND_ACTIONS = ['Make a cog', 'Wind a spring', 'Launch moths'];

export function createDominion(book, saved = null) {
  // --- Numbers (spec 5: by name to decillion, then 1.2E36) ---
  const BIG = ['thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion',
    'octillion', 'nonillion', 'decillion'];
  function commas(n) { return floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmt(n) {
    if (!(n >= 1e6)) return commas(max(0, n));
    const e = floor(log10(n) / 3);
    if (e <= BIG.length) return (n / 10 ** (3 * e)).toFixed(2) + ' ' + BIG[e - 1];
    return n.toExponential(1).toUpperCase().replace('+', '');
  }
  const SHORT = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  /** Short numbers for the panels' counters: 999,999 then 1.24M, 3.50B ... */
  function fmts(n) {
    if (!(n >= 1e6)) return commas(max(0, n));
    const e = floor(log10(n) / 3);
    if (e <= SHORT.length) return (n / 10 ** (3 * e)).toFixed(2) + SHORT[e - 1];
    return n.toExponential(1).toUpperCase().replace('+', '');
  }
  /** Costs, short: 9,500, then 150K, 2.5M, 100Qa (three figures at most). */
  function fmtc(n) {
    if (n < 1e4) return commas(n);
    const e = floor(log10(n) / 3), v = n / 10 ** (3 * e);
    return e <= SHORT.length ? +v.toPrecision(3) + SHORT[e - 1] : n.toExponential(1).toUpperCase().replace('+', '');
  }
  const money = (n) => (n < 1000 ? 'L ' + n.toFixed(2) : 'L ' + fmts(n)); // lire
  const rate = (n) => (n < 10 ? n.toFixed(1) : fmts(n));

  // --- The rules' numbers (spec section 5; the tests read them from here) ---
  const T = {
    brass0: 1000, spoolOz: 1000, spool0: 15, spoolRise: 1.5, spoolFall: 0.03, mktLow: 12, mktHigh: 24, dayLen: 360,
    price0: 0.25, priceStep: 0.01, priceMin: 0.01, priceMax: 99.99,
    sales0: 3, signMul: 1.3, priceExp: 1.6, signCost: 100, signMax: 30,
    tinkerCost: 5, tinkerMul: 1.12, tinkerRate: 1,
    benchCost: 1000, benchMul: 1.08, benchRate: 40,
    mindAt: 1000, insPerEsc: 10, insPerBarrel: 1000, // the mind opens at 1,000 cogs made
    riddle0: 500, riddleMul: 1.07, engineRate: 0.2, // a riddle's cost in insight; the engine's cleverness a second
    orderEvery: 90, orderLife: 180, orderPay: 3, // an order every 90 s, open for 180 s, paying 3 times the window's price
    contractLow: 5, // the contract buys brass when there is less than 5 seconds' worth
    unsold: 150, // cogs in stock that make the town's indifference a story line
    // Act II: the machines (each built from cogs, at a fixed price), spring power, the swarm
    regionOre: [0, 1e9, 1e13, 1e17, 6e23], // the ore of Rotella, Tuscany, Italy and the World
    digCost: 200000, foundCost: 200000, millCost: 200000, wheelCost: 100000, sbCost: 50000,
    machRate: 1000, draw: 10, wheelGen: 50, river: 0.6, riverDay: 240, sbCap: 10000, power0: 10000, handPower: 100,
    swarmGrow: 0.02, sulkAfter: 600, dreamIns: 20, dreamIng: 0.2,
    // Act III: a second's work for each moth, and the Rust
    stars: 3e22, moths0: 100000, mothsMin: 10, mothCost: 1e6, reachRate: 1e-3, windRate: 2.5e-5, harvRate: 1e4, copyRate: 0.004,
    lossRate: 0.002, rustAt: 1e6, rustKill: 0.01, sting: 0.01, rustFrom: 0.5, rustKeep: 0.5, lucia: 0.01,
    bp0: 6, mothIns: 50, draw0: 50000, nest0: 1000, nest: 0.0015,
  };
  const REGIONS = ['', 'Rotella', 'Tuscany', 'Italy', 'the World'];
  const LOTS = [1, 10, 100, 1000, 0]; // how many a press builds; 0 is as many as the cogs allow
  // The Banca's risks: the ledger's average growth and its spread, a minute.
  // BOLD also crashes now and then (a run on the bank: `crash` a minute, losing `loss` of the ledger), so it gains the most
  // on average but usually least over a long hold: a gamble for a quick profit. Each deposit pays a fee, and the lire stay
  // in for a while, so timing the market is not free.
  const RISKS = [{ n: 'CAREFUL', mu: 0.01, s: 0.004 }, { n: 'STEADY', mu: 0.025, s: 0.015 }, { n: 'BOLD', mu: 0.05, s: 0.06, crash: 0.04, loss: 0.5 }];
  const BANK = { fee: 0.02, lock: 120 };
  const GEARS = [8, 12, 16, 20, 24, 32, 40, 48]; // the gear riddles' box
  const ORDER_FOR = ['the bell tower', "the baker's clock", 'the mill wheel', "the inn's clock", "a ship's clock",
    'the church clock', 'a music box', 'the school clock', "the mayor's watch", 'the station clock'];
  const TICK = 0.1;

  // --- The run: everything in G is the game (saved by saveRun) ---
  const BESTS = ['The town is wound', 'The great launch', 'The orrery turns', 'The Dominion ending', 'The Rest ending'];
  let G = null;
  /** The rule a cycle changes (0 Scarce Brass, 1 The Red Sky, 2 Only Music Boxes; -1 none) and how strongly. */
  const ruleOf = (c) => (c > 0 ? (c - 1) % 3 : -1);
  const ruleMul = (c) => 1 + 0.5 * floor(max(0, c - 1) / 3);
  const RULES = ['Scarce Brass', 'The Red Sky', 'Only Music Boxes'];
  const RULE_HINT = ["The market's price for brass is doubled.", 'The Rust comes at a thousand stars, twice as strong.', 'Cogs sell for half, until MUSIC BOXES.'];
  function freshRun(seed, cyc = 0) {
    const r = ruleOf(cyc), k = ruleMul(cyc), work = 1 + 0.1 * cyc;
    return {
      cycle: cyc, brassX: r === 0 ? 2 * k : 1, rustAt: r === 1 ? 1e3 : T.rustAt, rustX: r === 1 ? 2 * k : 1, boxOnly: r === 2 ? k : 0,
      seed, act: 1, made: 0, cogs: 0, brass: T.brass0, coin: 0, price: T.price0, sign: 1, tinkers: 0, spool: T.spool0,
      day: 0, sold: 0, spools: 0, time: 0, mk: 0, priceMoves: 0,
      trust: 2, escapements: 1, barrels: 1, insight: 0, clev: 0, benches: 0, hand: 1,
      mTink: 1, mSales: 1, mRev: 1, mIns: 1, mBench: 1, mOz: 1, mAll: work, spoolOz: T.spoolOz, signDiv: 1,
      benchOn: 0, contract: 0, contractUse: 0, riddleOn: 0, bankOn: 0, ordersOn: 0, engine: 0, watch: 0,
      invs: 0, solved: 0, bank: 0, risk: 1, rng: seed >>> 0, orders: 0, oNeed: 0, oPay: 0, oLeft: 0, oNext: 30, oFor: 0,
      mind: 0, rTarget: 0, rPicks: 0, rCost: 0, rReward: 0, bankIn: 0, bankAt: -999,
      region: 0, ore: 0, yard: 0, diggers: 0, foundries: 0, mills: 0, wheels: 0, sbarrels: 0, power: 0, swarm: 0, dream: 0,
      ingen: 0, ingT: 0, dugT: 0, auto: 0, lot: 0, regDone: 0, wound: 0, trust2: 0, sulkT: 0, plans: 0, moth: 0,
      mDig: 1, mFound: 1, mMill: 1, mWheel: 1, mSB: 1, mDraw: 1, mMach: work, mHand: 1, mBarrel: 1,
      autoOn: 0, dreamOn: 0, noSulk: 0,
      moths: 0, mothsMax: 0, reached: 0, starsW: 0, starsP: 0, rust: 0, rustT: 0, lostT: 0, rustSeen: 0, trust3: 0, ending: 0, endD: 0, endR: 0,
      bpDrawn: 0, tr0: 0, tr1: 0, tr2: 0, tr3: 0, tr4: 0, tr5: 0, mSpeed: work, mWind: work, mCopy: 1, mHarv: 1, mCostM: 1, mShelter: 1, mWings: 1,
      mLoss: 1, mothIns: 0, rustName: 0, luciaOn: 0, orrery: 0, bpBonus: 0,
      told: Array(Math.ceil(STORY.length / 32)).fill(0), done: Array(4).fill(0), shown: Array(4).fill(0),
      mile: Array(MILES.length).fill(0),
    };
  }

  /** The run's own random numbers (mulberry32), so a saved run carries on the same way. */
  function rand() {
    let t = (G.rng = (G.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const gauss = () => sqrt(-2 * Math.log(1 - rand())) * cos(2 * Math.PI * rand());

  const market = () => (T.mktLow + (T.mktHigh - T.mktLow) * (0.5 - 0.5 * cos((2 * Math.PI * G.day) / T.dayLen))) * G.brassX;
  /** Cogs the town buys a second, at the current price and sign. */
  const salesRate = () => T.sales0 * T.signMul ** (G.sign - 1) * G.mSales * (T.price0 / G.price) ** T.priceExp;
  const tinkerCost = () => T.tinkerCost * T.tinkerMul ** G.tinkers;
  const benchCost = () => T.benchCost * T.benchMul ** G.benches;
  const signCost = () => (T.signCost * 2 ** (G.sign - 1)) / G.signDiv;
  const tinkerRate = () => G.tinkers * T.tinkerRate * G.mTink * G.mAll;
  const benchRate = () => (G.benchOn ? G.benches * T.benchRate * G.mBench * G.mAll : 0);
  const makeRate = () => tinkerRate() + benchRate();
  const insRate = () => (G.mind ? (G.escapements * T.insPerEsc + (G.act === 2 ? dreamShare() * swarmLog() * T.dreamIns : 0) + (G.mothIns ? log10(max(1, G.moths)) * T.mothIns : 0)) * G.mIns : 0);
  const insCap = () => G.barrels * T.insPerBarrel * G.mBarrel;
  const freeTrust = () => G.trust - (G.escapements - 1) - (G.barrels - 1);
  const fib = (k) => { let a = 1, b = 2; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return b; };
  /** The cogs made at which the next trust comes: 2,000, 3,000, 5,000, 8,000 ... (the Fibonacci numbers x 1,000). */
  const nextTrust = () => fib(G.trust - 2 - trustGiven()) * 1000;
  const trustGiven = () => INVS.reduce((total, invention) => total + (isDone(invention.id)
    ? invention.effect.filter(effect => effect.k === 'trust' && effect.op === '+').reduce((sum, effect) => sum + effect.v, 0)
    : 0), 0);
  const riddleCost = () => T.riddle0 * T.riddleMul ** G.solved;

  /** Make up to n cogs from the brass there is; returns how many. */
  function make(n) {
    n = min(n, floor(G.brass * G.mOz + 1e-9));
    if (n <= 0) { raise('nobrass'); return 0; }
    G.brass = max(0, G.brass - n / G.mOz); G.cogs += n; G.made += n;
    return n;
  }

  /** One tick of the world: dt seconds. */
  function step(dt) {
    if (G.act === 2) return step2(dt);
    if (G.act === 3) return step3(dt);
    if (G.act !== 1) return;
    G.time += dt; G.day += dt;
    G.spool += (market() - G.spool) * (1 - (1 - T.spoolFall) ** dt);
    if (G.contract && G.contractUse) for (let k = 0; k < 5 && G.brass * G.mOz < makeRate() * T.contractLow && G.coin >= G.spool; k++) ACT.brass();
    G.mk += makeRate() * dt;
    if (G.mk >= 1) { const n = floor(G.mk); G.mk -= n; make(n); }
    const s = min(G.cogs, salesRate() * dt);
    G.cogs -= s; G.sold += s; G.coin += (s * G.price * G.mRev) / (G.boxOnly && !isDone(10) ? 2 * G.boxOnly : 1);
    if (G.cogs >= T.unsold) raise('unsold');
    // the mind: insight up to what the barrels hold; trust from cogs made
    if (!G.mind && G.made >= T.mindAt) { G.mind = 1; raise('mind'); }
    G.insight = min(insCap(), G.insight + insRate() * dt);
    while (G.made >= nextTrust()) G.trust++;
    if (G.engine) G.clev += T.engineRate * dt;
    if (G.bank > 0) {
      const k = RISKS[G.risk], r = (k.mu * dt) / 60 + k.s * sqrt(dt / 60) * gauss();
      G.bank *= 1 + r;
      if (k.crash && rand() < (k.crash * dt) / 60) { G.bank *= 1 - k.loss; raise('bankdown'); }
      if (r < -0.01) raise('bankdown');
    }
    if (G.ordersOn) {
      if (G.oNeed) { G.oLeft -= dt; if (G.oLeft <= 0) G.oNeed = 0; }
      else if ((G.oNext -= dt) <= 0) newOrder();
    }
    checkInventions(); checkStory(); checkMiles();
  }

  function newOrder() {
    const r = max(1, makeRate() + salesRate() / 2);
    G.oNeed = max(50, round(r * (20 + rand() * 40)));
    G.oPay = G.oNeed * G.price * G.mRev * T.orderPay;
    G.oLeft = T.orderLife; G.oNext = T.orderEvery; G.oFor = floor(rand() * ORDER_FOR.length);
    raise('order');
  }

  // --- The gear riddles: two stages (a driver turning a driven gear, twice, on a shared axle) and an idler ---
  // The output turns (A / B) x (C / D) times for each turn of the input; two meshes turn it the same way, the idler
  // reverses it. A riddle's target and the player's picks are packed into numbers (rTarget, rPicks) for the save.
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  function ratio(a, b, c, d) { const n = a * c, m = b * d, g = gcd(n, m); return [n / g, m / g]; }
  const unpackPicks = (v) => [v & 7, (v >> 3) & 7, (v >> 6) & 7, (v >> 9) & 7, (v >> 12) & 1];
  const packPicks = (p) => p[0] | (p[1] << 3) | (p[2] << 6) | (p[3] << 9) | (p[4] << 12);
  function riddleTarget() { const v = G.rTarget; return [v & 255, (v >> 8) & 255, (v >> 16) & 1]; }
  function picked() { const p = unpackPicks(G.rPicks); return [...ratio(GEARS[p[0]], GEARS[p[1]], GEARS[p[2]], GEARS[p[3]]), p[4]]; }
  const ratioText = (n, m, rev) => `${n}:${m} ${rev ? 'reversed' : 'same way'}`;


  /** Apply the changes made by an invention. */
  function applyEffects(v) {
    for (const e of v.effect) {
      if (e.op === '*') G[e.k] *= e.v; else if (e.op === '+') G[e.k] += e.v; else G[e.k] = e.v;
    }
  }
  const actOf = (id) => (id <= 40 ? 1 : id <= 80 ? 2 : 3);

  // --- Act II: the Winding of the World. Ore is dug, smelted to brass and cut into cogs; every machine draws spring
  // power, which waterwheels wind (more or less as the river rises and falls) and spring barrels store ---
  const workShare = () => (G.dreamOn ? (10 - G.dream) / 10 : 1);
  const dreamShare = () => (G.dreamOn ? G.dream / 10 : 0);
  const swarmLog = () => log10(max(10, G.swarm));
  const sulking = () => !G.noSulk && G.sulkT >= T.sulkAfter;
  const machines = () => G.diggers + G.foundries + G.mills;
  const powerCap = () => T.power0 + G.sbarrels * T.sbCap * G.mSB;
  const powerNeed = () => machines() * T.draw * G.mDraw;
  const river = () => 1 + T.river * sin((2 * Math.PI * G.time) / T.riverDay);
  const powerGen = () => G.wheels * T.wheelGen * G.mWheel * river();
  const workBoost = () => 1 + workShare() * (sulking() && G.dream === 0 ? 0.5 : 1);
  const machRate = (n, m) => n * T.machRate * m * G.mMach * workBoost();
  const ingRate = () => dreamShare() * swarmLog() * T.dreamIng * (sulking() && G.dream === 10 ? 0.5 : 1);
  const COSTS2 = { diggers: 'digCost', foundries: 'foundCost', mills: 'millCost', wheels: 'wheelCost', sbarrels: 'sbCost' };
  const cost2 = (k) => T[COSTS2[k]];
  const worldOre = () => T.regionOre.reduce((a, b) => a + b, 0);
  let eff2 = 1; // the share of the machines' work the spring power could drive, last tick

  function step2(dt) {
    G.time += dt;
    // spring power: wound by the wheels, stored up to the barrels' total, drawn by every machine
    const have = G.power + powerGen() * dt, need = powerNeed() * dt;
    eff2 = need > 0 ? min(1, have / need) : 1;
    G.power = min(powerCap(), max(0, have - need * eff2));
    if (need > 0 && eff2 < 0.05) raise('nopower');
    // the chain: dig, smelt, cut
    const dug = min(G.ore, machRate(G.diggers, G.mDig) * eff2 * dt);
    G.ore -= dug; G.yard += dug; G.dugT += dug; G.wound = min(1, G.wound + dug / worldOre());
    if (G.ore <= 0 && G.region && G.regDone < G.region) { G.ore = 0; G.regDone = G.region; raise('regdone'); }
    if (G.regDone === 4) G.wound = 1; // every place dug: the world is all cogs
    const smelt = min(G.yard, machRate(G.foundries, G.mFound) * eff2 * dt);
    G.yard -= smelt; G.brass += smelt;
    const cut = min(G.brass, machRate(G.mills, G.mMill) * eff2 * dt);
    G.brass -= cut; G.cogs += cut * G.mOz; G.made += cut * G.mOz;
    // the old shop's tinkers and workbenches go on making cogs from Rotella's old clocks, so the chain can always begin again
    const old = makeRate() * dt; G.cogs += old; G.made += old;
    if (G.yard > 1e6 && G.yard > machRate(G.diggers, G.mDig) * 60) raise('yardfull');
    if (G.brass > 1e6 && G.brass > machRate(G.foundries, G.mFound) * 60) raise('brassfull');
    // the swarm grows by itself; at one end of the slider for too long, it sulks
    G.swarm *= 1 + (T.swarmGrow * dt) / 60;
    if (G.dreamOn && (G.dream === 0 || G.dream === 10)) { G.sulkT += dt; if (sulking()) raise('sulk'); } else G.sulkT = 0;
    const ing = ingRate() * dt; G.ingen += ing; G.ingT += ing;
    G.insight = min(insCap(), G.insight + insRate() * dt);
    // trust: one for each power of ten of cogs made from 100 million, and at 10, 100, 1,000 ... ingenuity
    const want = max(0, floor(log10(max(1, G.made))) - 7) + (G.ingT >= 10 ? floor(log10(G.ingT)) : 0);
    while (G.trust2 < want) { G.trust2++; G.trust++; }
    if (G.autoOn && G.auto) autoBuild(dt);
    checkInventions(); checkStory(); checkMiles();
  }

  /** How many of a machine a press builds now (the lot, or as many as the cogs allow). */
  const lotOf = (k) => { const n = LOTS[G.lot]; return n || max(1, floor(G.cogs / cost2(k))); };
  function build(k, n) {
    const c = cost2(k), can = min(n, floor(G.cogs / c));
    if (can < 1) return 0;
    G[k] += can; G.cogs -= can * c;
    return can;
  }
  /** The Tinker Works: a share of the cogs each second goes to the machine the chain needs most. */
  function autoBuild(dt) {
    let spend = G.cogs * (G.auto / 10) * min(1, dt * 2);
    for (let k = 0; k < 4 && spend > 0; k++) {
      const need = powerGen() < powerNeed() * 1.2 ? 'wheels' : powerCap() < powerNeed() * 20 ? 'sbarrels' : G.yard > machRate(G.foundries, G.mFound) * 10 ? 'foundries'
        : G.brass > machRate(G.mills, G.mMill) * 10 ? 'mills' : G.ore > 0 ? 'diggers' : 'mills';
      const n = floor(spend / 4 / cost2(need));
      if (n < 1) break;
      spend -= build(need, n) * cost2(need);
    }
  }

  function endAct(from) {
    checkMiles();
    emit('act');
    if (from === 1) {
      raise('act2');
      G.swarm = max(1000, G.tinkers * 1000 + G.benches * 10000);
      G.brass = 0;
      G.cogs = max(G.cogs, 0);
      scene('town');
    } else if (from === 2) {
      raise('act3');
      G.moths = G.mothsMax = T.moths0;
      G.yard = 0;
      G.brass = 0;
      scene('launch');
    } else {
      raise('choice');
    }
  }

  // --- Act III: the Orrery. Moths reach stars, wind them, and copy themselves from the cogs the wound stars give;
  // some are lost in the dark, and from the first million wound stars the Rust fights them ---
  const TRAITS = ['SPEED', 'WINDING', 'COPYING', 'HARVEST', 'WINGS', 'SHELTER'];
  const TRAIT_HINT = ['Reach new stars faster.', 'Wind the stars reached faster.', 'Moths build more moths, from cogs.',
    'More cogs from each wound star.', 'Fight the Rust: each point is a sharper sting.', 'Fewer moths lost in the dark.'];
  const tf = (i) => 1 + G['tr' + i]; // a trait's factor: one more for each blueprint in it
  /** Six, one for each power of ten of the most moths there have been (so they never shrink), and inventions'. */
  const blueprints = () => T.bp0 + floor(log10(max(1, G.mothsMax))) + G.bpBonus + G.bpDrawn;
  const drawCost = () => T.draw0 * 2 ** G.bpDrawn;
  const freeBp = () => blueprints() - TRAITS.reduce((s, _, i) => s + G['tr' + i], 0);
  const mothCost = () => T.mothCost * G.mCostM;
  const reachRate = () => G.moths * T.reachRate * tf(0) * G.mSpeed;
  const windRate = () => G.moths * T.windRate * tf(1) * G.mWind;
  /** Moths built a second: as many as the moths can build, and as the nests on the wound stars can hold. */
  const copyRate = () => min(G.moths * T.copyRate, T.nest0 + G.starsW * T.nest) * tf(2) * G.mCopy;
  const harvRate = () => G.starsW * T.harvRate * tf(3) * G.mHarv;
  const lossRate = () => (G.moths * T.lossRate * G.mLoss) / (tf(5) * G.mShelter);
  /** The Rust stung away a second: a share of it for each blueprint in WINGS (none in WINGS, no sting). */
  const stingRate = () => G.rust * T.sting * G.tr4 * G.mWings;
  const rustRate = () => G.rust * T.rustKill * G.rustX;

  function step3(dt) {
    G.time += dt;
    G.reached = min(T.stars, G.reached + reachRate() * dt);
    G.starsW = min(G.reached, G.starsW + windRate() * dt);
    if (G.starsW >= T.stars * 0.999999) G.starsW = T.stars;
    G.starsP = G.starsW / T.stars;
    const h = harvRate() * dt; G.cogs += h; G.made += h;
    const want = copyRate() * dt, n = min(want, G.cogs / mothCost());
    G.moths += n; G.cogs -= n * mothCost();
    if (want > 1 && n < want / 2) raise('nocogs');
    const lost = min(G.moths, lossRate() * dt); G.moths -= lost; G.lostT += lost;
    if (!G.rustSeen && G.starsW >= G.rustAt) { G.rustSeen = 1; G.rust = G.moths * 0.01; raise('rust'); emit('rust'); }
    if (G.rust > 0) {
      const took = min(G.moths, rustRate() * dt), stung = min(G.rust, stingRate() * dt);
      G.moths -= took; G.rustT += took;
      // the Rust grows only from the moths it takes and loses, and is never more than twice the moths: a blueprint in
      // WINGS always turns it back
      G.rust = min(2 * G.moths, G.rust + lost * T.rustFrom + took * T.rustKeep - stung);
      if (took > n + stung) raise('rustwins');
      if (G.luciaOn) { const back = G.rust * T.lucia * dt; G.rust -= back; G.moths += back; raise('luciahome'); }
      G.rust = max(0, G.rust);
    }
    G.moths = max(T.mothsMin, G.moths); // Marco always has a few moths left to begin again
    G.mothsMax = max(G.mothsMax, G.moths);
    G.insight = min(insCap(), G.insight + insRate() * dt);
    const want3 = max(0, floor(log10(max(1, G.starsW))));
    while (G.trust3 < want3) { G.trust3++; G.trust++; }
    checkInventions(); checkStory(); checkMiles();
  }

  // --- What the player can do (the panel's rows and the hand call these; the bot and the tests too) ---
  let why = '';
  const no = (s) => { why = s; return false; };
  const ACT = {
    hand() {
      if (G.act === 3) {
        const n = min(G.mHand, floor(G.cogs / mothCost()));
        if (n < 1) return no(`A moth costs ${fmtc(mothCost())} cogs.`);
        G.moths += n; G.cogs -= n * mothCost(); return true;
      }
      if (G.act === 2) { if (G.power >= powerCap()) return no('The springs are wound as far as they go.'); G.power = min(powerCap(), G.power + T.handPower * G.mHand); return true; }
      // stranded (no brass, no cogs to sell, not the lire for a spool): the shavings swept off the bench make a cog
      if (G.brass * G.mOz < 1 && G.cogs < 1 && G.coin < G.spool) { G.brass += 1 / G.mOz; raise('shavings'); }
      return make(G.hand) ? true : no('No brass left. Buy a spool from Signore Ferrese.');
    },
    build(k) { return build(k, lotOf(k)) ? true : no(`Not enough cogs: ${fmts(cost2(k))} each.`); },
    lot(d) { const l = G.lot + d; if (l < 0 || l >= LOTS.length) return no('There is no other size of lot.'); G.lot = l; return true; },
    dream(d) { const v = G.dream + d; if (v < 0 || v > 10) return no('The slider is at its end.'); G.dream = v; return true; },
    drawBp() { const c = drawCost(); if (G.insight < c) return no(`A blueprint costs ${fmtc(c)} insight.`); G.insight -= c; G.bpDrawn++; return true; },
    trait(i, d) {
      const v = G['tr' + i] + d;
      if (v < 0) return no('No blueprints in it to take back.');
      if (d > 0 && freeBp() < 1) return no('No blueprints left. More come with every power of ten of moths.');
      G['tr' + i] = v; return true;
    },
    auto(d) { const v = G.auto + d; if (v < 0 || v > 10) return no('That is as far as it goes.'); G.auto = v; return true; },
    price(d) {
      const p = round((G.price + d * T.priceStep) * 100) / 100;
      if (p < T.priceMin || p > T.priceMax) return no('That is as far as the price goes.');
      G.price = p; G.priceMoves++; raise(d > 0 ? 'priceup' : 'pricedown');
      return true;
    },
    brass() {
      if (G.coin < G.spool) return no('Not enough lire for a spool.');
      G.coin -= G.spool; G.brass += G.spoolOz; G.spool += T.spoolRise; G.spools++;
      return true;
    },
    sign() {
      if (G.sign >= T.signMax) return no('The sign is as grand as it can be.');
      const c = signCost(); if (G.coin < c) return no('Not enough lire to repaint the sign.');
      G.coin -= c; G.sign++;
      return true;
    },
    tinker() {
      const c = tinkerCost(); if (G.coin < c) return no('Not enough lire for the parts.');
      G.coin -= c; G.tinkers++;
      return true;
    },
    bench() {
      const c = benchCost(); if (G.coin < c) return no('Not enough lire for a workbench.');
      G.coin -= c; G.benches++;
      return true;
    },
    escapement() { if (freeTrust() < 1) return no(`No trust to spend. More comes at ${fmt(nextTrust())} cogs made.`); G.escapements++; return true; },
    barrel() { if (freeTrust() < 1) return no(`No trust to spend. More comes at ${fmt(nextTrust())} cogs made.`); G.barrels++; return true; },
    contract() { G.contractUse ^= 1; return true; },
    fill() {
      if (!G.oNeed) return no('There is no order waiting.');
      if (G.cogs < G.oNeed) return no(`Not enough cogs in stock: ${fmt(G.oNeed)} are needed.`);
      G.cogs -= G.oNeed; G.coin += G.oPay; G.oNeed = 0; G.orders++;
      return true;
    },
    invent(id) {
      const v = INV_BY[id];
      if (!v || isDone(id)) return no('Already made.');
      if (!isShown(id) || actOf(id) !== G.act) return no('That invention is not available.');
      if (!canAfford(v.cost)) return no(`Not yet: it needs ${costText(v.cost)}.`);
      pay(v.cost); G.done[id >> 5] |= 1 << (id & 31); G.invs++;
      const act = G.act, region = G.region;
      applyEffects(v); emit('invent');
      addLog(v.story);
      if (G.watch) raise('watch');
      if (v.id === 27) scene('rest');
      if (v.id === 99) scene('orrery');
      if (G.region !== region) { G.ore += T.regionOre[G.region]; emit('place'); } // a new place: its ore, on top of what is left
      if (G.act !== act) endAct(act);
      return true;
    },
    pose() {
      if (G.rTarget) return no('A riddle is already on the bench.');
      const c = riddleCost(); if (G.insight < c) return no(`A riddle costs ${fmt(c)} insight.`);
      G.insight -= c;
      const two = G.solved >= 5, pick = () => floor(rand() * GEARS.length);
      let t;
      do {
        const a = pick(), b = pick(), c2 = two ? pick() : 0, d = two ? pick() : 0;
        t = [...ratio(GEARS[a], GEARS[b], GEARS[c2], GEARS[d]), rand() < 0.5 ? 1 : 0];
      } while (t[0] === t[1] || t[0] > 255 || t[1] > 255);
      G.rTarget = t[0] | (t[1] << 8) | (t[2] << 16) | (1 << 20);
      G.rPicks = 0; G.rReward = round((two ? 10 : 5) * (1 + G.solved / 10)); G.rCost = c;
      return true;
    },
    gear(slot, d) {
      const p = unpackPicks(G.rPicks);
      p[slot] = slot === 4 ? p[4] ^ 1 : (p[slot] + d + GEARS.length) % GEARS.length;
      G.rPicks = packPicks(p); return true;
    },
    tryIt() {
      if (!G.rTarget) return no('Pose a riddle first.');
      const [n, m, rev] = riddleTarget(), [a, b, r] = picked();
      if (n !== a || m !== b || rev !== r) { emit('wrong'); return no(`Not yet: that turns ${ratioText(a, b, r)}.`); }
      G.clev += G.rReward; G.solved++; G.rTarget = 0; emit('solve');
      return true;
    },
    giveUp() { G.rTarget = 0; return true; },
    risk(d) { const r = G.risk + d; if (r < 0 || r > 2) return no('There is no other risk.'); G.risk = r; return true; },
    deposit(share) {
      const v = floor(G.coin * share * 100) / 100; if (v <= 0) return no('No lire to put in.');
      G.coin -= v; G.bank += v * (1 - BANK.fee); G.bankIn += v; G.bankAt = G.time; raise('bank1');
      return true;
    },
    withdraw() {
      if (G.bank <= 0) return no('The ledger is empty.');
      const w = ceil(G.bankAt + BANK.lock - G.time); if (w > 0) return no(`The lire stay in for ${w} s more.`);
      G.coin += G.bank; G.bank = 0; G.bankIn = 0; return true;
    },
  };

  // --- Triggers: `made:1000` (a number of the run has reached 1,000), `inv:7` (invention 7 is made), `ev:name` ---
  function parseTrig(s) {
    return s.split('&').map((p) => {
      const c = p.indexOf(':'), k = p.slice(0, c), v = p.slice(c + 1);
      return k === 'ev' ? { ev: v } : k === 'inv' ? { inv: +v } : { k, n: +v };
    });
  }
  const holds = (ts) => ts.every((t) => (t.inv ? isDone(t.inv) : t.k ? G[t.k] >= t.n : false));

  const STORY = book.story.map(([trigger, text]) => ({
    t: parseTrig(trigger), ev: trigger.startsWith('ev:') ? trigger.slice(3) : null, text,
  }));
  const INVS = book.inventions.map(([id, name, when, cost, effect, hint, story]) => ({
    id, name, when: parseTrig(when), cost: parseCost(cost), hint, story,
    effect: effect.split(' ').map(change => {
      const [, k, op, value] = change.match(/^(\w+)([*=+])([\d.]+)$/);
      return { k, op, v: Number(value) };
    }),
  }));
  const INV_BY = Object.fromEntries(INVS.map(invention => [invention.id, invention]));
  const MILES = book.milestones.map(([trigger, name]) => ({ t: parseTrig(trigger), name }));


  function parseCost(value) {
    return Object.fromEntries(value.split(' ').map(part => {
      const [key, amount] = part.split(':');
      return [key, Number(amount)];
    }));
  }
  const COST_HAVE = { ins: () => G.insight, clev: () => G.clev, ing: () => G.ingen, lire: () => G.coin, cogs: () => G.cogs, trust: () => freeTrust() };
  const COST_KEY = { ins: 'insight', clev: 'clev', ing: 'ingen', lire: 'coin', cogs: 'cogs', trust: 'trust' };
  const canAfford = (c) => Object.keys(c).every((k) => COST_HAVE[k]() >= c[k]);
  function pay(c) { for (const k in c) G[COST_KEY[k]] -= c[k]; }
  function costText(c) {
    return Object.keys(c).map((k) => (k === 'lire' ? 'L ' + fmtc(c[k]) : `${fmtc(c[k])} ${{ ins: 'insight', clev: 'cleverness', ing: 'ingenuity' }[k] ?? k}`)).join(' + ');
  }
  const isDone = (id) => (G.done[id >> 5] >>> (id & 31)) & 1;
  const isShown = (id) => (G.shown[id >> 5] >>> (id & 31)) & 1;
  function checkInventions() {
    for (const v of INVS) if (!isShown(v.id) && holds(v.when)) { G.shown[v.id >> 5] |= 1 << (v.id & 31); }
  }
  const available = () => INVS.filter((v) => isShown(v.id) && !isDone(v.id) && actOf(v.id) === G.act);

  // --- The story: each line told once a run, when its trigger first holds ---
  const isTold = (j) => (G.told[j >> 5] >>> (j & 31)) & 1;
  function tell(j) { G.told[j >> 5] |= 1 << (j & 31); addLog(STORY[j].text); }
  function checkStory() { for (let j = 0; j < STORY.length; j++) if (!STORY[j].ev && !isTold(j) && holds(STORY[j].t)) tell(j); }
  function raise(ev) { for (let j = 0; j < STORY.length; j++) if (STORY[j].ev === ev && !isTold(j)) tell(j); }

  // --- The panels (spec 4): each tab gives its counters and its rows ---
  // A row has a label, value, help text, and either a button action or a stepper.
  const TABS = [
    {
      name: 'WORKSHOP', acts: 1,
      info: () => [`In stock ${fmts(G.cogs)}`, `Brass ${fmts(G.brass)} oz`, `Town buys ${rate(salesRate())}/s`],
      rows: () => {
        const r = [
          { t: 'Price per cog', v: () => money(G.price), adj: (d) => ACT.price(d), ok: () => true, h: () => 'Raising the price slows sales but earns more per cog.' },
          { id: 'brass', t: `Buy brass, ${fmt(G.spoolOz)} oz`, v: () => money(G.spool), a: ACT.brass, ok: () => G.coin >= G.spool, h: () => `Signore Ferrese's price follows the market: near ${money(market())}.` },
        ];
        if (G.contract) r.push({ t: "Signore Ferrese's contract", v: () => (G.contractUse ? 'ON' : 'OFF'), a: ACT.contract, ok: () => true, h: () => 'When ON, brass is bought by itself before it runs out.' });
        if (G.oNeed) r.unshift({ id: 'order', t: `Order: ${ORDER_FOR[G.oFor]}, ${fmts(G.oNeed)} cogs`, v: () => money(G.oPay), a: ACT.fill, ok: () => G.cogs >= G.oNeed, h: () => `Fill it from stock: ${ceil(G.oLeft)} s left.` });
        r.push({ id: 'sign', t: `Shop sign, level ${G.sign}`, v: () => (G.sign >= T.signMax ? 'done' : money(signCost())), a: ACT.sign, ok: () => G.sign < T.signMax && G.coin >= signCost(), h: () => `A grander sign: the town buys ${round((T.signMul - 1) * 100)}% more.` });
        return r;
      },
    },
    {
      name: 'HELPERS', acts: 1, when: () => G.made >= 20 || G.tinkers > 0,
      info: () => [`Tinkers ${fmts(G.tinkers)}`, ...(G.benchOn ? [`Benches ${fmts(G.benches)}`] : []), `making ${rate(makeRate())}/s`],
      rows: () => {
        const r = [{ t: 'Wind up a tinker', v: () => money(tinkerCost()), a: ACT.tinker, ok: () => G.coin >= tinkerCost(), h: () => `A tinker makes ${rate(T.tinkerRate * G.mTink * G.mAll)} cogs a second.` }];
        if (G.benchOn) r.push({ t: 'Build a workbench', v: () => money(benchCost()), a: ACT.bench, ok: () => G.coin >= benchCost(), h: () => `A workbench makes ${rate(T.benchRate * G.mBench * G.mAll)} cogs a second.` });
        return r;
      },
    },
    {
      name: 'WORLD', acts: 2,
      info: () => [G.region ? `${REGIONS[G.region]}: ${fmts(G.ore)} oz of ore` : 'Rotella is awake', `Spring power ${fmts(G.power)}/${fmts(powerCap())}`],
      rows: () => [
        { t: 'Ore in the yard', v: () => `${fmts(G.yard)} oz`, ok: () => true, h: () => `Dug ${rate(machRate(G.diggers, G.mDig) * eff2)}/s; foundries smelt it to brass.` },
        { t: 'Brass by the mills', v: () => `${fmts(G.brass)} oz`, ok: () => true, h: () => `Smelted ${rate(machRate(G.foundries, G.mFound) * eff2)}/s; cog mills cut it.` },
        { t: 'Cogs', v: () => fmts(G.cogs), ok: () => true, h: () => `Cut ${rate(machRate(G.mills, G.mMill) * eff2 * G.mOz)}/s, and ${rate(makeRate())}/s from the old shop.` },
        { t: 'Spring power', v: () => `+${rate(powerGen())} -${rate(powerNeed())}`, ok: () => eff2 > 0.99, h: () => (eff2 < 0.99 ? `Too little: the machines run at ${round(eff2 * 100)}%.` : 'Enough to drive every machine. The river rises and falls.') },
        { t: 'The world', v: () => `${(G.wound * 100).toFixed(G.wound < 0.01 ? 4 : 1)}% wound`, ok: () => true, h: () => 'How much of the world\'s metal is cogs now.' },
      ],
    },
    {
      name: 'MACHINES', acts: 2, when: () => G.region,
      info: () => [`Cogs ${fmts(G.cogs)}`, `Machines ${fmts(machines())}`],
      rows: () => {
        const m = (k, t, h) => ({ id: k, t: `${t} (${fmts(G[k])})`, v: () => (LOTS[G.lot] ? fmtc(cost2(k) * LOTS[G.lot]) : `${fmtc(cost2(k))} each`), a: () => ACT.build(k), ok: () => G.cogs >= cost2(k), h });
        const r = [
          { t: 'Build in lots of', v: () => LOTS[G.lot] ? fmt(LOTS[G.lot]) : 'MAX', adj: (d) => ACT.lot(d), ok: () => true, h: () => 'Choose how many machines to build per tap.' },
          m('diggers', 'Diggers', () => `Each digs ${rate(machRate(1, G.mDig))} oz of ore a second.`),
          m('foundries', 'Foundries', () => `Each smelts ${rate(machRate(1, G.mFound))} oz of ore to brass a second.`),
          m('mills', 'Cog Mills', () => `Each cuts ${rate(machRate(1, G.mMill))} oz of brass to cogs a second.`),
          m('wheels', 'Waterwheels', () => `Each winds ${rate(T.wheelGen * G.mWheel)} spring power a second.`),
          m('sbarrels', 'Spring Barrels', () => `Each stores ${fmts(T.sbCap * G.mSB)} spring power.`),
        ];
        if (G.autoOn) r.push({ t: 'The Tinker Works', v: () => `${G.auto * 10}%`, adj: (d) => ACT.auto(d), ok: () => true, h: () => 'The share of cogs the tinkers build machines with.' });
        return r;
      },
    },
    {
      name: 'SWARM', acts: 2,
      info: () => [`${fmts(G.swarm)} tinkers`, ...(G.dreamOn ? [`Ingenuity ${fmts(G.ingen)}`, `+${rate(ingRate())}/s`] : [])],
      rows: () => {
        if (!G.dreamOn) return [{ t: 'The swarm is working', v: () => `x${workBoost().toFixed(1)}`, ok: () => true, h: () => 'Every tinker works the machines: they run twice as fast.' }];
        return [
          { t: 'Dream time', v: () => `${G.dream * 10}%`, adj: (d) => ACT.dream(d), ok: () => true, h: () => (sulking() ? 'The swarm is sulking: move the slider.' : 'Work runs the machines faster; dreams bring ingenuity.') },
          { t: 'The machines run', v: () => `x${workBoost().toFixed(2)}`, ok: () => true, h: () => 'All at WORK: twice as fast.' },
          { t: 'Dreams bring', v: () => `${rate(ingRate())} ingenuity/s`, ok: () => true, h: () => 'And insight too. More tinkers, more dreams.' },
        ];
      },
    },
    {
      name: 'STARS', acts: 3,
      info: () => [`Reached ${fmts(G.reached)}`, `Wound ${fmts(G.starsW)} of ${fmts(T.stars)}`],
      rows: () => {
        const r = [
          { t: 'The orrery', v: () => `${(G.starsP * 100).toFixed(G.starsP < 0.01 ? 6 : 2)}% wound`, ok: () => true, h: () => 'Every star in the universe, wound into its place.' },
          { t: 'Stars reached', v: () => `+${rate(reachRate())}/s`, ok: () => true, h: () => 'SPEED reaches them faster.' },
          { t: 'Stars wound', v: () => `+${rate(min(windRate(), G.reached - G.starsW + windRate()))}/s`, ok: () => G.reached > G.starsW || G.starsW === T.stars, h: () => (G.reached <= G.starsW + 1 ? 'Every star reached is wound: SPEED would find more.' : 'WINDING winds them faster.') },
        ];
        if (G.rustSeen) r.push({ t: 'The Rust', v: () => (G.rustName ? `${fmts(G.rust)} moths` : '?'), ok: () => stingRate() >= rustRate(), h: () => (G.rustName ? `It takes ${rate(rustRate())} moths/s; wings sting ${rate(stingRate())}.` : 'Red moths, flying against the others.') });
        return r;
      },
    },
    {
      name: 'MOTHS', acts: 3,
      info: () => [`${fmts(G.moths)} moths`, `Cogs ${fmts(G.cogs)}`],
      rows: () => [
        { t: 'Moths built by moths', v: () => `+${rate(min(copyRate(), G.cogs / mothCost() / TICK))}/s`, ok: () => true, h: () => 'COPYING builds more, as long as there are cogs.' },
        { t: 'Cogs from the stars', v: () => `+${rate(harvRate())}/s`, ok: () => true, h: () => 'HARVEST gets more from each wound star.' },
        { t: 'Lost in the dark', v: () => `${rate(lossRate())}/s`, ok: () => true, h: () => `SHELTER keeps them safe. ${fmts(G.lostT)} lost so far.` },
      ],
    },
    {
      name: 'DESIGN', acts: 3,
      info: () => [`Blueprints ${freeBp()} of ${blueprints()}`],
      rows: () => [...TRAITS.map((n, i) => ({ t: n, v: () => String(G['tr' + i]), adj: (d) => ACT.trait(i, d), ok: () => true, h: () => TRAIT_HINT[i] })),
        { t: 'Draw a blueprint', v: () => `${fmtc(drawCost())} insight`, a: ACT.drawBp, ok: () => G.insight >= drawCost(), h: () => 'One more blueprint. Each costs twice the last.' }],
    },
    {
      name: 'MIND', when: () => G.mind,
      info: () => [`Trust ${freeTrust()} of ${G.trust}`, `Insight ${fmts(G.insight)}/${fmts(insCap())}`, `+${rate(insRate())}/s`],
      rows: () => [
        { id: 'escapement', t: `Fit an escapement (${G.escapements})`, v: () => '1 trust', a: ACT.escapement, ok: () => freeTrust() >= 1, h: () => `Each thinks ${rate(T.insPerEsc * G.mIns)} insight a second. ${G.act === 1 ? `Trust at ${fmts(nextTrust())} cogs made.` : 'Trust grows as you expand.'}` },
        { id: 'barrel', t: `Fit a barrel (${G.barrels})`, v: () => '1 trust', a: ACT.barrel, ok: () => freeTrust() >= 1, h: () => `Each holds ${fmt(T.insPerBarrel)} insight more. ${G.act === 1 ? `Trust at ${fmts(nextTrust())} cogs made.` : 'Trust grows as you expand.'}` },
      ],
    },
    {
      name: 'INVENT', when: () => G.mind,
      info: () => [`Insight ${fmts(G.insight)}`, ...(G.act === 3 ? [] : G.act === 2 ? [`Ingenuity ${fmts(G.ingen)}`] : G.riddleOn ? [`Cleverness ${fmts(G.clev)}`] : []), `Made ${G.invs}`],
      rows: () => {
        const r = available().map((v) => ({ id: `invention-${v.id}`, t: v.name, v: () => costText(v.cost), a: () => ACT.invent(v.id), ok: () => canAfford(v.cost), h: () => v.hint }));
        return r.length ? r : [{ t: 'Nothing to invent yet', v: () => '', ok: () => false, h: () => 'New ideas come as the shop grows.' }];
      },
    },
    {
      name: 'RIDDLES', acts: 1, when: () => G.riddleOn,
      info: () => (G.rTarget ? [`Wanted ${ratioText(...riddleTarget())}`, `Now ${ratioText(...picked())}`] : [`Cleverness ${fmts(G.clev)}`, `Solved ${G.solved}`, ...(G.engine ? [`+${rate(T.engineRate)}/s`] : [])]),
      rows: () => {
        if (!G.rTarget) return [{ t: 'Pose a riddle', v: () => `${fmts(riddleCost())} insight`, a: ACT.pose, ok: () => G.insight >= riddleCost(), h: () => 'Build a gear train that turns as the riddle asks.' }];
        const p = unpackPicks(G.rPicks), names = ['First driver', 'First driven', 'Second driver', 'Second driven'];
        const r = names.slice(0, G.solved < 5 ? 2 : 4).map((t, k) => ({ t, v: () => `${GEARS[p[k]]} teeth`, adj: (d) => ACT.gear(k, d), ok: () => true, h: () => 'Output turns = (driver / driven) x (driver / driven).' }));
        r.push({ t: 'Idler gear', v: () => p[4] ? 'one' : 'none', a: () => ACT.gear(4, 0), ok: () => true, h: () => 'An idler gear turns the output the other way.' });
        r.push({ t: 'Try it', v: () => `+${G.rReward} cleverness`, a: ACT.tryIt, ok: () => true, h: () => 'See if the train turns as the riddle asks.' });
        r.push({ t: 'Give up', v: () => '', a: ACT.giveUp, ok: () => true, h: () => 'Put the riddle away. The insight it cost is spent.' });
        return r;
      },
    },
    {
      name: 'BANCA', acts: 1, when: () => G.bankOn,
      info: () => [`Ledger ${money(G.bank)}`, `put in ${money(G.bankIn)}`],
      rows: () => [
        { t: 'Risk', v: () => RISKS[G.risk].n, adj: (d) => ACT.risk(d), ok: () => true, h: () => [`Slow and sure: about +1% a minute.`, `About +2.5% a minute, and some ups and downs.`, `+5% a minute, but now and then it loses half.`][G.risk] },
        { t: 'Put in half your lire', v: () => money(G.coin / 2), a: () => ACT.deposit(0.5), ok: () => G.coin > 0, h: () => `The bank keeps ${BANK.fee * 100}% of each deposit. Locked for ${BANK.lock / 60} min.` },
        { t: 'Put in all your lire', v: () => money(G.coin), a: () => ACT.deposit(1), ok: () => G.coin > 0, h: () => `The bank keeps ${BANK.fee * 100}% of each deposit. Locked for ${BANK.lock / 60} min.` },
        { t: 'Take it all out', v: () => money(G.bank), a: ACT.withdraw, ok: () => G.bank > 0 && G.time >= G.bankAt + BANK.lock, h: () => (G.time < G.bankAt + BANK.lock ? `Locked for ${ceil(G.bankAt + BANK.lock - G.time)} s more.` : 'Everything in the ledger back into your hand.') },
      ],
    },
  ];

  const signals = new Set();
  const emit = signal => signals.add(signal);
  let pendingScene = null;
  const scene = name => { pendingScene = { name, shot: 0 }; };
  let log = [];
  function addLog(text) {
    log.push(text);
    emit('story');
  }

  const freshRecords = () => ({ cycles: 0, endings: 0, cogs: 0, times: BESTS.map(() => 0) });
  let records = freshRecords();

  function checkMiles() {
    MILES.forEach((milestone, index) => {
      if (G.mile[index] || !holds(milestone.t)) return;
      G.mile[index] = floor(G.time) + 1;
      emit('mile');
      const best = BESTS.indexOf(milestone.name);
      if (best >= 0 && (!records.times[best] || G.mile[index] < records.times[best])) {
        records.times[best] = G.mile[index];
      }
    });
  }

  function gains() {
    return G ? MILES.flatMap((milestone, index) => G.mile[index]
      ? [{ name: milestone.name, seconds: G.mile[index] - 1 }] : []) : [];
  }

  function completed() {
    return {
      ...records,
      best: BESTS.map((name, index) => ({ name, seconds: records.times[index] ? records.times[index] - 1 : null })),
    };
  }

  function gifts() {
    return GIFT_TIERS.map((tier, index) => INV_BY[tier[(records.cycles * [5, 7, 1][index] + index) % tier.length]]);
  }

  function cycleRule() {
    const rule = ruleOf(records.cycles);
    return records.cycles ? { name: RULES[rule], hint: RULE_HINT[rule], boost: records.cycles * 10 } : null;
  }

  function start(seed, gift = null) {
    const awarded = gifts().find(option => option.id === gift);
    const cycle = awarded ? records.cycles : 0;
    G = freshRun(seed >>> 0, cycle);
    eff2 = 1;
    log = [];
    if (awarded) {
      G.done[gift >> 5] |= 1 << (gift & 31);
      G.invs++;
      applyEffects(awarded);
      addLog(awarded.story);
    }
    raise('start');
    checkInventions();
    checkMiles();
    scene('opening');
  }

  function choose(choice) {
    if (G?.act !== 4 || (choice !== 0 && choice !== 1)) return false;
    G.ending = choice + 1;
    G.endD = Number(choice === 0);
    G.endR = Number(choice === 1);
    records.endings |= 1 << choice;
    records.cycles = max(records.cycles, G.cycle + 1);
    records.cogs += G.made;
    checkMiles();
    raise(choice === 0 ? 'dominion' : 'rest');
    G.act = 5;
    scene(choice === 0 ? 'dominion' : 'stop');
    return true;
  }

  function snapshot() {
    return structuredClone({ format: 1, run: G, records, log, efficiency: eff2, scene: pendingScene });
  }

  function restore(save) {
    if (save?.format !== 1) return;
    const numeric = value => typeof value === 'number' && Number.isFinite(value);
    const { run } = save;
    if (run && Number.isInteger(run.act) && run.act >= 1 && run.act <= 5 &&
        Number.isInteger(run.cycle) && run.cycle >= 0 && Number.isInteger(run.seed)) {
      const initial = freshRun(run.seed, run.cycle);
      const compatible = Object.entries(initial).every(([key, value]) => Array.isArray(value)
        ? Array.isArray(run[key]) && run[key].length === value.length && run[key].every(numeric)
        : numeric(run[key]));
      if (compatible) G = structuredClone(run);
    }
    const previous = save.records;
    if (previous && [previous.cycles, previous.endings, previous.cogs].every(numeric) &&
        previous.cycles >= 0 && Number.isInteger(previous.cycles) &&
        Array.isArray(previous.times) && previous.times.length === BESTS.length && previous.times.every(numeric)) {
      records = structuredClone(previous);
    }
    if (G && Array.isArray(save.log)) log = save.log.filter(text => typeof text === 'string');
    if (G && numeric(save.efficiency)) eff2 = save.efficiency;
    if (G && Number.isInteger(save.scene?.shot) && Object.hasOwn(book.scenes, save.scene.name) &&
        book.scenes[save.scene.name][save.scene.shot]) pendingScene = { ...save.scene };
  }

  const tabs = () => G && G.act <= 3
    ? TABS.filter(tab => (!tab.acts || tab.acts === G.act) && (!tab.when || tab.when()))
    : [];
  function rows(name) {
    const tab = tabs().find(item => item.name === name);
    return tab ? tab.rows() : [];
  }

  function panel(name) {
    const tab = tabs().find(item => item.name === name);
    return tab && {
      info: tab.info(),
      rows: tab.rows().map(({ id, t, v, a, adj, ok, h }) => ({
        key: id ?? t, label: t, value: v(), help: h(), enabled: ok(), action: Boolean(a), stepper: Boolean(adj),
      })),
    };
  }

  function press(tab, key, direction) {
    if (!G || G.act > 3 || pendingScene) return { ok: false };
    const row = rows(tab).find(row => (row.id ?? row.t) === key);
    const action = direction === -1 || direction === 1 ? row?.adj : row?.a;
    if (!action) return { ok: false };
    return perform(() => action(direction), 'buy');
  }

  function perform(action, cue) {
    why = '';
    const ok = action();
    if (ok) {
      emit(cue);
      checkInventions();
      checkStory();
      checkMiles();
    } else {
      emit('no');
    }
    return { ok, why };
  }

  function examine() {
    if (!G) return null;
    const primary = G.act === 1 ? money(G.coin) : G.act === 2 ? fmts(G.cogs) : fmts(G.moths);
    const secondary = G.act === 1 ? 'Lire' : G.act === 2 ? 'Cogs in stock' : 'Moths';
    return {
      act: G.act, name: ACT_NAMES[G.act - 1], cycle: G.cycle, ending: G.ending,
      cogsMade: fmts(G.made), primary, secondary, time: G.time,
      hand: G.act === 1 && G.hand > 1 ? `Make ${G.hand} cogs` : HAND_ACTIONS[G.act - 1],
      handHelp: G.act === 1
        ? `${fmts(G.brass)} oz of brass · ${rate(makeRate())}/s from helpers`
        : G.act === 2
          ? `${fmts(G.power)} / ${fmts(powerCap())} spring power`
          : `${fmtc(mothCost())} cogs per moth`,
      rust: G.act === 3 && G.rust > G.moths * 0.2,
    };
  }

  function lookAtScene() {
    if (!pendingScene) return null;
    const { name, shot } = pendingScene;
    const shots = book.scenes[name];
    return { name, shot, count: shots.length, ...shots[shot] };
  }

  function advanceScene(skip = false) {
    if (!pendingScene) return;
    if (skip || pendingScene.shot + 1 >= book.scenes[pendingScene.name].length) pendingScene = null;
    else pendingScene.shot++;
  }

  restore(saved);
  return {
    start, choose, snapshot, examine, gains, completed, gifts, cycleRule, panel, press,
    tabs: () => tabs().map(tab => tab.name),
    history: () => [...log],
    lookAtScene,
    advanceScene,
    tick: () => { if (G && !pendingScene) step(TICK); },
    hand: () => G && G.act <= 3 && !pendingScene
      ? perform(ACT.hand, ['cog', 'wind', 'moth'][G.act - 1]) : { ok: false },
    feedback: () => {
      const events = [...signals];
      signals.clear();
      return events;
    },
  };
}
