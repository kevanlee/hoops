(() => {

"use strict";

const __mod_random = (() => {
function normalizeSeed(seedInput = "") {
  const trimmed = String(seedInput).trim();
  if (trimmed) {
    return trimmed;
  }

  return `run-${Date.now()}`;
}

function seedToState(seed) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

function randomFloat() {
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    globalThis.crypto.getRandomValues(values);
    return values[0] / 4294967296;
  }
  return Math.random();
}

function nextRandom(rngState) {
  const nextState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0 || 1;
  return {
    rngState: nextState,
    value: nextState / 4294967296
  };
}

function shuffleWithState(list, rngState) {
  const copy = [...list];
  let nextState = rngState;

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const randomStep = nextRandom(nextState);
    nextState = randomStep.rngState;
    const j = Math.floor(randomStep.value * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return {
    result: copy,
    rngState: nextState
  };
}

function shuffleRandom(list) {
  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFloat() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function deriveWinConditions(roundNumber) {
  const round = Math.max(1, Number(roundNumber) || 1);
  const target = 25 + Math.floor((round - 1) * 1.5);
  const maxTurns = Math.max(17, 25 - Math.floor((round - 1) / 4));
  return { maxTurns, target };
}
return { normalizeSeed, seedToState, nextRandom, shuffleWithState, shuffleRandom, deriveWinConditions };
})();

const __mod_cards = (() => {
const KINGDOM_COUNT = 10;

const cardDefs = {
  copper: {
    id: "copper",
    name: "Hustle",
    type: "treasure",
    cost: 0,
    treasure: 1,
    text: "+1 Momentum"
  },
  silver: {
    id: "silver",
    name: "Chemistry",
    type: "treasure",
    cost: 3,
    treasure: 2,
    text: "+2 Momentum"
  },
  gold: {
    id: "gold",
    name: "Clutch",
    type: "treasure",
    cost: 6,
    treasure: 3,
    text: "+3 Momentum"
  },
  estate: {
    id: "estate",
    name: "Layup",
    type: "victory",
    cost: 2,
    vp: 1,
    text: "1 Point"
  },
  duchy: {
    id: "duchy",
    name: "And-1",
    type: "victory",
    cost: 5,
    vp: 3,
    text: "3 Points"
  },
  province: {
    id: "province",
    name: "Logo 3",
    type: "victory",
    cost: 8,
    vp: 6,
    text: "6 Points"
  },
  gardens: {
    id: "gardens",
    name: "Fast Break",
    type: "victory",
    cost: 4,
    text: "Worth 1 point per 10 cards in your deck.",
    vpDynamic: "gardens"
  },
  chapel: {
    id: "chapel",
    name: "Posterize",
    type: "action",
    cost: 2,
    effect: { special: "chapel" },
    text: "Trash up to 4 cards from your hand."
  },
  cellar: {
    id: "cellar",
    name: "Crossover",
    type: "action",
    cost: 2,
    effect: { actions: 1, special: "cellar" },
    text: "+1 Play. Discard any number of cards, then draw that many."
  },
  harbinger: {
    id: "harbinger",
    name: "Turnover",
    type: "action",
    cost: 3,
    effect: { cards: 1, actions: 1, special: "harbinger" },
    text: "+1 Card, +1 Play. Put a card from your discard pile onto your deck."
  },
  village: {
    id: "village",
    name: "Boomshakalaka",
    type: "action",
    cost: 3,
    effect: { cards: 1, actions: 2 },
    text: "+1 Card, +2 Plays"
  },
  smithy: {
    id: "smithy",
    name: "3 in the Key",
    type: "action",
    cost: 4,
    effect: { cards: 3 },
    text: "+3 Cards"
  },
  market: {
    id: "market",
    name: "Pick & Roll",
    type: "action",
    cost: 5,
    effect: { cards: 1, actions: 1, buys: 1, coins: 1 },
    text: "+1 Card, +1 Play, +1 Add, +1 Momentum"
  },
  festival: {
    id: "festival",
    name: "Screen",
    type: "action",
    cost: 5,
    effect: { actions: 2, buys: 1, coins: 2 },
    text: "+2 Plays, +1 Add, +2 Momentum"
  },
  laboratory: {
    id: "laboratory",
    name: "Spacing",
    type: "action",
    cost: 5,
    effect: { cards: 2, actions: 1 },
    text: "+2 Cards, +1 Play"
  },
  workshop: {
    id: "workshop",
    name: "Shootaround",
    type: "action",
    cost: 3,
    effect: { special: "gainToTopDeckMaxCost", maxCost: 4 },
    text: "Gain a card costing up to 4 to the top of your deck."
  },
  remodel: {
    id: "remodel",
    name: "Hook Shot",
    type: "action",
    cost: 4,
    effect: { special: "remodel" },
    text: "Trash a card from your hand. Gain a card costing up to 2 more to discard."
  },
  conspirator: {
    id: "conspirator",
    name: "Rebound",
    type: "action",
    cost: 4,
    effect: { coins: 2, special: "conspirator" },
    text: "+2 Momentum. If you've played at least 2 Plays before this one this possession: +1 Card, +1 Play."
  },
  marketSquare: {
    id: "marketSquare",
    name: "Alley Oop",
    type: "action",
    cost: 3,
    effect: { cards: 1, actions: 1, coins: 1 },
    text: "+1 Card, +1 Play, +1 Momentum"
  },
  councilRoom: {
    id: "councilRoom",
    name: "Timeout",
    type: "action",
    cost: 5,
    effect: { cards: 4, buys: 1 },
    text: "+4 Cards, +1 Add"
  },
  forge: {
    id: "forge",
    name: "Deep Bag",
    type: "action",
    cost: 5,
    effect: { cards: 1, coins: 3 },
    text: "+1 Card, +3 Momentum"
  },
  mint: {
    id: "mint",
    name: "Dime",
    type: "action",
    cost: 4,
    effect: { coins: 3 },
    text: "+3 Momentum"
  },
  countingHouse: {
    id: "countingHouse",
    name: "Scoreboard",
    type: "action",
    cost: 6,
    effect: { buys: 2, coins: 2 },
    text: "+2 Adds, +2 Momentum"
  },
  planning: {
    id: "planning",
    name: "Stepback",
    type: "action",
    cost: 3,
    effect: { actions: 2, coins: 1 },
    text: "+2 Plays, +1 Momentum"
  },
  expansion: {
    id: "expansion",
    name: "Benchwarmer",
    type: "action",
    cost: 5,
    effect: { special: "gainToTopDeckMaxCost", maxCost: 5 },
    text: "Gain a card costing up to 5 to the top of your deck."
  },
  rebrand: {
    id: "rebrand",
    name: "Trade Deadline",
    type: "action",
    cost: 5,
    effect: { special: "remodelPlus" },
    text: "Trash a card from your hand. Gain a card costing up to 3 more to discard."
  },
  engineRoom: {
    id: "engineRoom",
    name: "Engine Room",
    type: "action",
    cost: 6,
    effect: { cards: 2, actions: 2 },
    text: "+2 Cards, +2 Plays"
  },
  grandMarket: {
    id: "grandMarket",
    name: "Jam",
    type: "action",
    cost: 6,
    effect: { cards: 1, actions: 1, buys: 1, coins: 2 },
    text: "+1 Card, +1 Play, +1 Add, +2 Momentum"
  },
  vassal: {
    id: "vassal",
    name: "Dribble",
    type: "action",
    cost: 3,
    effect: { coins: 2, special: "vassal" },
    text: "+2 Momentum. Reveal the top card of your deck. If it is a Play, you may play it; otherwise discard it."
  },
  moneylender: {
    id: "moneylender",
    name: "Flagrant",
    type: "action",
    cost: 4,
    effect: { special: "moneylender" },
    text: "You may trash a Hustle from your hand for +3 Momentum."
  },
  mine: {
    id: "mine",
    name: "Fadeaway",
    type: "action",
    cost: 5,
    effect: { special: "mine" },
    text: "Trash a Resource card from your hand. Gain a Resource card costing up to 3 more to your hand."
  },
  library: {
    id: "library",
    name: "Heatcheck",
    type: "action",
    cost: 5,
    effect: { special: "library" },
    text: "Draw until you have 7 cards in hand, skipping Play cards you choose to set aside. Discard the set aside cards after."
  },
  steward: {
    id: "steward",
    name: "Floor General",
    type: "action",
    cost: 3,
    effect: { special: "steward" },
    text: "Choose one: +2 Cards; or +2 Momentum; or trash 2 cards from your hand."
  },
  pawn: {
    id: "pawn",
    name: "Splash",
    type: "action",
    cost: 2,
    effect: { special: "pawn" },
    text: "Choose 2 different: +1 Card; +1 Play; +1 Add; +1 Momentum."
  },
  courtyard: {
    id: "courtyard",
    name: "Half Court Set",
    type: "action",
    cost: 2,
    effect: { cards: 3, special: "courtyard" },
    text: "+3 Cards. Put a card from your hand onto your deck."
  },
  warehouse: {
    id: "warehouse",
    name: "Buckets",
    type: "action",
    cost: 3,
    effect: { cards: 3, actions: 1, special: "warehouse" },
    text: "+3 Cards, +1 Play. Discard 3 cards."
  },
  lookout: {
    id: "lookout",
    name: "Full Court Press",
    type: "action",
    cost: 3,
    effect: { actions: 1, special: "lookout" },
    text: "+1 Play. Look at the top 3 cards of your deck. Trash one, discard one, and put the rest back."
  },
  sentry: {
    id: "sentry",
    name: "Bang",
    type: "action",
    cost: 5,
    effect: { cards: 1, actions: 1, special: "sentry" },
    text: "+1 Card, +1 Play. Look at the top 2 cards of your deck. Choose for each: trash, discard, or keep."
  },
  nobles: {
    id: "nobles",
    name: "Onions",
    type: "action",
    cost: 6,
    effect: { special: "nobles" },
    text: "Choose one: +3 Cards; or +2 Plays."
  }
};

const kingdomPool = [
  "village",
  "smithy",
  "market",
  "festival",
  "laboratory",
  "chapel",
  "cellar",
  "harbinger",
  "workshop",
  "remodel",
  "conspirator",
  "gardens",
  "moneylender",
  "mine",
  "library",
  "steward",
  "pawn",
  "courtyard",
  "warehouse",
  "lookout",
  "vassal",
  "sentry",
  "nobles",
  "marketSquare",
  "councilRoom",
  "forge",
  "mint",
  "countingHouse",
  "planning",
  "expansion",
  "rebrand",
  "engineRoom",
  "grandMarket"
];

const kingdomBuckets = {
  economy: ["cellar", "harbinger", "moneylender", "mint", "marketSquare", "forge", "planning"],
  draw: ["village", "smithy", "laboratory", "councilRoom", "courtyard", "warehouse", "engineRoom", "market"],
  trash: ["chapel", "remodel", "rebrand", "steward", "lookout", "mine"],
  payload: ["festival", "grandMarket", "countingHouse", "conspirator", "nobles", "gardens"],
  gain: ["workshop", "expansion", "harbinger", "rebrand"],
  utility: ["library", "pawn", "vassal", "sentry", "market", "planning"],
  wildcard: [...kingdomPool]
};

const baseSupply = {
  copper: 60,
  silver: 40,
  gold: 30,
  estate: 12,
  duchy: 12,
  province: 12
};

const STARTING_DECK = [
  "copper",
  "copper",
  "copper",
  "copper",
  "copper",
  "copper",
  "copper",
  "estate",
  "estate",
  "estate"
];
return { KINGDOM_COUNT, cardDefs, kingdomPool, kingdomBuckets, baseSupply, STARTING_DECK };
})();

const __mod_basketball = (() => {
const DEFAULT_LINEUP = [];

const playerDefs = {};

const authoredRoundDefs = [
  {
    name: "Wallberry Warmups",
    text: "A precise opener that rewards early thinning and clean setup.",
    target: 25,
    maxTurns: 25,
    kingdom: ["chapel", "cellar", "harbinger", "village", "smithy", "workshop", "marketSquare", "steward", "festival", "gardens"]
  },
  {
    name: "Lakeview Press",
    text: "A tempo matchup built around topdeck control and sequencing.",
    target: 26,
    maxTurns: 25,
    kingdom: ["courtyard", "harbinger", "workshop", "expansion", "village", "laboratory", "lookout", "sentry", "market", "nobles"]
  },
  {
    name: "Stonebridge Gardeners",
    text: "Deck size matters here, and bulk scoring can beat elegance.",
    target: 27,
    maxTurns: 25,
    kingdom: ["gardens", "cellar", "warehouse", "councilRoom", "workshop", "expansion", "market", "festival", "pawn", "marketSquare"]
  },
  {
    name: "Redwood Moneyliners",
    text: "A fast economy round where spiking treasure can take over quickly.",
    target: 28,
    maxTurns: 25,
    kingdom: ["moneylender", "mint", "market", "smithy", "festival", "village", "remodel", "harbinger", "pawn", "grandMarket"]
  },
  {
    name: "Fairpoint Remodelers",
    text: "Every trash matters when your whole deck can transform.",
    target: 29,
    maxTurns: 24,
    kingdom: ["remodel", "rebrand", "workshop", "expansion", "village", "laboratory", "market", "steward", "courtyard", "nobles"]
  },
  {
    name: "Northgate Warehousemen",
    text: "A dense cycling round that rewards keeping the action chain alive.",
    target: 30,
    maxTurns: 24,
    kingdom: ["warehouse", "village", "marketSquare", "conspirator", "laboratory", "councilRoom", "festival", "pawn", "smithy", "grandMarket"]
  },
  {
    name: "Clearwater Librarians",
    text: "Card flow is smooth here, but only if you manage action density well.",
    target: 31,
    maxTurns: 24,
    kingdom: ["library", "village", "pawn", "market", "festival", "courtyard", "sentry", "steward", "nobles", "grandMarket"]
  },
  {
    name: "Westhaven Cutdowns",
    text: "A ruthless thinning test with very little room for dead draws.",
    target: 32,
    maxTurns: 24,
    kingdom: ["lookout", "chapel", "harbinger", "courtyard", "smithy", "market", "workshop", "festival", "pawn", "gardens"]
  },
  {
    name: "Brighton Heatchecks",
    text: "Swingy turns and reveal effects can explode if you sequence well.",
    target: 33,
    maxTurns: 24,
    kingdom: ["vassal", "village", "smithy", "laboratory", "festival", "conspirator", "market", "nobles", "sentry", "forge"]
  },
  {
    name: "Riverton Second Chances",
    text: "Discard control becomes a real engine if you keep pace.",
    target: 34,
    maxTurns: 23,
    kingdom: ["cellar", "warehouse", "harbinger", "countingHouse", "marketSquare", "festival", "grandMarket", "village", "library", "mint"]
  },
  {
    name: "Cedar Falls Two-Ways",
    text: "Flexible cards shine here, but small choices snowball.",
    target: 35,
    maxTurns: 23,
    kingdom: ["pawn", "steward", "courtyard", "village", "market", "festival", "laboratory", "rebrand", "workshop", "nobles"]
  },
  {
    name: "Kingsport Storm",
    text: "This matchup dares you to flood the deck and still score fast enough.",
    target: 36,
    maxTurns: 23,
    kingdom: ["workshop", "expansion", "remodel", "rebrand", "market", "festival", "village", "smithy", "gardens", "councilRoom"]
  },
  {
    name: "Grand Harbor Racers",
    text: "Premium payload wins here if you can build to it in time.",
    target: 37,
    maxTurns: 23,
    kingdom: ["moneylender", "mint", "market", "festival", "grandMarket", "laboratory", "village", "smithy", "pawn", "nobles"]
  },
  {
    name: "Ironvale Conspirators",
    text: "An action-heavy round where chain timing is everything.",
    target: 38,
    maxTurns: 22,
    kingdom: ["conspirator", "village", "market", "festival", "planning", "pawn", "laboratory", "warehouse", "courtyard", "nobles"]
  },
  {
    name: "Pinehurst Courtiers",
    text: "Topdeck discipline and hand sculpting decide this one.",
    target: 39,
    maxTurns: 22,
    kingdom: ["courtyard", "harbinger", "sentry", "lookout", "laboratory", "village", "market", "workshop", "steward", "grandMarket"]
  },
  {
    name: "Blackridge Buyers",
    text: "A power matchup where large coin turns matter more than finesse.",
    target: 40,
    maxTurns: 22,
    kingdom: ["forge", "mint", "countingHouse", "festival", "grandMarket", "market", "councilRoom", "laboratory", "moneylender", "nobles"]
  },
  {
    name: "Silver Creek Lockdowns",
    text: "Probably the cleanest engine round in the whole field.",
    target: 41,
    maxTurns: 22,
    kingdom: ["chapel", "steward", "lookout", "sentry", "village", "laboratory", "market", "festival", "nobles", "grandMarket"]
  },
  {
    name: "Duston Grinders",
    text: "Messy wealth and awkward hands still have to get across the line.",
    target: 42,
    maxTurns: 21,
    kingdom: ["countingHouse", "mint", "forge", "warehouse", "cellar", "harbinger", "marketSquare", "councilRoom", "gardens", "festival"]
  },
  {
    name: "Brookfield Tempo",
    text: "Topdeck gains keep pressure high if you convert them quickly.",
    target: 43,
    maxTurns: 21,
    kingdom: ["workshop", "expansion", "harbinger", "village", "market", "festival", "laboratory", "smithy", "pawn", "conspirator"]
  },
  {
    name: "Ashfield Nobles",
    text: "An efficiency round where flexibility is often better than raw rate.",
    target: 44,
    maxTurns: 21,
    kingdom: ["nobles", "courtyard", "steward", "pawn", "village", "market", "laboratory", "festival", "rebrand", "sentry"]
  },
  {
    name: "Millstone Breakers",
    text: "Once this engine turns the corner, it really turns the corner.",
    target: 46,
    maxTurns: 20,
    kingdom: ["engineRoom", "village", "laboratory", "market", "festival", "conspirator", "pawn", "grandMarket", "nobles", "warehouse"]
  },
  {
    name: "Easton Rebrands",
    text: "A transformation-heavy round that keeps every trash decision live.",
    target: 48,
    maxTurns: 20,
    kingdom: ["rebrand", "remodel", "workshop", "expansion", "steward", "village", "market", "laboratory", "councilRoom", "gardens"]
  },
  {
    name: "Goldmarsh Silverscreens",
    text: "Silver support and discard pressure make this one feel different fast.",
    target: 50,
    maxTurns: 20,
    kingdom: ["harbinger", "mine", "mint", "countingHouse", "marketSquare", "warehouse", "festival", "councilRoom", "gardens", "grandMarket"]
  },
  {
    name: "Southport Shooters",
    text: "A clean, sharp kingdom where early buys define the whole round.",
    target: 52,
    maxTurns: 19,
    kingdom: ["workshop", "expansion", "market", "festival", "grandMarket", "pawn", "village", "laboratory", "rebrand", "nobles"]
  },
  {
    name: "Highpoint Possession",
    text: "An early-game pressure test that still rewards long-term cleanup.",
    target: 54,
    maxTurns: 19,
    kingdom: ["chapel", "moneylender", "market", "laboratory", "village", "smithy", "workshop", "festival", "steward", "grandMarket"]
  },
  {
    name: "Maple Junction Rhythm",
    text: "Cadence matters here because clunky money can still be explosive.",
    target: 56,
    maxTurns: 19,
    kingdom: ["cellar", "warehouse", "countingHouse", "marketSquare", "festival", "councilRoom", "mint", "harbinger", "gardens", "forge"]
  },
  {
    name: "Port Vale Overtime",
    text: "A slower setup round that still asks for a crisp finish.",
    target: 58,
    maxTurns: 18,
    kingdom: ["library", "village", "laboratory", "market", "festival", "pawn", "nobles", "grandMarket", "sentry", "rebrand"]
  },
  {
    name: "Summerset Superteam",
    text: "A stacked kingdom with huge upside if you keep the engine tight.",
    target: 60,
    maxTurns: 18,
    kingdom: ["conspirator", "engineRoom", "nobles", "festival", "grandMarket", "pawn", "sentry", "courtyard", "rebrand", "workshop"]
  },
  {
    name: "Coldwater Possession",
    text: "Brutal pressure and almost no wasted motion allowed.",
    target: 64,
    maxTurns: 17,
    kingdom: ["lookout", "sentry", "chapel", "rebrand", "engineRoom", "grandMarket", "nobles", "laboratory", "festival", "market"]
  },
  {
    name: "Crown City Executives",
    text: "The sharpest late-run matchup: every buy, action, and miss matters.",
    target: 68,
    maxTurns: 17,
    kingdom: ["engineRoom", "grandMarket", "nobles", "sentry", "rebrand", "conspirator", "laboratory", "festival", "market", "pawn"]
  }
];

const helperDefs = {
  benchSpark: {
    id: "benchSpark",
    name: "Bench Spark",
    cost: 4,
    text: "Each round starts with +1 Coin."
  },
  tipoffScript: {
    id: "tipoffScript",
    name: "Tipoff Script",
    cost: 6,
    text: "Draw +1 card on possession 1 of every matchup."
  },
  practiceRhythm: {
    id: "practiceRhythm",
    name: "Practice Rhythm",
    cost: 5,
    text: "Every 5th possession starts with +1 Momentum."
  },
  overtimeClinic: {
    id: "overtimeClinic",
    name: "Overtime Clinic",
    cost: 9,
    text: "Each matchup gets +2 extra possessions."
  },
  scoutNotes: {
    id: "scoutNotes",
    name: "Scout Notes",
    cost: 7,
    text: "Your first add each matchup costs 1 less."
  },
  supplyRunner: {
    id: "supplyRunner",
    name: "Supply Runner",
    cost: 8,
    text: "Start each matchup with a Chemistry in your discard pile."
  },
  comebackTape: {
    id: "comebackTape",
    name: "Comeback Tape",
    cost: 14,
    text: "Prevent one season-ending loss and replay that matchup. Consumed on use.",
    oneShot: true
  },
  extraSession: {
    id: "extraSession",
    name: "Extra Session",
    cost: 11,
    text: "The first matchup after you buy this gets +5 possessions. Consumed on use.",
    oneShot: true
  }
};

const rescueHelperDefs = {
  restartRound: {
    id: "restartRound",
    name: "Replay This Matchup",
    cost: { vp: 6 },
    text: "Reset the current matchup to possession 1. Paid with banked points.",
    effect: "restartRound"
  },
  addTurn: {
    id: "addTurn",
    name: "Add 1 Possession",
    cost: { turns: 1 },
    text: "Gain 1 extra possession immediately. Repeatable.",
    effect: "addTurns",
    turnsAdded: 1,
    repeatable: true
  },
  addFiveTurns: {
    id: "addFiveTurns",
    name: "Add 5 Possessions",
    cost: { turns: 4 },
    text: "Gain 5 extra possessions immediately for 4 banked possessions.",
    effect: "addTurns",
    turnsAdded: 5
  }
};

const opponentDefs = {};

function helperIds() {
  return Object.keys(helperDefs);
}

function rescueHelperIds() {
  return Object.keys(rescueHelperDefs);
}

function opponentIds() {
  return [];
}
return { DEFAULT_LINEUP, playerDefs, authoredRoundDefs, helperDefs, rescueHelperDefs, opponentDefs, helperIds, rescueHelperIds, opponentIds };
})();

const __mod_effects = (() => {
const { cardDefs } = __mod_cards;

function addLog(state, message) {
  return {
    ...state,
    log: [`[T${state.turn}] ${message}`, ...state.log].slice(0, 14)
  };
}

function drawOne(state, helpers) {
  if (state.deck.length) {
    return {
      ...state,
      deck: state.deck.slice(0, -1),
      deckSources: (state.deckSources || []).slice(0, -1),
      hand: [...state.hand, state.deck[state.deck.length - 1]],
      handSources: [...(state.handSources || []), (state.deckSources || [])[state.deckSources.length - 1]]
    };
  }

  if (!state.discard.length) {
    return state;
  }

  const shuffled = helpers.shuffleDiscardIntoDeck(state);
  return drawOne(addLog(shuffled, "Shuffled discard into deck."), helpers);
}

function drawMany(state, count, helpers) {
  let nextState = state;
  for (let i = 0; i < count; i += 1) {
    nextState = drawOne(nextState, helpers);
  }
  return nextState;
}

function hasGainTarget(state, maxCost, gainRestriction, helpers) {
  return helpers.marketIds(state).some(
    (id) =>
      (state.supply[id] || 0) > 0 &&
      cardDefs[id].cost <= maxCost &&
      (!helpers.matchesGainRestriction || helpers.matchesGainRestriction(id, gainRestriction))
  );
}

function finishLibrary(state, aside) {
  if (!aside.length) {
    return {
      ...state,
      pending: null
    };
  }

  return addLog(
    {
      ...state,
      discard: [...state.discard, ...aside.map((entry) => entry.cardId)],
      discardSources: [...(state.discardSources || []), ...aside.map((entry) => entry.source)],
      pending: null
    },
    `Library set aside ${aside.length} Action card${aside.length === 1 ? "" : "s"}.`
  );
}

function continueLibrary(state, helpers, aside = []) {
  let nextState = state;
  let nextAside = [...aside];

  while (nextState.hand.length < 7) {
    const revealStep = helpers.revealTopCard(nextState);
    nextState = revealStep.state;

    if (!revealStep.cardId) {
      return finishLibrary(nextState, nextAside);
    }

    const revealedCard = cardDefs[revealStep.cardId];
    if (revealedCard.type === "action") {
      return addLog(
        {
          ...nextState,
          pending: {
            type: "libraryChoice",
            sourceCardId: "library",
            aside: nextAside,
            options: [
              { id: "keep", label: `Keep ${revealedCard.name}` },
              { id: "setAside", label: `Set Aside ${revealedCard.name}` }
            ]
          }
        },
        `Library revealed ${revealedCard.name}. Choose whether to keep it.`
      );
    }

    nextState = {
      ...nextState,
      revealed: nextState.revealed.slice(0, -1),
      revealedSources: (nextState.revealedSources || []).slice(0, -1),
      hand: [...nextState.hand, revealStep.cardId],
      handSources: [...(nextState.handSources || []), (nextState.revealedSources || [])[nextState.revealedSources.length - 1]]
    };
  }

  return finishLibrary(nextState, nextAside);
}

function applyCardEffect(state, card, helpers) {
  let nextState = state;
  const effect = card.effect || {};

  if (effect.cards) {
    nextState = drawMany(nextState, effect.cards, helpers);
  }
  if (effect.actions) {
    nextState = { ...nextState, actions: nextState.actions + effect.actions };
  }
  if (effect.buys) {
    nextState = { ...nextState, buys: nextState.buys + effect.buys };
  }
  if (effect.coins) {
    nextState = { ...nextState, coins: nextState.coins + effect.coins };
  }

  if (!effect.special) {
    return nextState;
  }

  if (effect.special === "gainToTopDeckMaxCost") {
    if (!hasGainTarget(nextState, effect.maxCost, effect.gainRestriction || null, helpers)) {
      return addLog(nextState, `No valid gain target for ${card.name}.`);
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "gainChoice",
          maxCost: effect.maxCost,
          sourceCardId: card.id,
          targetZone: "deck",
          gainRestriction: effect.gainRestriction || null
        }
      },
      `${card.name}: choose a supply card costing up to ${effect.maxCost} to gain to the top of your deck.`
    );
  }

  if (effect.special === "remodel" || effect.special === "remodelPlus") {
    if (!nextState.hand.length) {
      return addLog(nextState, `No card in hand to trash for ${card.name}.`);
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "trashForGain",
          gainBonus: effect.special === "remodelPlus" ? 3 : 2,
          sourceCardId: card.id,
          selectedIndices: []
        }
      },
      `${card.name}: choose a card in hand to trash, then gain one costing up to ${effect.special === "remodelPlus" ? 3 : 2} more to discard.`
    );
  }

  if (effect.special === "conspirator" && nextState.actionsPlayed >= 3) {
    return addLog(
      {
        ...drawMany(nextState, 1, helpers),
        actions: nextState.actions + 1
      },
      "Conspirator scaled: +1 Card, +1 Action."
    );
  }

  if (effect.special === "chapel") {
    if (!nextState.hand.length) {
      return addLog(nextState, "No cards in hand to trash for Chapel.");
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "trashAny",
          sourceCardId: card.id,
          remaining: Math.min(4, nextState.hand.length),
          selectedIndices: []
        }
      },
      "Chapel: trash up to 4 cards from your hand, then advance when done."
    );
  }

  if (effect.special === "cellar") {
    return addLog(
      {
        ...nextState,
        pending: {
          type: "discardForDraw",
          sourceCardId: card.id,
          selectedIndices: []
        }
      },
      "Cellar: discard any number of cards, then advance to draw that many."
    );
  }

  if (effect.special === "harbinger") {
    if (!nextState.discard.length) {
      return addLog(nextState, "Harbinger found no discard card to topdeck.");
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "topdeckFromDiscard",
          sourceCardId: card.id
        }
      },
      "Harbinger: choose a card from your discard pile to put on top of your deck."
    );
  }

  if (effect.special === "moneylender") {
    return addLog(
      {
        ...nextState,
        pending: {
          type: "moneylender",
          sourceCardId: card.id,
          noCopper: !nextState.hand.some((id) => id === "copper"),
          selectedIndices: []
        }
      },
      nextState.hand.some((id) => id === "copper")
        ? "Flagrant: trash a Hustle from your hand for +3 Momentum, or skip."
        : "Flagrant: no Hustle in hand to trash."
    );
  }

  if (effect.special === "mine") {
    const hasTreasure = nextState.hand.some((id) => cardDefs[id].type === "treasure");
    if (!hasTreasure) {
      return addLog(nextState, "Fadeaway found no resource to upgrade.");
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "mineTrash",
          sourceCardId: card.id,
          selectedIndices: []
        }
      },
      "Fadeaway: choose a Resource card from your hand to trash, then gain a Resource card costing up to 3 more to your hand."
    );
  }

  if (effect.special === "courtyard") {
    if (!nextState.hand.length) {
      return nextState;
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "topdeckFromHand",
          sourceCardId: card.id,
          selectedIndices: []
        }
      },
      "Courtyard: choose a card in your hand to put on top of your deck."
    );
  }

  if (effect.special === "warehouse") {
    if (!nextState.hand.length) {
      return nextState;
    }

    return addLog(
      {
        ...nextState,
        pending: {
          type: "discardExact",
          sourceCardId: card.id,
          remaining: Math.min(3, nextState.hand.length),
          selectedIndices: []
        }
      },
      "Warehouse: discard 3 cards from your hand."
    );
  }

  if (effect.special === "steward") {
    return {
      ...nextState,
      pending: {
        type: "stewardChoice",
        sourceCardId: card.id,
        options: [
          { id: "cards", label: "+2 Cards" },
          { id: "coins", label: "+2 Momentum" },
          { id: "trash", label: "Trash 2" }
        ]
      }
    };
  }

  if (effect.special === "pawn") {
    return {
      ...nextState,
      pending: {
        type: "pawnChoice",
        sourceCardId: card.id,
        chosen: [],
        options: [
          { id: "cards", label: "+1 Card" },
          { id: "actions", label: "+1 Play" },
          { id: "buys", label: "+1 Add" },
          { id: "coins", label: "+1 Momentum" }
        ]
      }
    };
  }

  if (effect.special === "nobles") {
    return {
      ...nextState,
      pending: {
        type: "noblesChoice",
        sourceCardId: card.id,
        options: [
          { id: "cards", label: "+3 Cards" },
          { id: "actions", label: "+2 Plays" }
        ]
      }
    };
  }

  if (effect.special === "vassal") {
    const revealStep = helpers.revealTopCard(nextState);
    if (!revealStep.cardId) {
      return addLog(revealStep.state, "Vassal found no card to reveal.");
    }

    const revealedCard = cardDefs[revealStep.cardId];
    if (revealedCard.type !== "action") {
      return addLog(
        {
          ...revealStep.state,
          revealed: [],
          discard: [...revealStep.state.discard, revealStep.cardId]
        },
        `Vassal revealed ${revealedCard.name}, which is not an Action, so it was discarded.`
      );
    }

    return addLog(
      {
        ...revealStep.state,
        pending: {
          type: "vassalChoice",
          sourceCardId: card.id,
          options: [
            { id: "play", label: `Play ${revealedCard.name}` },
            { id: "discard", label: `Discard ${revealedCard.name}` }
          ]
        }
      },
      `Vassal revealed ${revealedCard.name}. Choose whether to play it now or discard it.`
    );
  }

  if (effect.special === "lookout") {
    const revealStep = helpers.revealMany(nextState, 3);
    if (!revealStep.cards.length) {
      return addLog(revealStep.state, "Lookout found no cards to inspect.");
    }

    return addLog(
      {
        ...revealStep.state,
        pending: {
          type: "lookout",
          sourceCardId: card.id,
          step: "trash",
          selectedIndex: null
        }
      },
      "Lookout: select a revealed card to trash, then confirm."
    );
  }

  if (effect.special === "library") {
    return continueLibrary(nextState, helpers);
  }

  if (effect.special === "sentry") {
    const revealStep = helpers.revealMany(nextState, 2);
    if (!revealStep.cards.length) {
      return addLog(revealStep.state, "Sentry found no cards to inspect.");
    }

    return addLog(
      {
        ...revealStep.state,
        pending: {
          type: "sentrySelect",
          sourceCardId: card.id,
          kept: []
        }
      },
      "Sentry: click a revealed card, then choose whether to trash it, discard it, or return it to the top of your deck."
    );
  }

  return nextState;
}
return { applyCardEffect };
})();

const __mod_reducer = (() => {
const { KINGDOM_COUNT, STARTING_DECK, baseSupply, cardDefs, kingdomBuckets, kingdomPool } = __mod_cards;
const { authoredRoundDefs, helperDefs, helperIds, rescueHelperDefs, rescueHelperIds } = __mod_basketball;
const { applyCardEffect } = __mod_effects;
const { deriveWinConditions, normalizeSeed, seedToState, shuffleRandom, shuffleWithState } = __mod_random;

const TOURNAMENT_ROUNDS = Math.min(15, authoredRoundDefs.length);
const FIXED_WARMUP_NAME = "Wallberry Warmups";
const FINAL_BOSS_NAME = "Silver Creek Lockdowns";
const ROTATING_BOSS_NAMES = ["Goldmarsh Silverscreens", "Summerset Superteam", "Crown City Executives", "Easton Rebrands"];
const RANDOM_ROUND_SLOTS = new Set([3, 10, 14]);
const BOSS_ROUND_SLOTS = [6, 12];

function roundIndexByName(name) {
  return authoredRoundDefs.findIndex((round) => round.name === name);
}

function buildRandomKingdom(seed, round) {
  return shuffleWithState(kingdomPool, seedToState(`${seed}:round:${round}:random-kingdom`)).result.slice(0, KINGDOM_COUNT);
}

function buildRandomRoundConfig(seed, round) {
  const { maxTurns, target } = deriveWinConditions(round);
  return {
    name: `Wildcard Matchup ${round}`,
    text: "A fully random kingdom with no authored matchup script.",
    target,
    maxTurns,
    kingdom: buildRandomKingdom(seed, round)
  };
}

function addLog(state, message) {
  return {
    ...state,
    log: [`[R${state.round} T${state.turn}] ${message}`, ...state.log].slice(0, 16)
  };
}

function allCards(state) {
  return [...state.deck, ...state.discard, ...state.hand, ...state.inPlay];
}

function allCardSources(state) {
  return [...state.deckSources, ...state.discardSources, ...state.handSources, ...state.inPlaySources];
}

function dynamicVp(cardId, totalCardsCount) {
  const card = cardDefs[cardId];
  if (card.vpDynamic === "gardens") {
    return Math.floor(totalCardsCount / 10);
  }
  return 0;
}

function scoreGame(state) {
  const cards = allCards(state);
  const totalCardsCount = cards.length;
  return cards.reduce((sum, id) => sum + (cardDefs[id].vp || 0) + dynamicVp(id, totalCardsCount), 0);
}

function marketIds(state) {
  const sortedKingdom = [...state.kingdom].sort(
    (a, b) => cardDefs[a].cost - cardDefs[b].cost || cardDefs[a].name.localeCompare(cardDefs[b].name)
  );
  return ["copper", "silver", "gold", "estate", "duchy", "province", ...sortedKingdom];
}

function matchesGainRestriction(cardId, restriction) {
  if (!restriction) {
    return true;
  }
  if (restriction.type === "type") {
    return cardDefs[cardId].type === restriction.value;
  }
  return true;
}

function hasActiveHelper(state, helperId) {
  return state.ownedHelpers.some((entry) => entry.id === helperId && !entry.consumed);
}

function consumeHelper(state, helperId) {
  let used = false;
  return {
    ...state,
    ownedHelpers: state.ownedHelpers.map((entry) => {
      if (!used && entry.id === helperId && !entry.consumed) {
        used = true;
        return { ...entry, consumed: true, pendingActivation: false };
      }
      return entry;
    })
  };
}

function helperEntryCount(state, helperId) {
  return state.ownedHelpers.filter((entry) => entry.id === helperId && !entry.consumed).length;
}

function helperInventoryLabel(state) {
  const names = state.ownedHelpers
    .filter((entry) => !entry.consumed)
    .map((entry) => helperDefs[entry.id]?.name)
    .filter(Boolean);
  return names.length ? names.join(", ") : "No helpers yet";
}

function helperRoundState(state) {
  return {
    firstBuyDiscountAvailable: hasActiveHelper(state, "scoutNotes")
  };
}

function buildRoundOrder(seed) {
  if (!authoredRoundDefs.length) {
    return [];
  }

  const warmupIndex = roundIndexByName(FIXED_WARMUP_NAME);
  const finalBossIndex = roundIndexByName(FINAL_BOSS_NAME);
  const rotatingBossIndices = ROTATING_BOSS_NAMES.map(roundIndexByName).filter((index) => index >= 0);
  const reservedIndices = new Set([warmupIndex, finalBossIndex, ...rotatingBossIndices].filter((index) => index >= 0));
  const authoredPool = authoredRoundDefs
    .map((_, index) => index)
    .filter((index) => !reservedIndices.has(index));
  const shuffledAuthoredPool = shuffleWithState(authoredPool, seedToState(`${seed}:round-order:authored`)).result;
  const shuffledBossPool = shuffleWithState(rotatingBossIndices, seedToState(`${seed}:round-order:bosses`)).result;

  let authoredCursor = 0;
  let bossCursor = 0;

  return Array.from({ length: TOURNAMENT_ROUNDS }, (_, index) => {
    const roundNumber = index + 1;
    if (roundNumber === 1 && warmupIndex >= 0) {
      return { type: "authored", index: warmupIndex };
    }
    if (roundNumber === TOURNAMENT_ROUNDS && finalBossIndex >= 0) {
      return { type: "authored", index: finalBossIndex };
    }
    if (RANDOM_ROUND_SLOTS.has(roundNumber)) {
      return { type: "random" };
    }
    if (BOSS_ROUND_SLOTS.includes(roundNumber) && bossCursor < shuffledBossPool.length) {
      return { type: "authored", index: shuffledBossPool[bossCursor++] };
    }

    const fallbackIndex = shuffledAuthoredPool[authoredCursor++] ?? authoredPool[0] ?? warmupIndex;
    return { type: "authored", index: fallbackIndex };
  });
}

function roundConfigForState(state, round) {
  const order = state.roundOrder?.length ? state.roundOrder : buildRoundOrder(state.seed);
  const roundIndex = Math.max(0, Math.min(order.length - 1, round - 1));
  const entry = order[roundIndex];
  if (typeof entry === "number") {
    return authoredRoundDefs[entry];
  }
  if (entry?.type === "random") {
    return buildRandomRoundConfig(state.seed, round);
  }
  return authoredRoundDefs[entry?.index ?? 0];
}

function currentCardCost(state, cardId) {
  const baseCost = cardDefs[cardId].cost;
  if (state.helperState?.firstBuyDiscountAvailable && state.buysSpentThisTurn === 0) {
    return Math.max(0, baseCost - 1);
  }
  return baseCost;
}

function shuffleDiscardIntoDeck(state) {
  const discardPairs = state.discard.map((cardId, index) => ({
    cardId,
    source: state.discardSources[index]
  }));
  const shuffledPairs = shuffleRandom(discardPairs);
  return {
    ...state,
    deck: shuffledPairs.map((entry) => entry.cardId),
    deckSources: shuffledPairs.map((entry) => entry.source),
    discard: [],
    discardSources: []
  };
}

function revealTopCard(state) {
  if (state.deck.length) {
    const cardId = state.deck[state.deck.length - 1];
    const source = state.deckSources[state.deckSources.length - 1];
    return {
      state: {
        ...state,
        deck: state.deck.slice(0, -1),
        deckSources: state.deckSources.slice(0, -1),
        revealed: [...state.revealed, cardId],
        revealedSources: [...state.revealedSources, source]
      },
      cardId
    };
  }

  if (!state.discard.length) {
    return { state, cardId: null };
  }

  return revealTopCard(addLog(shuffleDiscardIntoDeck(state), "Shuffled discard into deck."));
}

function revealMany(state, count) {
  let nextState = state;
  const cards = [];
  for (let i = 0; i < count; i += 1) {
    const result = revealTopCard(nextState);
    nextState = result.state;
    if (!result.cardId) {
      break;
    }
    cards.push(result.cardId);
  }
  return { state: nextState, cards };
}

function drawOne(state) {
  if (state.deck.length) {
    return {
      ...state,
      deck: state.deck.slice(0, -1),
      deckSources: state.deckSources.slice(0, -1),
      hand: [...state.hand, state.deck[state.deck.length - 1]],
      handSources: [...state.handSources, state.deckSources[state.deckSources.length - 1]]
    };
  }

  if (!state.discard.length) {
    return state;
  }

  return drawOne(addLog(shuffleDiscardIntoDeck(state), "Shuffled discard into deck."));
}

function drawMany(state, count) {
  let nextState = state;
  for (let i = 0; i < count; i += 1) {
    nextState = drawOne(nextState);
  }
  return nextState;
}

function moveHandCard(state, index, destination) {
  const cardId = state.hand[index];
  const source = state.handSources[index];
  if (!cardId) {
    return state;
  }
  const nextHand = state.hand.filter((_, handIndex) => handIndex !== index);
  const nextHandSources = state.handSources.filter((_, handIndex) => handIndex !== index);

  if (destination === "trash") {
    return {
      ...state,
      hand: nextHand,
      handSources: nextHandSources,
      trash: [...state.trash, cardId],
      trashSources: [...state.trashSources, source]
    };
  }

  if (destination === "discard") {
    return {
      ...state,
      hand: nextHand,
      handSources: nextHandSources,
      discard: [...state.discard, cardId],
      discardSources: [...state.discardSources, source]
    };
  }

  if (destination === "deck") {
    return {
      ...state,
      hand: nextHand,
      handSources: nextHandSources,
      deck: [...state.deck, cardId],
      deckSources: [...state.deckSources, source]
    };
  }

  return state;
}

function gainCard(state, cardId, targetZone) {
  if ((state.supply[cardId] || 0) <= 0) {
    return state;
  }

  return addLog(
    {
      ...state,
      supply: {
        ...state.supply,
        [cardId]: state.supply[cardId] - 1
      },
      hand: targetZone === "hand" ? [...state.hand, cardId] : state.hand,
      handSources: targetZone === "hand" ? [...state.handSources, "gained"] : state.handSources,
      deck: targetZone === "deck" ? [...state.deck, cardId] : state.deck,
      deckSources: targetZone === "deck" ? [...state.deckSources, "gained"] : state.deckSources,
      discard: targetZone === "discard" ? [...state.discard, cardId] : state.discard,
      discardSources: targetZone === "discard" ? [...state.discardSources, "gained"] : state.discardSources
    },
    `Gained ${cardDefs[cardId].name} to ${
      targetZone === "deck" ? "top of deck" : targetZone === "hand" ? "hand" : "discard"
    }.`
  );
}

function canGain(state, cardId, maxCost) {
  return (state.supply[cardId] || 0) > 0 && cardDefs[cardId].cost <= maxCost;
}

function autoPlayTreasures(state) {
  let coins = state.coins;
  const hand = [];
  const handSources = [];
  const treasures = [];
  const treasureSources = [];

  state.hand.forEach((cardId, index) => {
    const card = cardDefs[cardId];
    if (card.type === "treasure") {
      coins += card.treasure;
      treasures.push(cardId);
      treasureSources.push(state.handSources[index]);
    } else {
      hand.push(cardId);
      handSources.push(state.handSources[index]);
    }
  });

  return {
    ...state,
    coins,
    hand,
    handSources,
    inPlay: [...state.inPlay, ...treasures],
    inPlaySources: [...state.inPlaySources, ...treasureSources]
  };
}

function chooseUniqueFromBucket(bucket, used, rngState) {
  const available = bucket.filter((id) => !used.has(id));
  if (!available.length) {
    return { id: null, rngState };
  }
  const shuffled = shuffleWithState(available, rngState);
  return { id: shuffled.result[0], rngState: shuffled.rngState };
}

function buildCuratedKingdom(seed, round) {
  const used = new Set();
  let rngState = seedToState(`${seed}:round:${round}:kingdom`);
  const picks = [];
  const bucketOrder = [
    kingdomBuckets.economy,
    kingdomBuckets.draw,
    kingdomBuckets.trash,
    kingdomBuckets.payload,
    kingdomBuckets.gain,
    kingdomBuckets.utility
  ];

  bucketOrder.forEach((bucket) => {
    const pick = chooseUniqueFromBucket(bucket, used, rngState);
    rngState = pick.rngState;
    if (pick.id) {
      used.add(pick.id);
      picks.push(pick.id);
    }
  });

  while (picks.length < KINGDOM_COUNT) {
    const available = kingdomPool.filter((id) => !used.has(id));
    const shuffled = shuffleWithState(available, rngState);
    rngState = shuffled.rngState;
    const pick = shuffled.result[0];
    used.add(pick);
    picks.push(pick);
  }

  return picks;
}

function generateHelperShop(state) {
  const owned = new Set(state.ownedHelpers.map((entry) => entry.id));
  const available = helperIds().filter((id) => !owned.has(id));
  const shuffled = shuffleWithState(available, seedToState(`${state.seed}:round:${state.round}:shop:${state.bankedTurns}`));
  return shuffled.result.slice(0, 3);
}

function eligibleStashIndices(state) {
  return eligibleStashCards(state).filter((entry) => entry.stashable);
}

function eligibleStashCards(state) {
  const handCards = state.hand.map((cardId, index) => ({
    zone: "hand",
    index,
    cardId,
    source: state.handSources[index]
  }));
  const inPlayCards = state.inPlay.map((cardId, index) => ({
    zone: "inPlay",
    index,
    cardId,
    source: state.inPlaySources[index]
  }));

  return [...handCards, ...inPlayCards].map((entry) => ({
    ...entry,
    stashable: entry.source !== "gained" && cardDefs[entry.cardId].type !== "victory"
  }));
}

function bankedVp(state) {
  return state.bankedVp || 0;
}

function canAffordRescue(state, helperId) {
  const helper = rescueHelperDefs[helperId];
  if (!helper) {
    return false;
  }
  const cost = helper.cost || {};
  return state.bankedTurns >= (cost.turns || 0) && bankedVp(state) >= (cost.vp || 0);
}

function availableRescueHelpers(state) {
  return rescueHelperIds().filter((helperId) => canAffordRescue(state, helperId));
}

function spendRescueCost(state, helperId) {
  const helper = rescueHelperDefs[helperId];
  const cost = helper?.cost || {};
  return {
    ...state,
    bankedTurns: state.bankedTurns - (cost.turns || 0),
    bankedVp: bankedVp(state) - (cost.vp || 0)
  };
}

function createRoundState(baseState, round, logMessage) {
  const roundConfig = roundConfigForState(baseState, round);
  const { maxTurns: baseTurns, target } = roundConfig;
  const kingdom = [...roundConfig.kingdom];
  const opponent = {
    name: roundConfig.name,
    text: roundConfig.text
  };
  const supply = { ...baseSupply };

  kingdom.forEach((id) => {
    supply[id] = 10;
  });

  const extraTurnsFromHelpers = helperEntryCount(baseState, "overtimeClinic") * 2;
  const openingCoins = helperEntryCount(baseState, "benchSpark");
  const openingDraw = helperEntryCount(baseState, "tipoffScript");
  const startingDiscard = helperEntryCount(baseState, "supplyRunner")
    ? Array(helperEntryCount(baseState, "supplyRunner")).fill("silver")
    : [];

  let ownedHelpers = baseState.ownedHelpers;
  let maxTurns = baseTurns + extraTurnsFromHelpers;
  const extraSessionIndex = ownedHelpers.findIndex((entry) => entry.id === "extraSession" && !entry.consumed && entry.pendingActivation);
  if (extraSessionIndex >= 0) {
    maxTurns += 5;
    ownedHelpers = ownedHelpers.map((entry, index) =>
      index === extraSessionIndex ? { ...entry, consumed: true, pendingActivation: false } : entry
    );
  }

  let state = {
    ...baseState,
    round,
    maxTurns,
    target,
    phase: "action",
    actions: 1,
    buys: 1,
    coins: openingCoins,
    deck: [],
    deckSources: [],
    discard: [...startingDiscard],
    discardSources: startingDiscard.map(() => "helper"),
    hand: [],
    handSources: [],
    inPlay: [],
    inPlaySources: [],
    revealed: [],
    revealedSources: [],
    trash: [],
    trashSources: [],
    supply,
    kingdom,
    gameOver: false,
    runResult: null,
    reward: null,
    lossShop: null,
    roundPreview: {
      opponent,
      stash: [...baseState.stash],
      helpers: baseState.ownedHelpers.filter((entry) => !entry.consumed).map((entry) => entry.id)
    },
    opponent,
    pending: null,
    turn: 1,
    actionsPlayed: 0,
    buysSpentThisTurn: 0,
    helperState: helperRoundState(baseState),
    ownedHelpers
  };

  const startingDeckPairs = shuffleRandom([
    ...STARTING_DECK.map((cardId) => ({ cardId, source: "starter" })),
    ...baseState.stash.map((cardId) => ({ cardId, source: "stash" }))
  ]);
  state.deck = startingDeckPairs.map((entry) => entry.cardId);
  state.deckSources = startingDeckPairs.map((entry) => entry.source);

  state = drawMany(state, 5 + openingDraw);
  return addLog(state, logMessage || `Game ${round} tipped off. Reach ${target} PTS within ${maxTurns} possessions.`);
}

function createBaseState(seedInput = "") {
  const seed = normalizeSeed(seedInput);
  return {
    seed,
    round: 1,
    totalRounds: TOURNAMENT_ROUNDS,
    maxTurns: 25,
    target: 25,
    phase: "action",
    actions: 1,
    buys: 1,
    coins: 0,
    deck: [],
    deckSources: [],
    discard: [],
    discardSources: [],
    hand: [],
    handSources: [],
    inPlay: [],
    inPlaySources: [],
    revealed: [],
    revealedSources: [],
    trash: [],
    trashSources: [],
    supply: {},
    kingdom: [],
    log: [],
    gameOver: false,
    runResult: null,
    opponent: null,
    actionsPlayed: 0,
    pending: null,
    buysSpentThisTurn: 0,
    bankedTurns: 0,
    bankedVp: 0,
    stash: [],
    ownedHelpers: [],
    roundOrder: buildRoundOrder(seed),
    reward: null,
    lossShop: null,
    roundPreview: null,
    helperState: helperRoundState({ ownedHelpers: [] })
  };
}

function createInitialState(seedInput = "") {
  const baseState = createBaseState(seedInput);
  return createRoundState(baseState, 1, "Season tipped off.");
}

function applyTurnStartEffects(state) {
  let nextState = state;
  if (hasActiveHelper(nextState, "practiceRhythm") && nextState.turn % 5 === 0) {
    nextState = addLog(
      {
        ...nextState,
        coins: nextState.coins + 1
      },
      "Practice Rhythm added +1 Momentum on the 5th-possession cadence."
    );
  }
  return nextState;
}

function startNextTurn(state) {
  const cleaned = {
    ...state,
    discard: [...state.discard, ...state.hand, ...state.inPlay],
    discardSources: [...state.discardSources, ...state.handSources, ...state.inPlaySources],
    hand: [],
    handSources: [],
    inPlay: [],
    inPlaySources: [],
    revealed: [],
    revealedSources: []
  };

  const nextTurn = cleaned.turn + 1;
  if (nextTurn > cleaned.maxTurns) {
    return handleRoundLoss(cleaned);
  }

  const reset = {
    ...cleaned,
    turn: nextTurn,
    phase: "action",
    actions: 1,
    buys: 1,
    coins: 0,
    actionsPlayed: 0,
    pending: null,
    buysSpentThisTurn: 0,
    helperState: helperRoundState(cleaned)
  };

  return applyTurnStartEffects(drawMany(addLog(reset, "New turn started."), 5));
}

function endRunLoss(state) {
  return addLog(
    {
      ...state,
      gameOver: true,
      runResult: "loss",
      lossShop: null
    },
    `Season ended in game ${state.round}.`
  );
}

function handleRoundLoss(state) {
  if (hasActiveHelper(state, "comebackTape")) {
    const restarted = consumeHelper(state, "comebackTape");
    return createRoundState(
      addLog(restarted, "Comeback Tape prevented elimination. Replay the matchup."),
      restarted.round,
      `Game ${restarted.round} replayed after a saved loss.`
    );
  }

  const rescueOptions = availableRescueHelpers(state);
  if (rescueOptions.length) {
    return addLog(
      {
        ...state,
        lossShop: {
          helperShop: rescueOptions,
          canContinue: false
        }
      },
      "Out of possessions before reaching the point target. Spend banked assets to stay alive, or end the season."
    );
  }

  return endRunLoss(state);
}

function applyRoundWinState(nextState, previousState = null) {
  if (nextState.gameOver || nextState.reward || nextState.lossShop) {
    return nextState;
  }

  if (scoreGame(nextState) < nextState.target) {
    return nextState;
  }

  const bankGainTurns = Math.max(0, nextState.maxTurns - nextState.turn);
  const bankGainVp = Math.max(0, scoreGame(nextState) - nextState.target);
  const wonFinalRound = nextState.round >= nextState.totalRounds;
  const updatedState = {
    ...nextState,
    bankedTurns: nextState.bankedTurns + bankGainTurns,
    bankedVp: bankedVp(nextState) + bankGainVp
  };

  if (wonFinalRound) {
    return addLog(
      {
        ...updatedState,
        gameOver: true,
        runResult: "champion"
      },
      `Championship secured with ${scoreGame(updatedState)} points.`
    );
  }

  const rewardState = {
    ...updatedState,
    reward: {
      helperShop: generateHelperShop(updatedState),
      bankGain: {
        turns: bankGainTurns,
        vp: bankGainVp
      }
    }
  };

  return previousState?.reward
    ? rewardState
    : addLog(
        rewardState,
        `Game ${updatedState.round} won with ${scoreGame(updatedState)} points. Banked ${bankGainTurns} possession${bankGainTurns === 1 ? "" : "s"} and ${bankGainVp} points.`
      );
}

function playAction(state, index) {
  if (state.gameOver || state.reward || state.lossShop || state.phase !== "action" || state.actions <= 0 || state.pending) {
    return state;
  }

  if (state.roundPreview) {
    return state;
  }

  const cardId = state.hand[index];
  const card = cardDefs[cardId];
  if (!card || card.type !== "action") {
    return state;
  }

  const nextHand = state.hand.filter((_, handIndex) => handIndex !== index);
  const nextHandSources = state.handSources.filter((_, handIndex) => handIndex !== index);
  const played = {
    ...state,
    actions: state.actions - 1,
    hand: nextHand,
    handSources: nextHandSources,
    inPlay: [...state.inPlay, cardId],
    actionsPlayed: state.actionsPlayed + 1
  };

  return addLog(applyCardEffect(played, card, helpersForEffects()), `Played ${card.name}.`);
}

function isHandSelectionPending(pending) {
  return [
    "trashForGain",
    "trashAny",
    "discardForDraw",
    "moneylender",
    "mineTrash",
    "topdeckFromHand",
    "discardExact",
    "stewardTrash"
  ].includes(pending?.type);
}

function selectedIndicesForPending(pending) {
  return pending?.selectedIndices || [];
}

function pendingChoiceLabel(optionId) {
  return {
    cards: "+1 Card",
    actions: "+1 Play",
    buys: "+1 Add",
    coins: "+1 Momentum"
  }[optionId] || optionId;
}

function handSelectionLimit(state) {
  if (!state.pending) {
    return 0;
  }

  if (state.pending.type === "trashAny" || state.pending.type === "discardExact" || state.pending.type === "stewardTrash") {
    return state.pending.remaining;
  }
  if (state.pending.type === "discardForDraw") {
    return state.hand.length;
  }
  if (state.pending.type === "trashForGain" || state.pending.type === "moneylender" || state.pending.type === "mineTrash" || state.pending.type === "topdeckFromHand") {
    return 1;
  }
  return 0;
}

function handSelectionMinimum(state) {
  if (!state.pending) {
    return 0;
  }

  if (state.pending.type === "discardExact" || state.pending.type === "stewardTrash") {
    return state.pending.remaining;
  }
  if (state.pending.type === "trashForGain" || state.pending.type === "mineTrash" || state.pending.type === "topdeckFromHand") {
    return 1;
  }
  return 0;
}

function canSelectPendingHandIndex(state, index) {
  if (!isHandSelectionPending(state.pending)) {
    return false;
  }
  const cardId = state.hand[index];
  if (!cardId) {
    return false;
  }
  if (state.pending.type === "moneylender") {
    return cardId === "copper";
  }
  if (state.pending.type === "mineTrash") {
    return cardDefs[cardId].type === "treasure";
  }
  return true;
}

function togglePendingSelection(state, index) {
  if (!isHandSelectionPending(state.pending)) {
    return state;
  }
  const selectedIndices = selectedIndicesForPending(state.pending);
  if (selectedIndices.includes(index)) {
    return {
      ...state,
      pending: {
        ...state.pending,
        selectedIndices: selectedIndices.filter((selectedIndex) => selectedIndex !== index)
      }
    };
  }
  if (!canSelectPendingHandIndex(state, index) || selectedIndices.length >= handSelectionLimit(state)) {
    return state;
  }
  return {
    ...state,
    pending: {
      ...state.pending,
      selectedIndices: [...selectedIndices, index]
    }
  };
}

function clearPendingSelection(state) {
  if (!state.pending) {
    return state;
  }
  if (state.pending.type === "pawnChoice") {
    return {
      ...state,
      pending: {
        ...state.pending,
        chosen: []
      }
    };
  }
  if (state.pending.type === "lookout") {
    return {
      ...state,
      pending: {
        ...state.pending,
        selectedIndex: null
      }
    };
  }
  if (!isHandSelectionPending(state.pending)) {
    return state;
  }
  return {
    ...state,
    pending: {
      ...state.pending,
      selectedIndices: []
    }
  };
}

function removeSelectedHandCards(state, selectedIndices) {
  const selectedSet = new Set(selectedIndices);
  const selectedCardIds = state.hand.filter((_, index) => selectedSet.has(index));
  const selectedSources = state.handSources.filter((_, index) => selectedSet.has(index));
  const nextHand = state.hand.filter((_, index) => !selectedSet.has(index));
  const nextHandSources = state.handSources.filter((_, index) => !selectedSet.has(index));
  return { nextHand, nextHandSources, selectedCardIds, selectedSources };
}

function removeCardsFromStash(stash, cardIds, cardSources) {
  const removals = new Map();
  cardIds.forEach((cardId, index) => {
    if (cardSources[index] === "stash") {
      removals.set(cardId, (removals.get(cardId) || 0) + 1);
    }
  });

  return stash.filter((cardId) => {
    const remaining = removals.get(cardId) || 0;
    if (remaining > 0) {
      removals.set(cardId, remaining - 1);
      return false;
    }
    return true;
  });
}

function finishPendingSelection(state) {
  if (!state.pending) {
    return state;
  }

  if (state.pending.type === "pawnChoice") {
    if (state.pending.chosen.length !== 2) {
      return state;
    }
    let nextState = { ...state, pending: null };
    if (state.pending.chosen.includes("cards")) {
      nextState = drawMany(nextState, 1);
    }
    if (state.pending.chosen.includes("actions")) {
      nextState = { ...nextState, actions: nextState.actions + 1 };
    }
    if (state.pending.chosen.includes("buys")) {
      nextState = { ...nextState, buys: nextState.buys + 1 };
    }
    if (state.pending.chosen.includes("coins")) {
      nextState = { ...nextState, coins: nextState.coins + 1 };
    }
    return addLog(nextState, `Pawn confirmed ${state.pending.chosen.map(pendingChoiceLabel).join(" and ")}.`);
  }

  if (state.pending.type === "lookout") {
    const chosenId = state.revealed[state.pending.selectedIndex];
    const chosenSource = state.revealedSources[state.pending.selectedIndex];
    if (!chosenId) {
      return state;
    }
    const remaining = state.revealed.filter((_, revealedIndex) => revealedIndex !== state.pending.selectedIndex);
    const remainingSources = state.revealedSources.filter((_, revealedIndex) => revealedIndex !== state.pending.selectedIndex);
    if (state.pending.step === "trash") {
      const nextState = {
        ...state,
        revealed: remaining,
        revealedSources: remainingSources,
        trash: [...state.trash, chosenId],
        trashSources: [...state.trashSources, chosenSource],
        stash: removeCardsFromStash(state.stash, [chosenId], [chosenSource])
      };
      if (!remaining.length) {
        return addLog({ ...nextState, pending: null }, `Lookout trashed ${cardDefs[chosenId].name}.`);
      }
      if (remaining.length === 1) {
        return addLog(
          {
            ...nextState,
            deck: [...nextState.deck, remaining[0]],
            deckSources: [...nextState.deckSources, remainingSources[0]],
            revealed: [],
            revealedSources: [],
            pending: null
          },
          `Lookout trashed ${cardDefs[chosenId].name}. ${cardDefs[remaining[0]].name} returned to the top of your deck.`
        );
      }
      return addLog(
        { ...nextState, pending: { ...state.pending, step: "discard", selectedIndex: null } },
        `Lookout trashed ${cardDefs[chosenId].name}. Select a revealed card to discard next, then confirm.`
      );
    }

    const nextState = {
      ...state,
      revealed: remaining,
      revealedSources: remainingSources,
      discard: [...state.discard, chosenId],
      discardSources: [...state.discardSources, chosenSource]
    };
    if (!remaining.length) {
      return addLog({ ...nextState, pending: null }, `Lookout discarded ${cardDefs[chosenId].name}.`);
    }
    return addLog(
      {
        ...nextState,
        deck: [...nextState.deck, remaining[0]],
        deckSources: [...nextState.deckSources, remainingSources[0]],
        revealed: [],
        revealedSources: [],
        pending: null
      },
      `Lookout discarded ${cardDefs[chosenId].name}. ${cardDefs[remaining[0]].name} returned to the top of your deck.`
    );
  }

  if (!isHandSelectionPending(state.pending)) {
    return state;
  }

  const selectedIndices = [...selectedIndicesForPending(state.pending)].sort((a, b) => a - b);
  const selectedCount = selectedIndices.length;
  const requiredCount = handSelectionMinimum(state);
  if (selectedCount < requiredCount) {
    return state;
  }

  if (state.pending.type === "trashAny") {
    if (!selectedCount) {
      return addLog({ ...state, pending: null }, "Chapel finished without trashing any cards.");
    }
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    return addLog(
      {
        ...state,
        hand: nextHand,
        handSources: nextHandSources,
        trash: [...state.trash, ...selectedCardIds],
        trashSources: [...state.trashSources, ...selectedSources],
        stash: removeCardsFromStash(state.stash, selectedCardIds, selectedSources),
        pending: null
      },
      `Chapel trashed ${selectedCardIds.map((cardId) => cardDefs[cardId].name).join(", ")}.`
    );
  }

  if (state.pending.type === "discardForDraw") {
    if (!selectedCount) {
      return addLog({ ...state, pending: null }, "Cellar finished without discarding any cards.");
    }
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    return drawMany(
      addLog(
        {
          ...state,
          hand: nextHand,
          handSources: nextHandSources,
          discard: [...state.discard, ...selectedCardIds],
          discardSources: [...state.discardSources, ...selectedSources],
          pending: null
        },
        `Cellar discarded ${selectedCardIds.length} card${selectedCardIds.length === 1 ? "" : "s"} and redraws ${selectedCardIds.length}.`
      ),
      selectedCardIds.length
    );
  }

  if (state.pending.type === "moneylender") {
    if (!selectedCount) {
      return addLog(
        { ...state, pending: null },
        state.pending.noCopper ? "Flagrant had no Hustle to trash." : "Flagrant skipped."
      );
    }
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    return addLog(
      {
        ...state,
        hand: nextHand,
        handSources: nextHandSources,
        trash: [...state.trash, ...selectedCardIds],
        trashSources: [...state.trashSources, ...selectedSources],
        stash: removeCardsFromStash(state.stash, selectedCardIds, selectedSources),
        coins: state.coins + 3,
        pending: null
      },
      "Flagrant trashed Hustle for +3 Momentum."
    );
  }

  if (state.pending.type === "mineTrash") {
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    const trashedId = selectedCardIds[0];
    const nextState = {
      ...state,
      hand: nextHand,
      handSources: nextHandSources,
      trash: [...state.trash, trashedId],
      trashSources: [...state.trashSources, selectedSources[0]],
      stash: removeCardsFromStash(state.stash, selectedCardIds, selectedSources)
    };
    const maxCost = cardDefs[trashedId].cost + 3;
    const hasTarget = marketIds(nextState).some(
      (cardId) => canGain(nextState, cardId, maxCost) && matchesGainRestriction(cardId, { type: "type", value: "treasure" })
    );
    if (!hasTarget) {
      return addLog({ ...nextState, pending: null }, "Fadeaway found no resource gain target.");
    }
    return addLog(
      {
        ...nextState,
        pending: {
          type: "gainChoice",
          maxCost,
          sourceCardId: state.pending.sourceCardId,
          targetZone: "hand",
          gainRestriction: { type: "type", value: "treasure" }
        }
      },
      `Trashed ${cardDefs[trashedId].name}. Gain a Resource card costing up to ${maxCost} to your hand for Fadeaway.`
    );
  }

  if (state.pending.type === "trashForGain") {
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    const trashedId = selectedCardIds[0];
    const maxCost = cardDefs[trashedId].cost + state.pending.gainBonus;
    const sourceCard = cardDefs[state.pending.sourceCardId];
    const nextState = addLog(
      {
        ...state,
        hand: nextHand,
        handSources: nextHandSources,
        trash: [...state.trash, trashedId],
        trashSources: [...state.trashSources, selectedSources[0]],
        stash: removeCardsFromStash(state.stash, selectedCardIds, selectedSources)
      },
      `Trashed ${cardDefs[trashedId].name}. Gain a card costing up to ${maxCost} to discard for ${sourceCard.name}.`
    );
    const hasTarget = marketIds(nextState).some((cardId) => canGain(nextState, cardId, maxCost));
    if (!hasTarget) {
      return addLog({ ...nextState, pending: null }, `No valid gain target for ${sourceCard.name}.`);
    }
    return {
      ...nextState,
      pending: {
        type: "gainChoice",
        maxCost,
        sourceCardId: state.pending.sourceCardId,
        targetZone: "discard"
      }
    };
  }

  if (state.pending.type === "topdeckFromHand") {
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    return addLog(
      {
        ...state,
        hand: nextHand,
        handSources: nextHandSources,
        deck: [...state.deck, selectedCardIds[0]],
        deckSources: [...state.deckSources, selectedSources[0]],
        pending: null
      },
      `${cardDefs[selectedCardIds[0]].name} returned to the top of your deck.`
    );
  }

  if (state.pending.type === "discardExact") {
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    return addLog(
      {
        ...state,
        hand: nextHand,
        handSources: nextHandSources,
        discard: [...state.discard, ...selectedCardIds],
        discardSources: [...state.discardSources, ...selectedSources],
        pending: null
      },
      `Warehouse discarded ${selectedCardIds.length} card${selectedCardIds.length === 1 ? "" : "s"}.`
    );
  }

  if (state.pending.type === "stewardTrash") {
    const { nextHand, nextHandSources, selectedCardIds, selectedSources } = removeSelectedHandCards(state, selectedIndices);
    return addLog(
      {
        ...state,
        hand: nextHand,
        handSources: nextHandSources,
        trash: [...state.trash, ...selectedCardIds],
        trashSources: [...state.trashSources, ...selectedSources],
        stash: removeCardsFromStash(state.stash, selectedCardIds, selectedSources),
        pending: null
      },
      `Steward trashed ${selectedCardIds.length} card${selectedCardIds.length === 1 ? "" : "s"}.`
    );
  }

  return state;
}

function finishLibrary(state, aside) {
  if (!aside.length) {
    return { ...state, pending: null };
  }
  return addLog(
    {
      ...state,
      discard: [...state.discard, ...aside.map((entry) => entry.cardId)],
      discardSources: [...state.discardSources, ...aside.map((entry) => entry.source)],
      pending: null
    },
    `Library set aside ${aside.length} Action card${aside.length === 1 ? "" : "s"}.`
  );
}

function continueLibrary(state, aside = []) {
  let nextState = state;
  let nextAside = [...aside];

  while (nextState.hand.length < 7) {
    const revealStep = revealTopCard(nextState);
    nextState = revealStep.state;
    if (!revealStep.cardId) {
      return finishLibrary(nextState, nextAside);
    }
    const revealedCard = cardDefs[revealStep.cardId];
    if (revealedCard.type === "action") {
      return addLog(
        {
          ...nextState,
          pending: {
            type: "libraryChoice",
            sourceCardId: "library",
            aside: nextAside,
            options: [
              { id: "keep", label: `Keep ${revealedCard.name}` },
              { id: "setAside", label: `Set Aside ${revealedCard.name}` }
            ]
          }
        },
        `Library revealed ${revealedCard.name}. Choose whether to keep it.`
      );
    }
    nextState = {
      ...nextState,
      revealed: nextState.revealed.slice(0, -1),
      revealedSources: nextState.revealedSources.slice(0, -1),
      hand: [...nextState.hand, revealStep.cardId],
      handSources: [...nextState.handSources, nextState.revealedSources[nextState.revealedSources.length - 1]]
    };
  }

  return finishLibrary(nextState, nextAside);
}

function helpersForEffects() {
  return {
    shuffleDiscardIntoDeck,
    marketIds,
    revealTopCard,
    revealMany,
    matchesGainRestriction
  };
}

function returnRevealedToDeck(state, cards = state.revealed, sources = state.revealedSources) {
  if (!cards.length) {
    return { ...state, revealed: [], revealedSources: [] };
  }
  return {
    ...state,
    deck: [...state.deck, ...[...cards].reverse()],
    deckSources: [...state.deckSources, ...[...sources].reverse()],
    revealed: [],
    revealedSources: []
  };
}

function moveDiscardCardToDeck(state, index) {
  const cardId = state.discard[index];
  const source = state.discardSources[index];
  if (!cardId) {
    return state;
  }
  return {
    ...state,
    discard: state.discard.filter((_, discardIndex) => discardIndex !== index),
    discardSources: state.discardSources.filter((_, discardIndex) => discardIndex !== index),
    deck: [...state.deck, cardId],
    deckSources: [...state.deckSources, source]
  };
}

function resolvePendingAdvance(state) {
  if (!state.pending) {
    return state;
  }
  if (state.pending.type === "topdeckFromDiscard") {
    return addLog({ ...state, pending: null }, "Harbinger skipped.");
  }
  return state;
}

function resolvePendingHand(state, index) {
  if (!state.pending) {
    return state;
  }
  if (isHandSelectionPending(state.pending)) {
    return togglePendingSelection(state, index);
  }
  return state;
}

function resolvePendingMarket(state, cardId) {
  if (
    !state.pending ||
    state.pending.type !== "gainChoice" ||
    !canGain(state, cardId, state.pending.maxCost) ||
    !matchesGainRestriction(cardId, state.pending.gainRestriction)
  ) {
    return state;
  }
  const destination =
    state.pending.targetZone === "deck"
      ? "top of your deck"
      : state.pending.targetZone === "hand"
        ? "your hand"
        : "your discard";

  return addLog(
    { ...gainCard(state, cardId, state.pending.targetZone), pending: null },
    `${cardDefs[state.pending.sourceCardId]?.name || "Action"} gained ${cardDefs[cardId].name} to ${destination}.`
  );
}

function resolvePendingDiscard(state, index) {
  if (!state.pending || state.pending.type !== "topdeckFromDiscard") {
    return state;
  }
  const cardId = state.discard[index];
  if (!cardId) {
    return state;
  }
  return addLog({ ...moveDiscardCardToDeck(state, index), pending: null }, `Harbinger put ${cardDefs[cardId].name} on top of your deck.`);
}

function resolvePendingOption(state, optionId) {
  if (!state.pending) {
    return state;
  }

  if (state.pending.type === "stewardChoice") {
    if (optionId === "cards") {
      return drawMany({ ...state, pending: null }, 2);
    }
    if (optionId === "coins") {
      return { ...state, coins: state.coins + 2, pending: null };
    }
    if (optionId === "trash") {
      if (!state.hand.length) {
        return addLog({ ...state, pending: null }, "Steward found no cards to trash.");
      }
      return {
        ...state,
        pending: {
          type: "stewardTrash",
          sourceCardId: state.pending.sourceCardId,
          remaining: Math.min(2, state.hand.length),
          selectedIndices: []
        }
      };
    }
  }

  if (state.pending.type === "pawnChoice") {
    if (state.pending.chosen.includes(optionId) || state.pending.chosen.length >= 2) {
      return state;
    }
    return {
      ...state,
      pending: {
        ...state.pending,
        chosen: [...state.pending.chosen, optionId]
      }
    };
  }

  if (state.pending.type === "noblesChoice") {
    if (optionId === "cards") {
      return drawMany({ ...state, pending: null }, 3);
    }
    if (optionId === "actions") {
      return { ...state, actions: state.actions + 2, pending: null };
    }
  }

  if (state.pending.type === "vassalChoice") {
    const cardId = state.revealed[state.revealed.length - 1];
    const source = state.revealedSources[state.revealedSources.length - 1];
    if (!cardId) {
      return { ...state, pending: null };
    }
    if (optionId === "discard") {
      return addLog(
        {
          ...state,
          discard: [...state.discard, cardId],
          discardSources: [...state.discardSources, source],
          revealed: [],
          revealedSources: [],
          pending: null
        },
        `Vassal discarded ${cardDefs[cardId].name}.`
      );
    }
    if (optionId === "play") {
      const played = {
        ...state,
        revealed: [],
        revealedSources: [],
        pending: null,
        inPlay: [...state.inPlay, cardId],
        inPlaySources: [...state.inPlaySources, source],
        actionsPlayed: state.actionsPlayed + 1
      };
      return addLog(addLog(applyCardEffect(played, cardDefs[cardId], helpersForEffects()), `Played ${cardDefs[cardId].name} with Vassal.`), `Vassal revealed ${cardDefs[cardId].name}.`);
    }
  }

  if (state.pending.type === "sentryCardChoice") {
    const cardId = state.pending.cardId;
    if (!cardId) {
      return { ...state, pending: null };
    }
    const remainingRevealed = state.revealed.filter((_, revealedIndex) => revealedIndex !== state.pending.selectedIndex);
    const remainingSources = state.revealedSources.filter((_, revealedIndex) => revealedIndex !== state.pending.selectedIndex);
    let nextState = { ...state, revealed: remainingRevealed };
    let nextKept = state.pending.kept || [];

    if (optionId === "trash") {
      nextState = {
        ...nextState,
        revealedSources: remainingSources,
        trash: [...nextState.trash, cardId],
        trashSources: [...nextState.trashSources, state.pending.cardSource],
        stash: removeCardsFromStash(state.stash, [cardId], [state.pending.cardSource])
      };
    } else if (optionId === "discard") {
      nextState = {
        ...nextState,
        revealedSources: remainingSources,
        discard: [...nextState.discard, cardId],
        discardSources: [...nextState.discardSources, state.pending.cardSource]
      };
    } else if (optionId === "keep") {
      nextState = {
        ...nextState,
        revealedSources: remainingSources
      };
      nextKept = [...nextKept, { cardId, source: state.pending.cardSource }];
    }

    if (remainingRevealed.length) {
      return addLog(
        {
          ...nextState,
          pending: {
            type: "sentrySelect",
            sourceCardId: state.pending.sourceCardId,
            kept: nextKept
          }
        },
        `Sentry chose to ${optionId} ${cardDefs[cardId].name}.`
      );
    }

    const settledState = returnRevealedToDeck(
      { ...nextState, revealed: nextKept.map((entry) => entry.cardId), revealedSources: nextKept.map((entry) => entry.source), pending: null },
      nextKept.map((entry) => entry.cardId),
      nextKept.map((entry) => entry.source)
    );
    
    return addLog(
      settledState,
      nextKept.length
        ? `Sentry chose to ${optionId} ${cardDefs[cardId].name}. Kept cards returned to the top of your deck.`
        : `Sentry chose to ${optionId} ${cardDefs[cardId].name}.`
    );
  }

  if (state.pending.type === "libraryChoice") {
    const cardId = state.revealed[state.revealed.length - 1];
    const source = state.revealedSources[state.revealedSources.length - 1];
    if (!cardId) {
      return { ...state, pending: null };
    }
    const baseState = {
      ...state,
      revealed: state.revealed.slice(0, -1),
      revealedSources: state.revealedSources.slice(0, -1),
      pending: null
    };
    if (optionId === "keep") {
      return continueLibrary({ ...baseState, hand: [...baseState.hand, cardId], handSources: [...baseState.handSources, source] }, state.pending.aside);
    }
    if (optionId === "setAside") {
      return continueLibrary(baseState, [...state.pending.aside, { cardId, source }]);
    }
  }

  return state;
}

function resolvePendingRevealed(state, index) {
  if (!state.pending) {
    return state;
  }
  if (state.pending.type === "sentrySelect") {
    const chosenId = state.revealed[index];
    if (!chosenId) {
      return state;
    }
    return {
      ...state,
      pending: {
        type: "sentryCardChoice",
        sourceCardId: state.pending.sourceCardId,
        kept: state.pending.kept || [],
        selectedIndex: index,
        cardId: chosenId,
        cardSource: state.revealedSources[index],
        options: [
          { id: "trash", label: `Trash ${cardDefs[chosenId].name}` },
          { id: "discard", label: `Discard ${cardDefs[chosenId].name}` },
          { id: "keep", label: `Return ${cardDefs[chosenId].name} to Deck` }
        ]
      }
    };
  }
  if (state.pending.type !== "lookout") {
    return state;
  }
  const chosenId = state.revealed[index];
  if (!chosenId) {
    return state;
  }
  return {
    ...state,
    pending: {
      ...state.pending,
      selectedIndex: state.pending.selectedIndex === index ? null : index
    }
  };
}

function pendingPrompt(state) {
  if (!state.pending) {
    return "No pending action.";
  }
  const sourceName = cardDefs[state.pending.sourceCardId]?.name || "this card";
  if (state.pending.type === "trashForGain") {
    return `${sourceName}: select a card in your hand to trash, then confirm.`;
  }
  if (state.pending.type === "gainChoice") {
    const destination = state.pending.targetZone === "deck" ? "to top of deck" : state.pending.targetZone === "hand" ? "to hand" : "to discard";
    return `${sourceName}: add a board card costing up to ${state.pending.maxCost} ${destination}.`;
  }
  if (state.pending.type === "trashAny") {
    return `${sourceName}: select up to ${state.pending.remaining} cards in your hand to trash, then confirm or done.`;
  }
  if (state.pending.type === "discardForDraw") {
    return `${sourceName}: select any number of cards in your hand to discard, then confirm or done.`;
  }
  if (state.pending.type === "moneylender") {
    return state.pending.noCopper
      ? `${sourceName}: no Hustle is in your hand, so there is nothing to trash. Skip to continue.`
      : `${sourceName}: select a Hustle card to trash for +3 Momentum, then confirm or skip.`;
  }
  if (state.pending.type === "mineTrash") {
    return `${sourceName}: select a Resource card in your hand to trash, then confirm to gain a Resource card to hand.`;
  }
  if (state.pending.type === "topdeckFromHand") {
    return `${sourceName}: select a card in your hand to put on top of your deck, then confirm.`;
  }
  if (state.pending.type === "topdeckFromDiscard") {
    return `${sourceName}: click a card in the revealed discard area to put it on top of your deck, or advance to skip.`;
  }
  if (state.pending.type === "discardExact") {
    return `${sourceName}: select ${state.pending.remaining} card${state.pending.remaining === 1 ? "" : "s"} to discard, then confirm.`;
  }
  if (state.pending.type === "stewardTrash") {
    return `${sourceName}: select ${state.pending.remaining} card${state.pending.remaining === 1 ? "" : "s"} to trash, then confirm.`;
  }
  if (
    state.pending.type === "stewardChoice" ||
    state.pending.type === "libraryChoice" ||
    state.pending.type === "noblesChoice" ||
    state.pending.type === "vassalChoice" ||
    state.pending.type === "sentryCardChoice"
  ) {
    return `${sourceName}: choose an option.`;
  }
  if (state.pending.type === "pawnChoice") {
    const chosenSummary = state.pending.chosen.length ? ` Selected: ${state.pending.chosen.map(pendingChoiceLabel).join(" and ")}.` : "";
    return `${sourceName}: choose 2 different bonuses, then confirm.${chosenSummary}`;
  }
  if (state.pending.type === "lookout") {
    if (state.pending.step === "trash") {
      return `${sourceName}: step 1 of 2. Select a revealed card to trash, then confirm.`;
    }
    return `${sourceName}: step 2 of 2. Select a revealed card to discard, then confirm. The last card returns to the top of your deck.`;
  }
  if (state.pending.type === "sentrySelect") {
    return `${sourceName}: click a revealed card, then choose whether to trash it, discard it, or return it to the top of your deck.`;
  }
  return "Resolve pending action.";
}

function playerMessage(state) {
  if (state.reward) {
    const stashable = eligibleStashIndices(state).length;
    return stashable
      ? "Game won. Choose a stash card from your final hand or buy one helper."
      : "Game won. No stashable card is available, so buy one helper if you can afford it.";
  }
  if (state.lossShop) {
    return "You ran out of possessions. Spend banked assets to stay alive, or end the season.";
  }
  if (state.roundPreview) {
    return "Review the scouting report, then tip off when ready.";
  }
  if (state.pending) {
    return pendingPrompt(state);
  }
  if (state.gameOver) {
    return state.runResult === "champion" ? "Championship complete. Start a new season when ready." : "Season over. Start a new season when ready.";
  }
  if (state.phase === "action") {
    const hasActionInHand = state.hand.some((id) => cardDefs[id].type === "action");
    if (state.actions <= 0) {
      return "You have no Plays left. Advance to Adjustments.";
    }
    if (!hasActionInHand) {
      return "You have no Play cards available. Advance to Adjustments.";
    }
    return "Play a card, or advance to Adjustments.";
  }
  if (state.buys <= 0) {
    return "You have used all your Adds. Proceed to the next possession.";
  }
  const canAffordAny = marketIds(state).some((id) => (state.supply[id] || 0) > 0 && currentCardCost(state, id) <= state.coins);
  if (!canAffordAny) {
    return "Nothing on the board is in range right now. Proceed to the next possession.";
  }
  return "Add a card from the board or advance to the next possession.";
}

function canBuy(state, cardId) {
  const card = cardDefs[cardId];
  return (
    !state.gameOver &&
    !state.roundPreview &&
    !state.lossShop &&
    !state.reward &&
    !state.pending &&
    state.phase === "buy" &&
    state.buys > 0 &&
    state.coins >= currentCardCost(state, cardId) &&
    (state.supply[cardId] || 0) > 0
  );
}

function beginNextRound(state) {
  return createRoundState(
    {
      ...state,
      reward: null,
      lossShop: null,
      pending: null,
      log: state.log
    },
    state.round + 1,
    `Game ${state.round + 1} tipped off. Reach ${roundConfigForState(state, state.round + 1).target} PTS within ${roundConfigForState(state, state.round + 1).maxTurns} possessions.`
  );
}

function chooseStashReward(state, zone, index) {
  if (!state.reward) {
    return state;
  }
  const stashableCard = eligibleStashCards(state).find((entry) => entry.zone === zone && entry.index === index && entry.stashable);
  if (!stashableCard) {
    return state;
  }
  const cardId = stashableCard.cardId;
  const nextState = addLog(
    {
      ...state,
      stash: [...state.stash, cardId],
      reward: null
    },
    `Stashed ${cardDefs[cardId].name} for future rounds.`
  );
  return beginNextRound(nextState);
}

function buyHelperReward(state, helperId) {
  if (!state.reward || !state.reward.helperShop.includes(helperId)) {
    return state;
  }
  const helper = helperDefs[helperId];
  if (!helper || state.bankedTurns < helper.cost) {
    return state;
  }
  const nextState = addLog(
    {
      ...state,
      bankedTurns: state.bankedTurns - helper.cost,
      ownedHelpers: [
        ...state.ownedHelpers,
        {
          id: helperId,
          consumed: false,
          pendingActivation: helperId === "extraSession"
        }
      ],
      reward: null
    },
    `Bought helper ${helper.name} for ${helper.cost} banked possession${helper.cost === 1 ? "" : "s"}.`
  );
  return beginNextRound(nextState);
}

function continueAfterRescue(state) {
  if (!state.lossShop || state.maxTurns <= state.turn) {
    return state;
  }

  const reset = {
    ...state,
    lossShop: null,
    turn: state.turn + 1,
    phase: "action",
    actions: 1,
    buys: 1,
    coins: 0,
    actionsPlayed: 0,
    pending: null,
    buysSpentThisTurn: 0,
    helperState: helperRoundState(state)
  };

  return applyTurnStartEffects(drawMany(addLog(reset, "Overtime possession begins."), 5));
}

function buyRescueHelper(state, helperId) {
  if (!state.lossShop || !state.lossShop.helperShop.includes(helperId) || !canAffordRescue(state, helperId)) {
    return state;
  }

  const helper = rescueHelperDefs[helperId];
  const spentState = spendRescueCost(
    {
      ...state,
      lossShop: null
    },
    helperId
  );

  if (helper.effect === "restartRound") {
    return createRoundState(
      spentState,
      spentState.round,
      `${helper.name} restarted game ${spentState.round}.`
    );
  }

  if (helper.effect === "addTurns") {
    const updatedState = {
      ...spentState,
      maxTurns: spentState.maxTurns + helper.turnsAdded
    };
    const extraTurnLabel = helper.turnsAdded === 1 ? "1 extra possession" : `${helper.turnsAdded} extra possessions`;
    return addLog(
      {
        ...updatedState,
        lossShop: {
          helperShop: availableRescueHelpers(updatedState),
          canContinue: updatedState.maxTurns > updatedState.turn
        }
      },
      `${helper.name} added ${extraTurnLabel}. Possession budget is now ${updatedState.turn}/${updatedState.maxTurns}.`
    );
  }

  return state;
}

function reduceGame(state, action) {
  let nextState;

  switch (action.type) {
    case "START_GAME":
      return createInitialState(action.seed);
    case "CLICK_HAND":
      nextState = state.pending ? resolvePendingHand(state, action.index) : playAction(state, action.index);
      break;
    case "CLICK_MARKET":
      if (state.pending) {
        nextState = resolvePendingMarket(state, action.cardId);
        break;
      }
      if (!canBuy(state, action.cardId)) {
        return state;
      }
      nextState = gainCard(
        {
          ...state,
          coins: state.coins - currentCardCost(state, action.cardId),
          buys: state.buys - 1,
          buysSpentThisTurn: (state.buysSpentThisTurn || 0) + 1,
          helperState: {
            ...state.helperState,
            firstBuyDiscountAvailable: false
          }
        },
        action.cardId,
        "discard"
      );
      break;
    case "CLICK_DISCARD":
      nextState = resolvePendingDiscard(state, action.index);
      break;
    case "TOGGLE_PENDING_SELECTION":
      nextState = togglePendingSelection(state, action.index);
      break;
    case "CLEAR_PENDING_SELECTION":
      nextState = clearPendingSelection(state);
      break;
    case "CONFIRM_PENDING_SELECTION":
    case "FINISH_PENDING_SELECTION":
      nextState = finishPendingSelection(state);
      break;
    case "ADVANCE":
      if (state.gameOver || state.reward || state.lossShop || state.roundPreview) {
        return state;
      }
      if (state.pending) {
        nextState = resolvePendingAdvance(state);
        break;
      }
      if (state.phase === "action") {
        nextState = addLog(autoPlayTreasures({ ...state, phase: "buy" }), "Entered adjustments. Resource cards auto-played.");
        break;
      }
      nextState = startNextTurn(state);
      break;
    case "CHOOSE_OPTION":
      nextState = resolvePendingOption(state, action.optionId);
      break;
    case "CLICK_REVEALED":
      nextState = resolvePendingRevealed(state, action.index);
      break;
    case "CHOOSE_STASH_REWARD":
      return chooseStashReward(state, action.zone, action.index);
    case "BUY_HELPER_REWARD":
      return buyHelperReward(state, action.helperId);
    case "BUY_RESCUE_HELPER":
      return buyRescueHelper(state, action.helperId);
    case "CONTINUE_FROM_LOSS_SHOP":
      return state.lossShop ? continueAfterRescue(state) : state;
    case "DECLINE_LOSS_SHOP":
      return state.lossShop ? endRunLoss(state) : state;
    case "SKIP_REWARD":
      return state.reward ? beginNextRound({ ...state, reward: null }) : state;
    case "DISMISS_ROUND_PREVIEW":
      return state.roundPreview ? addLog({ ...state, roundPreview: null }, `Round ${state.round} tips off.`) : state;
    default:
      return state;
  }

  return applyRoundWinState(nextState, state);
}

function stashableCardIndices(state) {
  return eligibleStashCards(state);
}

function helperInventorySummary(state) {
  return helperInventoryLabel(state);
}
return { allCards, scoreGame, marketIds, createInitialState, pendingPrompt, playerMessage, canBuy, reduceGame, stashableCardIndices, helperInventorySummary };
})();

const { cardDefs } = __mod_cards;
const { authoredRoundDefs, helperDefs, rescueHelperDefs } = __mod_basketball;
const { allCards, canBuy, createInitialState, marketIds, pendingPrompt, playerMessage, reduceGame, scoreGame, stashableCardIndices } = __mod_reducer;

const els = {
  runModule: document.getElementById("runModule"),
  phaseModule: document.getElementById("phaseModule"),
  supplyHeading: document.getElementById("supplyHeading"),
  handHeading: document.getElementById("handHeading"),
  turnBanner: document.getElementById("turnBanner"),
  turnBannerDetail: document.getElementById("turnBannerDetail"),
  resourceBar: document.getElementById("resourceBar"),
  handModeBar: document.getElementById("handModeBar"),
  handDeckPile: document.getElementById("handDeckPile"),
  handDiscardPile: document.getElementById("handDiscardPile"),
  inPlayRow: document.getElementById("inPlayRow"),
  revealedRow: document.getElementById("revealedRow"),
  market: document.getElementById("market"),
  hand: document.getElementById("hand"),
  zones: document.getElementById("zones"),
  log: document.getElementById("log"),
  outcomeModal: document.getElementById("outcomeModal"),
  outcomeContent: document.getElementById("outcomeContent"),
  playerModal: document.getElementById("playerModal"),
  closePlayerModalBtn: document.getElementById("closePlayerModalBtn"),
  openGlossaryBtn: document.getElementById("openGlossaryBtn"),
  closeGlossaryBtn: document.getElementById("closeGlossaryBtn"),
  glossaryModal: document.getElementById("glossaryModal"),
  glossaryContent: document.getElementById("glossaryContent"),
  welcomeScreen: document.getElementById("welcomeScreen"),
  continueGameBtn: document.getElementById("continueGameBtn"),
  continueGameNote: document.getElementById("continueGameNote"),
  startGameBtn: document.getElementById("startGameBtn"),
  qaQuickLinks: document.getElementById("qaQuickLinks"),
  seedInput: document.getElementById("seedInput"),
  activeSeed: document.getElementById("activeSeed"),
  headerTitle: document.getElementById("headerTitle"),
  headerDescription: document.getElementById("headerDescription"),
  headerTeamLogo: document.getElementById("headerTeamLogo"),
  tableStatusMeta: document.getElementById("tableStatusMeta"),
  roundRevealRow: document.getElementById("roundRevealRow"),
  activeTeamSummary: document.getElementById("activeTeamSummary"),
  teamMiniRow: document.getElementById("teamMiniRow"),
  turnTriggerSummary: document.getElementById("turnTriggerSummary"),
  teamLineup: document.getElementById("teamLineup"),
  teamSupport: document.getElementById("teamSupport"),
  prompt: document.getElementById("prompt"),
  choiceButtons: document.getElementById("choiceButtons"),
  advanceBtn: document.getElementById("advanceBtn"),
  restartBtn: document.getElementById("restartBtn")
};

const SAVE_KEY = "dominion-qa-prototype-save-v1";
const LEADERBOARD_KEY = "dominion-qa-prototype-leaderboard-v1";
const HAND_DEAL_DURATION_MS = 760;
const HAND_DEAL_STAGGER_MS = 110;
const HAND_DEAL_SETTLE_MS = 220;
const ROUND_SETUP_DURATION_MS = 1150;

let state = createInitialState("");
let lastFocused = null;
let previousRenderSnapshot = null;
let handDealTimeout = null;
let isHandDealing = false;
let isRoundSetupLoading = false;
let roundSetupTimeout = null;
let currentChampionEntryId = null;
let selectedRescueHelperId = null;

const QA_SCENARIOS = {
  roundWin: {
    label: "End of game win",
    description: "Postgame modal after winning a non-boss matchup."
  },
  roundLoss: {
    label: "End of round loss",
    description: "Run-over modal after failing a round."
  },
  finalBossWin: {
    label: "Championship + leaderboard",
    description: "Championship modal with initials entry and leaderboard."
  },
  spendBank: {
    label: "Spend your bank screen (after loss)",
    description: "Loss rescue modal where banked assets can be spent."
  }
};

function loadSavedRun() {
  try {
    const raw = globalThis.localStorage?.getItem(SAVE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !parsed.state || typeof parsed.state !== "object") {
      return null;
    }
    if (!parsed.state.seed || !Array.isArray(parsed.state.kingdom) || typeof parsed.state.round !== "number") {
      return null;
    }
    const reward =
      parsed.state.reward && typeof parsed.state.reward.bankGain === "number"
        ? {
            ...parsed.state.reward,
            bankGain: {
              turns: parsed.state.reward.bankGain,
              vp: 0
            }
          }
        : parsed.state.reward;
    return {
      bankedVp: 0,
      lossShop: null,
      ...parsed.state,
      reward
    };
  } catch {
    return null;
  }
}

function saveCurrentRun() {
  try {
    globalThis.localStorage?.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        state
      })
    );
  } catch {
  }
}

function loadLeaderboardEntries() {
  try {
    const raw = globalThis.localStorage?.getItem(LEADERBOARD_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.initials === "string" &&
        typeof entry.opponent === "string" &&
        typeof entry.wonAt === "number" &&
        typeof entry.bankedTurns === "number" &&
        typeof entry.bankedVp === "number"
    );
  } catch {
    return [];
  }
}

function saveLeaderboardEntries(entries) {
  try {
    globalThis.localStorage?.setItem(LEADERBOARD_KEY, JSON.stringify(entries));
  } catch {
  }
}

function sanitizeInitials(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
}

function leaderboardAssetScore(entry) {
  return (entry?.bankedTurns || 0) + (entry?.bankedVp || 0);
}

function sortLeaderboardEntries(entries) {
  return [...entries].sort((left, right) => {
    const assetDiff = leaderboardAssetScore(right) - leaderboardAssetScore(left);
    if (assetDiff !== 0) {
      return assetDiff;
    }
    return right.wonAt - left.wonAt;
  });
}

function formatLeaderboardTimestamp(value) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
}

function championLeaderboardMarkup(entries) {
  if (!entries.length) {
    return '<p class="leaderboard-empty">No championship runs recorded yet.</p>';
  }
  return `
    <ol class="leaderboard-list" aria-label="Championship leaderboard">
      ${entries
        .map(
          (entry, index) => `
            <li class="leaderboard-row">
              <div class="leaderboard-rank">${index + 1}</div>
              <div class="leaderboard-main">
                <div class="leaderboard-topline">
                  <strong>${escapeHtml(entry.initials)}</strong>
                  <span>${escapeHtml(entry.opponent)}</span>
                </div>
                <div class="leaderboard-meta">
                  <span>${escapeHtml(formatLeaderboardTimestamp(entry.wonAt))}</span>
                  <span>${entry.bankedTurns} POSS / ${entry.bankedVp} PTS</span>
                  <span>Assets ${leaderboardAssetScore(entry)}</span>
                </div>
              </div>
            </li>
          `
        )
        .join("")}
    </ol>
  `;
}

function saveChampionLeaderboardEntry(initials) {
  if (!currentChampionEntryId) {
    currentChampionEntryId = `champ-${Date.now()}`;
  }
  const cleanedInitials = sanitizeInitials(initials);
  if (cleanedInitials.length !== 3) {
    return { ok: false, message: "Enter 3 initials." };
  }
  const existing = loadLeaderboardEntries();
  if (existing.some((entry) => entry.id === currentChampionEntryId)) {
    return { ok: false, message: "This championship is already on the board." };
  }
  const nextEntries = sortLeaderboardEntries([
    ...existing,
    {
      id: currentChampionEntryId,
      initials: cleanedInitials,
      wonAt: Date.now(),
      opponent: state.opponent?.name || "Final matchup",
      bankedTurns: state.bankedTurns,
      bankedVp: bankedVpTotal()
    }
  ]);
  saveLeaderboardEntries(nextEntries);
  return { ok: true, message: "Championship recorded." };
}

function continueNoteText(savedState) {
  const opponentName = savedState.opponent?.name || savedState.roundPreview?.opponent?.name || "Saved matchup";
  const runStatus = savedState.gameOver
    ? savedState.runResult === "champion"
      ? "Championship complete"
      : "Season ended"
    : savedState.roundPreview
      ? "Ready to tip off"
      : "Mid-game";
  return `${opponentName} • Game ${savedState.round}/${savedState.totalRounds} • Seed ${savedState.seed} • ${runStatus}`;
}

function refreshWelcomeActions() {
  const savedState = loadSavedRun();
  const hasSavedRun = Boolean(savedState);
  els.continueGameBtn.hidden = !hasSavedRun;
  els.continueGameBtn.disabled = !hasSavedRun;
  els.continueGameNote.hidden = !hasSavedRun;
  els.continueGameNote.textContent = hasSavedRun ? continueNoteText(savedState) : "";
}

function qaScenarioUrl(scenarioId) {
  const url = new URL(globalThis.location.href);
  url.searchParams.set("qa", scenarioId);
  return url.toString();
}

function clearQaScenarioParam() {
  try {
    const url = new URL(globalThis.location.href);
    url.searchParams.delete("qa");
    globalThis.history?.replaceState(null, "", url.toString());
  } catch {
  }
}

function loadQaScenario(scenarioId) {
  const qaState = buildQaScenarioState(scenarioId);
  if (!qaState) {
    return false;
  }
  state = qaState;
  saveCurrentRun();
  showWelcome(false);
  render();
  return true;
}

function renderQaQuickLinks() {
  if (!els.qaQuickLinks) {
    return;
  }
  const links = Object.entries(QA_SCENARIOS)
    .map(
      ([scenarioId, scenario]) => `
        <li>
          <button type="button" class="qa-link-btn" data-qa-scenario="${escapeHtml(scenarioId)}">${escapeHtml(scenario.label)}</button>
          <span>${escapeHtml(scenario.description)}</span>
        </li>
      `
    )
    .join("");
  els.qaQuickLinks.innerHTML = `
    <h2>QA Quick Links</h2>
    <ul>${links}</ul>
  `;
  els.qaQuickLinks.querySelectorAll("[data-qa-scenario]").forEach((button) => {
    button.addEventListener("click", () => {
      const scenarioId = button.dataset.qaScenario;
      if (!scenarioId) {
        return;
      }
      try {
        globalThis.history?.replaceState(null, "", qaScenarioUrl(scenarioId));
      } catch {
      }
      loadQaScenario(scenarioId);
    });
  });
  els.qaQuickLinks.hidden = false;
}

function seededQaState(seed, patch) {
  const baseState = createInitialState(seed);
  return {
    ...baseState,
    roundPreview: null,
    pending: null,
    ...patch
  };
}

function buildQaScenarioState(scenarioId) {
  if (scenarioId === "roundWin") {
    return seededQaState("qa-round-win", {
      round: 6,
      opponent: {
        name: "Summerset Superteam",
        text: "QA shortcut state for reward flow."
      },
      hand: ["gold", "market", "festival", "silver", "vassal"],
      handSources: ["starter", "starter", "starter", "starter", "starter"],
      turn: 16,
      maxTurns: 22,
      target: 33,
      bankedTurns: 9,
      bankedVp: 5,
      reward: {
        helperShop: ["benchSpark", "practiceRhythm", "scoutNotes"],
        bankGain: {
          turns: 6,
          vp: 4
        }
      }
    });
  }

  if (scenarioId === "roundLoss") {
    return seededQaState("qa-round-loss", {
      round: 7,
      opponent: {
        name: "Easton Rebrands",
        text: "QA shortcut state for loss flow."
      },
      turn: 20,
      maxTurns: 20,
      target: 40,
      hand: [],
      handSources: [],
      gameOver: true,
      runResult: "loss"
    });
  }

  if (scenarioId === "finalBossWin") {
    return seededQaState("qa-final-boss-win", {
      round: 15,
      totalRounds: 15,
      opponent: {
        name: "Crown City Executives",
        text: "QA shortcut state for championship flow."
      },
      turn: 18,
      maxTurns: 21,
      target: 46,
      bankedTurns: 7,
      bankedVp: 9,
      gameOver: true,
      runResult: "champion"
    });
  }

  if (scenarioId === "spendBank") {
    return seededQaState("qa-spend-bank", {
      round: 9,
      opponent: {
        name: "Silver Creek Lockdowns",
        text: "QA shortcut state for rescue shop flow."
      },
      turn: 21,
      maxTurns: 21,
      target: 43,
      bankedTurns: 6,
      bankedVp: 8,
      lossShop: {
        helperShop: ["addTurn", "addFiveTurns", "restartRound"],
        canContinue: false
      }
    });
  }

  return null;
}

function maybeLoadQaScenario() {
  const scenarioId = new URLSearchParams(globalThis.location.search).get("qa");
  if (!scenarioId) {
    return false;
  }
  return loadQaScenario(scenarioId);
}

function tournamentTimelineMarkup(currentRound, totalRounds, mode = "preview", footerText = "") {
  const checkpoints = [1, 5, 10, 15, 20, 25, totalRounds];
  const uniqueCheckpoints = [...new Set(checkpoints)].filter((round) => round >= 1 && round <= totalRounds);
  const progressPercent = totalRounds > 1 ? ((currentRound - 1) / (totalRounds - 1)) * 100 : 100;

  return `
    <section class="timeline-panel ${mode === "reward" ? "timeline-panel-compact" : ""}">
      <div class="timeline-copy">
        <strong>Bracket progress</strong>
        <span>Game ${currentRound} of ${totalRounds}</span>
      </div>
      <div class="timeline-track">
        <div class="timeline-fill" style="width: ${Math.max(0, Math.min(100, progressPercent))}%;"></div>
        <div class="timeline-stops">
          ${uniqueCheckpoints
            .map((round) => {
              const stateClass = round < currentRound ? "timeline-stop-complete" : round === currentRound ? "timeline-stop-current" : "timeline-stop-upcoming";
              return `
                <div class="timeline-stop ${stateClass}">
                  <span class="timeline-dot"></span>
                  <span class="timeline-label">G${round}</span>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
      ${footerText ? `<p class="timeline-footer">${footerText}</p>` : ""}
    </section>
  `;
}

function showWelcome(show) {
  els.welcomeScreen.hidden = !show;
  if (show) {
    refreshWelcomeActions();
    if (!els.continueGameBtn.hidden) {
      els.continueGameBtn.focus();
      return;
    }
    els.seedInput.focus();
  }
}

function showGlossary(show) {
  els.glossaryModal.hidden = !show;
  if (show) {
    lastFocused = document.activeElement;
    els.closeGlossaryBtn.focus();
  } else if (lastFocused instanceof HTMLElement) {
    lastFocused.focus();
  }
}

function cancelRoundSetupLoading() {
  if (roundSetupTimeout) {
    globalThis.clearTimeout(roundSetupTimeout);
    roundSetupTimeout = null;
  }
  isRoundSetupLoading = false;
}

function startRoundSetupLoading() {
  cancelRoundSetupLoading();
  isRoundSetupLoading = true;
  roundSetupTimeout = globalThis.setTimeout(() => {
    isRoundSetupLoading = false;
    roundSetupTimeout = null;
    render();
    if (!state.roundPreview && !state.reward && !state.lossShop && !state.gameOver && state.hand.length) {
      startHandDealAnimation(state.hand.length);
    }
  }, ROUND_SETUP_DURATION_MS);
}

function syncUiStateAfterTransition(previousState, action, nextState) {
  if (!nextState.lossShop) {
    selectedRescueHelperId = null;
  }
  if (nextState.roundPreview || nextState.reward || nextState.lossShop || nextState.gameOver) {
    cancelRoundSetupLoading();
  }
  if (previousState.roundPreview && !nextState.roundPreview && action.type === "DISMISS_ROUND_PREVIEW") {
    startRoundSetupLoading();
  }
}

function dispatch(action) {
  const previousState = state;
  const nextState = reduceGame(state, action);
  syncUiStateAfterTransition(previousState, action, nextState);
  state = nextState;
  saveCurrentRun();
  render();
}

function startHandDealAnimation(cardCount) {
  pulseElement(els.hand, "fx-deal");
  if (handDealTimeout) {
    globalThis.clearTimeout(handDealTimeout);
  }
  isHandDealing = true;
  renderTurnBanner();
  const totalDuration = HAND_DEAL_DURATION_MS + Math.max(0, cardCount - 1) * HAND_DEAL_STAGGER_MS + HAND_DEAL_SETTLE_MS;
  handDealTimeout = globalThis.setTimeout(() => {
    isHandDealing = false;
    handDealTimeout = null;
    renderTurnBanner();
  }, totalDuration);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function typeLabel(type) {
  return {
    action: "Play",
    treasure: "Resource",
    victory: "Scoring"
  }[type] || "Card";
}

const TEAM_ART = {
  warmups: {
    logo: "./img/teams/logos/logo-warmups-alt.png",
    plush: "./img/teams/plush/plush-warmups.png"
  }
};

const ROUND_REVEAL_HOOK = "./img/coathook.png";
const ROUND_REVEAL_OUTLINE = "./img/teams/plush/plush-outline.png";
const DEFAULT_ROUND_REVEAL_PLUSH = TEAM_ART.warmups.plush;
const ROUND_BOSS_NAMES = new Set([
  "Goldmarsh Silverscreens",
  "Summerset Superteam",
  "Crown City Executives",
  "Easton Rebrands",
  "Silver Creek Lockdowns"
]);

function assetSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function teamAssetKey(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  return assetSlug(words[words.length - 1] || name);
}

function teamArt(name) {
  return TEAM_ART[teamAssetKey(name)] || null;
}

function teamInitials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map((word) => word[0]).join("") || "?").toUpperCase();
}

function roundConfigAt(roundNumber) {
  const entry = state.roundOrder?.[roundNumber - 1];
  if (typeof entry === "number") {
    return authoredRoundDefs[entry] || null;
  }
  if (entry?.type === "authored") {
    return authoredRoundDefs[entry.index] || null;
  }
  if (entry?.type === "random") {
    return {
      name: `Wildcard Matchup ${roundNumber}`
    };
  }
  return null;
}

function previewOpponentLogoMarkup(name) {
  const art = teamArt(name);
  if (art?.logo) {
    return `<img class="preview-opponent-logo" src="${art.logo}" alt="${escapeHtml(name)} logo">`;
  }
  return `<span class="preview-opponent-logo-placeholder">${escapeHtml(teamInitials(name))}</span>`;
}

function roundRevealBadgeLabel(roundNumber) {
  const entry = state.roundOrder?.[roundNumber - 1];
  const roundConfig = roundConfigAt(roundNumber);
  if (roundNumber === state.totalRounds) {
    return "Final Boss";
  }
  if (entry?.type === "random") {
    return "??";
  }
  if (ROUND_BOSS_NAMES.has(roundConfig?.name)) {
    return "Boss";
  }
  return `G${roundNumber}`;
}

function mascotBadgeMarkup(roundNumber, visualState) {
  const roundConfig = roundConfigAt(roundNumber);
  const art = roundConfig ? teamArt(roundConfig.name) : null;
  if (visualState === "current" || visualState === "current-preview") {
    return `<img class="round-mascot-image round-mascot-image-outline" src="${ROUND_REVEAL_OUTLINE}" alt="Current round plush outline">`;
  }
  if (visualState === "complete") {
    return `<img class="round-mascot-image round-mascot-image-earned" src="${art?.plush || DEFAULT_ROUND_REVEAL_PLUSH}" alt="${escapeHtml(roundConfig?.name || `Game ${roundNumber}`)} plush mascot">`;
  }
  if (visualState === "failed") {
    return `<img class="round-mascot-image round-mascot-image-outline" src="${ROUND_REVEAL_OUTLINE}" alt="Failed round plush outline">`;
  }
  return `<span class="round-mascot-placeholder">${escapeHtml(roundRevealBadgeLabel(roundNumber))}</span>`;
}

function teamLogoBadgeMarkup(name, { shellClass = "team-logo-shell", imageClass = "team-logo-image", placeholderClass = "team-logo-fallback", decorative = true } = {}) {
  const art = teamArt(name);
  const ariaHidden = decorative ? ' aria-hidden="true"' : "";
  if (art?.logo) {
    return `<span class="${shellClass}"${ariaHidden}><img class="${imageClass}" src="${art.logo}" alt="${decorative ? "" : `${escapeHtml(name)} logo`}"></span>`;
  }
  return `<span class="${shellClass}"${ariaHidden}><span class="${placeholderClass}">${escapeHtml(teamInitials(name))}</span></span>`;
}

function highlightCardText(text) {
  return escapeHtml(text)
    .replace(/(\+\d+\s(?:Cards?|Plays?|Adds?|Momentum|Points?))/g, '<strong class="card-callout">$1</strong>')
    .replace(/\.\s+/g, '. <span class="card-break"></span>');
}

function cardMarkup(card, extraLines = "") {
  const extraMarkup = extraLines ? `<span class="card-footer">${extraLines}</span>` : "";
  const supportsStat =
    card.type === "treasure" || (card.type === "victory" && Number.isFinite(card.vp));
  const detailMarkup = supportsStat
    ? `
        <span class="card-description card-description-stat">${card.type === "treasure" ? `+${card.treasure}` : `${card.vp}`}</span>
      `
    : `
        <span class="card-description card-description-action">${highlightCardText(card.text)}</span>
      `;

  return `
    <span class="card-type-ribbon">${typeLabel(card.type)}</span>
    <span class="card-name">${card.name}</span>
    ${detailMarkup}
    <small class="card-meta">Cost ${card.cost}</small>
    ${extraMarkup}
  `;
}

function rewardCardMarkup(card, extraLines) {
  return `
    <span class="card-type-ribbon">${typeLabel(card.type)}</span>
    <span class="card-name">${card.name}</span>
    <span class="card-description card-description-action">${highlightCardText(card.text)}</span>
    ${extraLines ? `<span class="card-footer">${extraLines}</span>` : ""}
  `;
}

function bankedVpTotal() {
  return state.bankedVp || 0;
}

function rescueCostLabel(cost = {}) {
  const pieces = [];
  if (cost.turns) {
    pieces.push(`${cost.turns} possession${cost.turns === 1 ? "" : "s"}`);
  }
  if (cost.vp) {
    pieces.push(`${cost.vp} PTS`);
  }
  return pieces.join(" + ") || "Free";
}

function clampPercent(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

function resetOutcomePresentation() {
  delete els.outcomeModal.dataset.state;
  els.outcomeContent.className = "outcome-card";
}

function setOutcomePresentation(modalState, cardClasses) {
  els.outcomeModal.hidden = false;
  els.outcomeModal.dataset.state = modalState;
  els.outcomeContent.className = `outcome-card ${cardClasses}`;
}

function outcomeHeroMarkup({ badge, eyebrow, title, detail = "", summary }) {
  return `
    <header class="game-modal-hero">
      <div class="game-modal-hero-top">
        <span class="game-modal-badge" aria-hidden="true">${escapeHtml(badge)}</span>
        <span class="game-modal-eyebrow">${escapeHtml(eyebrow)}</span>
      </div>
      <h2 id="outcomeTitle" class="game-modal-title">${escapeHtml(title)}</h2>
      ${detail ? `<p class="game-modal-detail">${escapeHtml(detail)}</p>` : ""}
      <p class="game-modal-summary">${escapeHtml(summary)}</p>
    </header>
  `;
}

function outcomeSectionHeadMarkup(kicker, title, copy = "") {
  return `
    <div class="game-modal-section-head">
      <span class="game-modal-section-kicker">${escapeHtml(kicker)}</span>
      <h3>${escapeHtml(title)}</h3>
      ${copy ? `<p>${escapeHtml(copy)}</p>` : ""}
    </div>
  `;
}

function outcomeMeterMarkup(label, value, fillPercent, detail = "", tone = "neutral") {
  return `
    <article class="game-modal-meter" data-tone="${escapeHtml(tone)}">
      <div class="game-modal-meter-head">
        <span class="game-modal-meter-label">${escapeHtml(label)}</span>
        <strong class="game-modal-meter-value">${escapeHtml(value)}</strong>
      </div>
      <div class="game-modal-meter-track" aria-hidden="true">
        <span class="game-modal-meter-fill" style="width: ${clampPercent(fillPercent)}%;"></span>
      </div>
      ${detail ? `<p class="game-modal-meter-detail">${escapeHtml(detail)}</p>` : ""}
    </article>
  `;
}

function outcomeStatMarkup(label, value, detail = "", tone = "neutral") {
  return `
    <article class="game-modal-stat" data-tone="${escapeHtml(tone)}">
      <span class="game-modal-stat-label">${escapeHtml(label)}</span>
      <strong class="game-modal-stat-value">${escapeHtml(value)}</strong>
      ${detail ? `<p class="game-modal-stat-detail">${escapeHtml(detail)}</p>` : ""}
    </article>
  `;
}

function rescueHelperTone(helperId) {
  return {
    addTurn: "clutch",
    addFiveTurns: "surge",
    restartRound: "reset"
  }[helperId] || "neutral";
}

function rescueHelperTagline(helperId) {
  return {
    addTurn: "Steal one more possession",
    addFiveTurns: "Buy breathing room",
    restartRound: "Replay the matchup"
  }[helperId] || "Emergency option";
}

function choiceLabel(optionId) {
  return {
    cards: "+1 Card",
    actions: "+1 Play",
    buys: "+1 Add",
    coins: "+1 Momentum"
  }[optionId] || optionId;
}

function isHandSelectionPending(pending) {
  return [
    "trashForGain",
    "trashAny",
    "discardForDraw",
    "moneylender",
    "mineTrash",
    "topdeckFromHand",
    "discardExact",
    "stewardTrash"
  ].includes(pending?.type);
}

function handSelectionMeta() {
  if (!isHandSelectionPending(state.pending)) {
    return null;
  }
  const selectedCount = state.pending.selectedIndices?.length || 0;
  const sourceName = cardDefs[state.pending.sourceCardId]?.name || "Selection";

  if (state.pending.type === "trashAny") {
    return {
      title: `${sourceName} • Select up to ${state.pending.remaining} cards to trash`,
      status: `${selectedCount}/${state.pending.remaining} selected`,
      tag: "Trash",
      confirmLabel: "Trash Selected",
      clearLabel: "Clear",
      finishLabel: "Done",
      confirmDisabled: selectedCount === 0,
      finishDisabled: false,
      clearDisabled: selectedCount === 0
    };
  }
  if (state.pending.type === "discardForDraw") {
    return {
      title: `${sourceName} • Select any number of cards to discard`,
      status: `${selectedCount} selected`,
      tag: "Discard",
      confirmLabel: "Discard Selected",
      clearLabel: "Clear",
      finishLabel: "Done",
      confirmDisabled: selectedCount === 0,
      finishDisabled: false,
      clearDisabled: selectedCount === 0
    };
  }
  if (state.pending.type === "moneylender") {
    return {
      title: state.pending.noCopper ? `${sourceName} • No Hustle available` : `${sourceName} • Select a Hustle card to trash for +3 Momentum`,
      status: state.pending.noCopper ? "Nothing to trash. Skip to continue." : selectedCount ? "Hustle selected" : "No Hustle selected",
      tag: "Trash",
      confirmLabel: "Trash Hustle",
      clearLabel: "Clear",
      finishLabel: "Skip",
      confirmDisabled: state.pending.noCopper || selectedCount !== 1,
      finishDisabled: false,
      clearDisabled: state.pending.noCopper || selectedCount === 0
    };
  }
  if (state.pending.type === "trashForGain" || state.pending.type === "mineTrash" || state.pending.type === "topdeckFromHand") {
    return {
      title:
        state.pending.type === "trashForGain"
          ? `${sourceName} • Select a card to trash`
          : state.pending.type === "mineTrash"
            ? `${sourceName} • Select a Resource card to trash`
            : `${sourceName} • Select a card to topdeck`,
      status: selectedCount ? "1 selected" : "Choose 1 card",
      tag: state.pending.type === "topdeckFromHand" ? "Topdeck" : "Trash",
      confirmLabel:
        state.pending.type === "topdeckFromHand"
          ? "Topdeck Selected"
          : state.pending.type === "mineTrash"
            ? "Trash Resource"
            : "Trash Selected",
      clearLabel: "Clear",
      finishLabel: "",
      confirmDisabled: selectedCount !== 1,
      finishDisabled: true,
      clearDisabled: selectedCount === 0
    };
  }
  if (state.pending.type === "discardExact" || state.pending.type === "stewardTrash") {
    return {
      title: `${sourceName} • Select ${state.pending.remaining} cards`,
      status: `${selectedCount}/${state.pending.remaining} selected`,
      tag: state.pending.type === "discardExact" ? "Discard" : "Trash",
      confirmLabel: state.pending.type === "discardExact" ? "Discard Selected" : "Trash Selected",
      clearLabel: "Clear",
      finishLabel: "",
      confirmDisabled: selectedCount !== state.pending.remaining,
      finishDisabled: true,
      clearDisabled: selectedCount === 0
    };
  }
  return null;
}

function actionBarMeta() {
  const selectionMeta = handSelectionMeta();
  if (selectionMeta) {
    return { ...selectionMeta, kind: "selection" };
  }
  if (!state.pending) {
    return null;
  }
  const sourceName = cardDefs[state.pending.sourceCardId]?.name || "Current Play";

  if (state.pending.type === "pawnChoice") {
    const chosenLabels = state.pending.chosen.map(choiceLabel);
    return {
      kind: "selection",
      title: `${sourceName} • Choose 2 different bonuses`,
      status: chosenLabels.length ? `${chosenLabels.join(" and ")} selected` : "Pick 2 bonuses, then confirm.",
      confirmLabel: "Confirm Choices",
      clearLabel: "Clear",
      finishLabel: "",
      confirmDisabled: state.pending.chosen.length !== 2,
      finishDisabled: true,
      clearDisabled: state.pending.chosen.length === 0,
      confirmAction: "CONFIRM_PENDING_SELECTION",
      clearAction: "CLEAR_PENDING_SELECTION",
      optionActions: state.pending.options.filter((option) => !state.pending.chosen.includes(option.id))
    };
  }

  if (state.pending?.options?.length) {
    return {
      kind: "options",
      title: `${sourceName} • Choose an option`,
      status: "Select one action to continue",
      options: state.pending.options
    };
  }

  if (state.pending.type === "topdeckFromDiscard") {
    return {
      kind: "message",
      title: `${sourceName} • Choose a discard card to topdeck`,
      status: "Click a discard card in the revealed area to put it on top of your deck, or skip.",
      finishLabel: "Skip",
      finishAction: "ADVANCE"
    };
  }

  if (state.pending.type === "gainChoice") {
    const destination =
      state.pending.targetZone === "deck"
        ? "top of your deck"
        : state.pending.targetZone === "hand"
          ? "your hand"
          : "your discard";
    return {
      kind: "message",
      title: `${sourceName} • Add a card from Available Adds`,
      status: `Choose a card costing up to ${state.pending.maxCost} to gain to ${destination}.`
    };
  }

  if (state.pending.type === "lookout") {
    const cardName = state.revealed[state.pending.selectedIndex] ? cardDefs[state.revealed[state.pending.selectedIndex]]?.name : null;
    return {
      kind: "selection",
      title:
        state.pending.step === "trash"
          ? `${sourceName} • Select 1 revealed card to trash`
          : `${sourceName} • Select 1 revealed card to discard`,
      status: cardName ? `${cardName} selected` : "Choose a revealed card, then confirm.",
      confirmLabel: state.pending.step === "trash" ? "Trash Selected" : "Discard Selected",
      clearLabel: "Clear",
      finishLabel: "",
      confirmDisabled: state.pending.selectedIndex == null,
      finishDisabled: true,
      clearDisabled: state.pending.selectedIndex == null,
      confirmAction: "CONFIRM_PENDING_SELECTION",
      clearAction: "CLEAR_PENDING_SELECTION"
    };
  }

  return null;
}

function isHandCardSelectable(index, id, card) {
  if (!state.pending) {
    return false;
  }
  const selectedIndices = state.pending.selectedIndices || [];
  if (selectedIndices.includes(index)) {
    return true;
  }
  const limit =
    state.pending.type === "trashAny" || state.pending.type === "discardExact" || state.pending.type === "stewardTrash"
      ? state.pending.remaining
      : state.pending.type === "discardForDraw"
        ? state.hand.length
        : 1;
  if (selectedIndices.length >= limit) {
    return false;
  }
  if (state.pending.type === "moneylender") {
    return id === "copper";
  }
  if (state.pending.type === "mineTrash") {
    return card.type === "treasure";
  }
  return isHandSelectionPending(state.pending);
}

function renderGlossary() {
  const grouped = { treasure: [], victory: [], action: [] };
  for (const card of Object.values(cardDefs)) {
    grouped[card.type].push(card);
  }
  for (const type of Object.keys(grouped)) {
    grouped[type].sort((a, b) => a.name.localeCompare(b.name));
  }

  els.glossaryContent.innerHTML = ["treasure", "victory", "action"]
    .map(
      (key) => `
        <section class="glossary-group">
          <h3>${key[0].toUpperCase()}${key.slice(1)}</h3>
          <div class="glossary-grid">
            ${grouped[key]
              .map(
                (card) => `
                  <article class="glossary-item ${card.type}">
                    <strong>${card.name}</strong>
                    <small>Cost ${card.cost} • ${card.type.toUpperCase()}</small>
                    <small>${card.text}</small>
                  </article>
                `
              )
              .join("")}
          </div>
        </section>
      `
    )
    .join("");
}

function renderRunModule() {
  const roundProgress = state.totalRounds ? Math.min(100, Math.max(0, (state.round / state.totalRounds) * 100)) : 0;
  const currentOpponent = state.opponent?.name || state.roundPreview?.opponent?.name || "Upcoming matchup";
  const progressStatus = state.reward
    ? "Game won"
    : state.lossShop
      ? "Overtime bank"
    : state.roundPreview
      ? "Scouting report"
      : state.gameOver
        ? state.runResult === "champion"
          ? "Champion"
          : "Season over"
        : "Game in progress";
  els.runModule.innerHTML = `
    <div class="round-progress-row run-progress-row" aria-label="Bracket progress">
      <div class="round-progress-copy">
        <strong>Bracket Progress</strong>
        <div class="round-progress-meta">
          <span class="round-progress-chip round-progress-chip-team">
            ${teamLogoBadgeMarkup(currentOpponent, { shellClass: "round-progress-chip-logo", imageClass: "round-progress-chip-logo-image", placeholderClass: "round-progress-chip-logo-fallback" })}
            <span>${escapeHtml(currentOpponent)}</span>
          </span>
          <span class="round-progress-chip">${progressStatus}</span>
        </div>
      </div>
      <div class="round-progress-track">
        <div class="round-progress-fill" style="width: ${roundProgress}%;"></div>
      </div>
    </div>
  `;
  els.activeSeed.textContent = state.seed;
}

function renderProgressModules() {
  const currentOpponent = state.opponent?.name || state.roundPreview?.opponent?.name || "Upcoming matchup";
  const currentOpponentText = state.opponent?.text || state.roundPreview?.opponent?.text || "Fresh deck each matchup, a 15-game championship path with seeded bosses and wildcard challengers, and no between-game powerups for now.";
  const progressStatus = state.reward
    ? "Game won"
    : state.lossShop
      ? "Overtime bank"
      : state.roundPreview
        ? "Scouting report"
        : state.gameOver
          ? state.runResult === "champion"
            ? "Champion"
            : "Season over"
          : "Game in progress";
  els.activeTeamSummary.innerHTML = `
    <span class="team-strip-chip team-strip-chip-team">
      ${teamLogoBadgeMarkup(currentOpponent, { shellClass: "team-strip-chip-logo", imageClass: "team-strip-chip-logo-image", placeholderClass: "team-strip-chip-logo-fallback" })}
      <span>${escapeHtml(currentOpponent)}</span>
    </span>
    <span class="team-strip-chip">${progressStatus}</span>
  `;
  els.teamMiniRow.innerHTML = "";
  els.turnTriggerSummary.innerHTML = "";
  els.headerDescription.textContent = currentOpponentText;
  els.headerTeamLogo.innerHTML = teamLogoBadgeMarkup(currentOpponent, {
    shellClass: "header-team-logo-badge",
    imageClass: "header-team-logo-image",
    placeholderClass: "header-team-logo-fallback"
  });
  els.teamLineup.innerHTML = `
    <p class="team-strip-summary"><strong>Bank:</strong> ${state.bankedTurns} possessions, ${bankedVpTotal()} points</p>
  `;
  els.teamSupport.innerHTML = `
    <p class="team-strip-summary"><strong>Helpers:</strong> ${
      state.ownedHelpers.filter((entry) => !entry.consumed).map((entry) => helperDefs[entry.id]?.name).filter(Boolean).join(", ") || "None"
    }</p>
  `;
}

function renderTableStatusSummary() {
  const currentOpponent = state.opponent?.name || state.roundPreview?.opponent?.name || "Upcoming matchup";
  const turnsProgress = state.maxTurns ? Math.min(100, Math.max(0, (state.turn / state.maxTurns) * 100)) : 0;
  const vpProgress = state.target ? Math.min(100, Math.max(0, (scoreGame(state) / state.target) * 100)) : 0;
  const statusLabel = state.reward
    ? "Postgame"
    : state.lossShop
      ? "Overtime"
    : state.roundPreview
      ? "Scouting"
      : state.gameOver
        ? state.runResult === "champion"
          ? "Champion"
          : "Season Over"
        : state.phase === "buy"
          ? "Adjustments"
          : "Play Phase";

  els.headerTitle.textContent = currentOpponent;
  els.tableStatusMeta.innerHTML = `
    <span class="table-status-chip table-status-chip-team">
      ${teamLogoBadgeMarkup(currentOpponent, { shellClass: "table-status-chip-logo", imageClass: "table-status-chip-logo-image", placeholderClass: "table-status-chip-logo-fallback" })}
      <span>${escapeHtml(currentOpponent)}</span>
    </span>
    <span class="table-status-chip">G${state.round}/${state.totalRounds}</span>
    ${state.reward || state.lossShop || state.roundPreview || state.gameOver ? `<span class="table-status-chip table-status-chip-primary">${statusLabel}</span>` : ""}
    <span class="table-status-chip table-status-chip-progress" style="--chip-progress: ${vpProgress}%;">PTS ${scoreGame(state)}/${state.target}</span>
    <span class="table-status-chip table-status-chip-progress table-status-chip-subtle" style="--chip-progress: ${turnsProgress}%;">POSS ${state.turn}/${state.maxTurns}</span>
  `;
}

function roundRevealVisualState(roundNumber) {
  if (state.gameOver && state.runResult !== "champion" && roundNumber === state.round) {
    return "failed";
  }
  if ((state.reward || state.lossShop) && roundNumber === state.round) {
    return "complete";
  }
  if (roundNumber < state.round) {
    return "complete";
  }
  if (roundNumber === state.round) {
    return state.roundPreview ? "current-preview" : "current";
  }
  return "hidden";
}

function renderRoundRevealBar() {
  els.roundRevealRow.innerHTML = Array.from({ length: state.totalRounds }, (_, index) => {
    const roundNumber = index + 1;
    const visualState = roundRevealVisualState(roundNumber);
    const roundConfig = roundConfigAt(roundNumber);
    const statusLabel =
      visualState === "hidden"
        ? roundRevealBadgeLabel(roundNumber)
        : visualState === "failed"
          ? "Missed"
          : visualState === "complete"
            ? "Won"
            : "Current";
    const ariaLabel = escapeHtml(`Game ${roundNumber}, ${statusLabel}, ${roundConfig?.name || "Unknown matchup"}`);

    return `
      <article class="round-mascot-card round-mascot-${visualState}" aria-label="${ariaLabel}" style="--round-hook:url('${ROUND_REVEAL_HOOK}')">
        <div class="round-mascot-badge">${mascotBadgeMarkup(roundNumber, visualState)}</div>
      </article>
    `;
  }).join("");
}

function hasActionCardInHand() {
  return state.hand.some((id) => cardDefs[id].type === "action");
}

function hasAffordableSupplyCard() {
  return marketIds(state).some((id) => canBuy(state, id));
}

function currentTurnGuidance() {
  if (isRoundSetupLoading) {
    return {
      phase: "Pregame",
      title: "Pregame setup",
      detail: "Your opening hand is being prepared for this matchup.",
      mode: "setup"
    };
  }
  if (state.roundPreview) {
    return {
      phase: "Scouting Report",
      title: "Review the matchup",
      detail: "Check the scoring target and available cards, then tip off the game.",
      mode: "modal"
    };
  }
  if (state.reward) {
    return {
      phase: "Postgame",
      title: "Review game results",
      detail: "Unused possessions and excess points have been banked for the rest of the season.",
      mode: "modal"
    };
  }
  if (state.lossShop) {
    return {
      phase: "Overtime Bank",
      title: "Spend bank or concede",
      detail: "You ran out of possessions before hitting the point target.",
      mode: "modal"
    };
  }
  if (state.gameOver) {
    return {
      phase: "Season Complete",
      title: state.runResult === "champion" ? "Start a new season when ready" : "Try another season",
      detail: state.runResult === "champion" ? "You cleared the full championship bracket." : "This season is over.",
      mode: "modal"
    };
  }
  if (state.pending) {
    const meta = actionBarMeta();
    if (meta?.kind === "selection") {
      return {
        phase: "Resolve Play",
        title: meta.confirmDisabled ? "Make your selection" : meta.confirmLabel,
        detail: meta.status,
        mode: "pending"
      };
    }
    if (meta?.kind === "options") {
      return {
        phase: "Resolve Play",
        title: "Choose an option",
        detail: meta.title,
        mode: "pending"
      };
    }
    if (meta?.kind === "message") {
      return {
        phase: "Resolve Play",
        title: meta.title.includes("•") ? meta.title.split("•")[1].trim() : "Finish the card effect",
        detail: meta.status,
        mode: "pending"
      };
    }
    return {
      phase: "Resolve Play",
      title: "Finish the current effect",
      detail: pendingPrompt(state),
      mode: "pending"
    };
  }
  if (state.phase === "action") {
    if (state.actions <= 0) {
      return {
        phase: "Play Phase",
        title: "Go to Adjustments",
        detail: "You are out of Plays, so your next step is to spend Momentum.",
        mode: "advance"
      };
    }
    if (!hasActionCardInHand()) {
      return {
        phase: "Play Phase",
        title: "Go to Adjustments",
        detail: "No Play cards are live right now.",
        mode: "advance"
      };
    }
    return {
      phase: "Play Phase",
      title: "Play a card",
      detail: "Tap a highlighted Play card in your hand, or move to Adjustments when ready.",
      mode: "play"
    };
  }
  if (state.buys <= 0) {
    return {
      phase: "Bench",
      title: "End possession",
      detail: "You have used all of your Adds this possession.",
      mode: "advance"
    };
  }
  if (!hasAffordableSupplyCard()) {
    return {
      phase: "Bench",
      title: "End possession",
      detail: "Nothing on the board is in range right now.",
      mode: "advance"
    };
  }
  return {
    phase: "Adjustments",
    title: "Make an add",
    detail: "Tap a highlighted card on the board to add it, or end the possession when finished.",
    mode: "buy"
  };
}

function canTurnBannerAdvance() {
  return currentTurnGuidance().mode === "advance" && !isRoundSetupLoading && !isHandDealing && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver;
}

function renderTurnBanner() {
  const guidance = currentTurnGuidance();
  const showingSetupStatus = isRoundSetupLoading && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver;
  const showingDealStatus = !showingSetupStatus && isHandDealing && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver;
  const actionable = !showingSetupStatus && !showingDealStatus && canTurnBannerAdvance();
  els.turnBanner.disabled = !actionable;
  els.turnBanner.dataset.mode = showingSetupStatus ? "setup" : showingDealStatus ? "drawing" : guidance.mode;
  els.turnBanner.classList.toggle("turn-banner-actionable", actionable);
  els.turnBanner.innerHTML = `
    <strong>${showingSetupStatus ? "Pregame setup" : showingDealStatus ? "Drawing..." : guidance.title}</strong>
  `;
  els.turnBannerDetail.innerHTML = `
    <span class="turn-banner-status-row">
      <span class="turn-detail-chip">Currently</span>
      <span class="turn-detail-chip turn-detail-chip-phase">${escapeHtml(showingSetupStatus ? "Pregame" : showingDealStatus ? "Drawing..." : guidance.phase)}</span>
    </span>
    <span class="turn-banner-status-copy">${escapeHtml(showingSetupStatus ? "The matchup is getting set before your opening hand hits the floor." : showingDealStatus ? "Your new hand is falling into place." : guidance.detail)}</span>
  `;
}

function renderResourceBar() {
  const resources = [
    { key: "actions", label: "Actions", value: state.actions, tone: "turn" },
    { key: "coins", label: "Spend", value: state.coins, tone: "turn" },
    { key: "buys", label: "Buys", value: state.buys, tone: "turn" },
    { key: "turn", label: "Poss", value: `${state.turn}/${state.maxTurns}`, tone: "run" },
    { key: "vp", label: "PTS", value: `${scoreGame(state)}/${state.target}`, tone: "run" }
  ];
  els.resourceBar.innerHTML = resources
    .map(
      (resource) => `
        <div class="resource-pill resource-pill--${resource.tone}" data-resource="${resource.key}">
          <span>${resource.label}</span>
          <strong>${resource.value}</strong>
        </div>
      `
    )
    .join("");
}

function mainProgressMarkup() {
  const currentOpponent = state.opponent?.name || state.roundPreview?.opponent?.name || "Upcoming matchup";
  const turnsProgress = state.maxTurns ? Math.min(100, Math.max(0, (state.turn / state.maxTurns) * 100)) : 0;
  const vpProgress = state.target ? Math.min(100, Math.max(0, (scoreGame(state) / state.target) * 100)) : 0;
  return `
    <div class="prompt-progress-shell">
      <div class="prompt-progress-head">
        <span class="team-strip-chip team-strip-chip-team">
          ${teamLogoBadgeMarkup(currentOpponent, { shellClass: "team-strip-chip-logo", imageClass: "team-strip-chip-logo-image", placeholderClass: "team-strip-chip-logo-fallback" })}
          <span>${escapeHtml(currentOpponent)}</span>
        </span>
        <span class="team-strip-chip">G${state.round}/${state.totalRounds}</span>
      </div>
      <div class="progress-pill-row progress-pill-row--controls">
        <div class="progress-pill progress-pill--turns">
          <div class="progress-pill-fill" style="width: ${turnsProgress}%;"></div>
          <span class="progress-pill-label">Poss ${state.turn}/${state.maxTurns}</span>
        </div>
        <div class="progress-pill progress-pill--vp">
          <div class="progress-pill-fill" style="width: ${vpProgress}%;"></div>
          <span class="progress-pill-label">PTS ${scoreGame(state)}/${state.target}</span>
        </div>
      </div>
    </div>
  `;
}

function renderPhaseModule() {
  let classes = ["current", "next", "next"];
  if (state.phase === "buy") {
    classes = ["done", "current", "next"];
  }
  if (state.reward || state.lossShop || state.gameOver) {
    classes = ["done", "done", "done"];
  }
  els.phaseModule.innerHTML = `
    <div class="phase-track" aria-label="Turn phases">
      <div class="phase-step ${classes[0]}">Make some Plays</div>
      <div class="phase-step ${classes[1]}">Buy some Plays</div>
      <div class="phase-step ${classes[2]}">Reset</div>
    </div>
  `;
}

function renderMarket() {
  els.market.innerHTML = "";
  for (const id of marketIds(state)) {
    const card = cardDefs[id];
    const count = state.supply[id] || 0;
    const btn = document.createElement("button");
    btn.className = `card ${card.type}`;
    const isEmpty = count === 0;
    const canGainFromPending =
      state.pending?.type === "gainChoice" &&
      count > 0 &&
      card.cost <= state.pending.maxCost &&
      (!state.pending.gainRestriction ||
        (state.pending.gainRestriction.type === "type" && card.type === state.pending.gainRestriction.value));

    let disabled = false;
    if (state.pending) {
      disabled = !canGainFromPending;
    } else {
      disabled = !canBuy(state, id);
    }

    btn.disabled = disabled || Boolean(state.reward) || Boolean(state.lossShop) || Boolean(state.roundPreview) || state.gameOver;
    btn.classList.toggle("empty-pile", isEmpty);
    btn.classList.toggle("card-buyable", !btn.disabled);
    btn.classList.toggle("card-dimmed", btn.disabled && !isEmpty);
    btn.classList.toggle(
      "unaffordable",
      !state.pending &&
        !state.reward &&
        !state.lossShop &&
        !state.roundPreview &&
        !state.gameOver &&
        state.phase === "buy" &&
        state.buys > 0 &&
        count > 0 &&
        !canBuy(state, id)
    );
    btn.type = "button";
    btn.setAttribute("aria-label", `${card.name}, cost ${card.cost}, supply ${count}`);
    btn.addEventListener("click", () => dispatch({ type: "CLICK_MARKET", cardId: id }));
    btn.innerHTML = cardMarkup(
      card,
      `${isEmpty ? '<span class="supply-badge">Empty</span><br>' : ""}<small class="card-supply">Available: ${count}</small>`
    );
    els.market.appendChild(btn);
  }
}

function renderHandModeBar() {
  const meta = actionBarMeta();
  if (!meta) {
    els.handModeBar.hidden = true;
    els.handModeBar.innerHTML = "";
    return;
  }
  els.handModeBar.hidden = false;
  els.handModeBar.innerHTML = `
    <div class="selection-bar-copy">
      <strong>${meta.title}</strong>
      <span>${meta.status}</span>
    </div>
    <div class="selection-bar-actions"></div>
  `;
  const actions = els.handModeBar.querySelector(".selection-bar-actions");

  if (meta.kind === "selection") {
    if (meta.optionActions?.length) {
      meta.optionActions.forEach((option) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = option.label;
        btn.className = "selection-pill";
        btn.addEventListener("click", () => dispatch({ type: "CHOOSE_OPTION", optionId: option.id }));
        actions.appendChild(btn);
      });
    }
    ["confirm", "clear", "finish"].forEach((key) => {
      const label = meta[`${key}Label`];
      if (!label) {
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.disabled = meta[`${key}Disabled`];
      if (key === "confirm") {
        btn.className = "next-action";
      }
      btn.addEventListener("click", () =>
        dispatch({
          type:
            key === "confirm"
              ? meta.confirmAction || "CONFIRM_PENDING_SELECTION"
              : key === "clear"
                ? meta.clearAction || "CLEAR_PENDING_SELECTION"
                : meta.finishAction || "FINISH_PENDING_SELECTION"
        })
      );
      actions.appendChild(btn);
    });
    return;
  }

  if (meta.kind === "options") {
    meta.options.forEach((option) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = option.label;
      btn.className = "selection-pill";
      btn.addEventListener("click", () => dispatch({ type: "CHOOSE_OPTION", optionId: option.id }));
      actions.appendChild(btn);
    });
    return;
  }

  if (meta.finishLabel) {
    const finishBtn = document.createElement("button");
    finishBtn.type = "button";
    finishBtn.textContent = meta.finishLabel;
    finishBtn.addEventListener("click", () => dispatch({ type: meta.finishAction || "FINISH_PENDING_SELECTION" }));
    actions.appendChild(finishBtn);
  }
}

function renderHand() {
  els.handDeckPile.innerHTML = `<span>Deck</span><strong>${state.deck.length}</strong>`;
  els.handDiscardPile.innerHTML = `<span>Discard</span><strong>${state.discard.length}</strong>`;
  if (isRoundSetupLoading && !state.roundPreview && !state.reward && !state.lossShop && !state.gameOver) {
    els.hand.innerHTML = `
      <div class="hand-setup-placeholder" role="status" aria-live="polite">
        <strong>Getting set up</strong>
        <p>Your opening hand is being dealt for this matchup.</p>
        <div class="hand-setup-bar" aria-hidden="true">
          <div class="hand-setup-fill"></div>
        </div>
      </div>
    `;
    return;
  }
  const handMeta = handSelectionMeta();

  const buildHandCardButton = (id, index) => {
    const card = cardDefs[id];
    const btn = document.createElement("button");
    btn.className = `card ${card.type}`;

    let disabled = true;
    if (state.pending) {
      disabled = !isHandCardSelectable(index, id, card);
    } else {
      disabled = !(state.phase === "action" && state.actions > 0 && card.type === "action" && !state.gameOver && !state.reward && !state.lossShop && !state.roundPreview);
    }

    const isSelected = state.pending?.selectedIndices?.includes(index);
    if (isSelected) {
      btn.classList.add("selected-pending");
    }
    btn.classList.toggle("card-playable", !disabled);
    btn.classList.toggle("card-dimmed", disabled);
    btn.disabled = disabled;
    btn.type = "button";
    btn.style.setProperty("--i", index);
    btn.dataset.cardId = id;
    btn.dataset.handSource = state.handSources[index] || "";
    btn.setAttribute("aria-label", `${card.name}, cost ${card.cost}, ${card.text}`);
    btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
    btn.addEventListener("click", () =>
      dispatch(state.pending ? { type: "TOGGLE_PENDING_SELECTION", index } : { type: "CLICK_HAND", index })
    );

    const badges = [];
    if (isSelected && handMeta) {
      badges.push(`<span class="selection-tag">${handMeta.tag}</span>`);
    }
    if (state.handSources[index] === "stash") {
      badges.push('<span class="selection-tag">Stash</span>');
    }

    btn.innerHTML = cardMarkup(card, badges.join(""));
    return btn;
  };

  const existingCards = Array.from(els.hand.querySelectorAll("button.card"));
  const canAppendOnly =
    existingCards.length > 0 &&
    state.hand.length === existingCards.length + 1 &&
    existingCards.every((cardEl, index) => cardEl.dataset.cardId === state.hand[index] && cardEl.dataset.handSource === (state.handSources[index] || ""));

  if (canAppendOnly) {
    const newIndex = state.hand.length - 1;
    const appended = buildHandCardButton(state.hand[newIndex], newIndex);
    els.hand.appendChild(appended);
  } else {
    els.hand.innerHTML = "";
    state.hand.forEach((id, index) => {
      els.hand.appendChild(buildHandCardButton(id, index));
    });
  }

  if (!state.hand.length) {
    els.hand.innerHTML = "<p>No cards in hand.</p>";
  }
}

function renderRevealedRow() {
  const showingDiscardChoices = state.pending?.type === "topdeckFromDiscard" && state.discard.length;
  const showingRevealedCards = state.revealed.length > 0;

  if (!showingDiscardChoices && !showingRevealedCards) {
    els.revealedRow.hidden = true;
    els.revealedRow.innerHTML = "";
    return;
  }

  els.revealedRow.hidden = false;
  const label = showingDiscardChoices ? "Choose a discard card to topdeck" : "Revealed";
  els.revealedRow.innerHTML = `<span class="revealed-label">${label}</span><div class="revealed-grid"></div>`;
  const revealedGrid = els.revealedRow.querySelector(".revealed-grid");
  const cards = showingDiscardChoices ? state.discard : state.revealed;

  cards.forEach((id, index) => {
    const card = cardDefs[id];
    const interactive = state.pending?.type === "lookout" || state.pending?.type === "sentrySelect" || showingDiscardChoices;
    const btn = document.createElement(interactive ? "button" : "div");
    btn.className = `card ${card.type} revealed-card`;
    if (state.pending?.selectedIndex === index) {
      btn.classList.add("selected-pending");
    }
    if (btn instanceof HTMLButtonElement) {
      btn.type = "button";
      btn.addEventListener("click", () =>
        dispatch(showingDiscardChoices ? { type: "CLICK_DISCARD", index } : { type: "CLICK_REVEALED", index })
      );
    }
    btn.innerHTML = cardMarkup(card, "");
    revealedGrid.appendChild(btn);
  });
}

function renderInPlayRow() {
  if (!state.inPlay.length) {
    els.inPlayRow.innerHTML = `<span class="inplay-label">In Play: none</span>`;
    return;
  }
  els.inPlayRow.innerHTML = `<span class="inplay-label">In Play:</span>`;
  for (const id of state.inPlay) {
    const chip = document.createElement("div");
    chip.className = `inplay-card ${cardDefs[id].type}`;
    chip.textContent = cardDefs[id].name;
    els.inPlayRow.appendChild(chip);
  }
}

function renderZones() {
  els.zones.innerHTML = `
    <div class="zone-row"><strong>Total Cards:</strong> ${allCards(state).length}</div>
    <div class="zone-row"><strong>Deck:</strong> ${state.deck.length}</div>
    <div class="zone-row"><strong>Discard:</strong> ${state.discard.length}</div>
    <div class="zone-row"><strong>In Play:</strong> ${state.inPlay.length}</div>
    <div class="zone-row"><strong>Trash:</strong> ${state.trash.length}</div>
  `;
}

function renderLog() {
  const statusText = state.reward
    ? "GAME WON"
    : state.lossShop
      ? "OVERTIME BANK"
    : state.roundPreview
      ? "MATCHUP PREVIEW"
    : state.gameOver
      ? state.runResult === "champion"
        ? "CHAMPIONSHIP WON"
        : "SEASON OVER"
      : "IN PROGRESS";
  els.log.innerHTML = `
    ${state.log.map((line) => `<p>${line}</p>`).join("")}
    <p class="log-status">Status: ${statusText}</p>
  `;
}

function renderControls() {
  const guidance = currentTurnGuidance();
  els.prompt.innerHTML = `${mainProgressMarkup()}<strong>${guidance.title}</strong><span>${guidance.detail}</span>`;
  const pendingCanAdvance = ["topdeckFromDiscard"].includes(state.pending?.type);
  els.advanceBtn.disabled = isRoundSetupLoading || state.gameOver || Boolean(state.reward) || Boolean(state.lossShop) || Boolean(state.roundPreview) || (Boolean(state.pending) && !pendingCanAdvance);
  els.choiceButtons.innerHTML = "";
  els.advanceBtn.classList.remove("next-action", "secondary-action");

  if (state.pending) {
    els.advanceBtn.textContent = pendingCanAdvance ? "Skip" : "Resolve Current Play";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  if (state.reward) {
    els.advanceBtn.textContent = "Game Won";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  if (state.lossShop) {
    els.advanceBtn.textContent = "Overtime Bank Open";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  if (state.roundPreview) {
    els.advanceBtn.textContent = "Scouting Report Open";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  if (state.gameOver) {
    els.advanceBtn.textContent = state.runResult === "champion" ? "Championship Complete" : "Season Over";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  els.advanceBtn.textContent = state.phase === "action" ? "Go to Adjustments" : "End Possession";
  els.advanceBtn.classList.add(currentTurnGuidance().mode === "advance" ? "next-action" : "secondary-action");
}

function pulseElement(element, className) {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

function scrollToTopSmooth() {
  globalThis.scrollTo({ top: 0, behavior: "smooth" });
}

function animateUiChanges() {
  const snapshot = {
    actions: state.actions,
    coins: state.coins,
    buys: state.buys,
    turn: state.turn,
    vp: scoreGame(state),
    phase: state.phase,
    inPlay: state.inPlay.length,
    discard: state.discard.length,
    handCount: state.hand.length,
    handSignature: state.hand.join("|")
  };

  if (previousRenderSnapshot) {
    ["actions", "coins", "buys", "turn", "vp"].forEach((key) => {
      if (previousRenderSnapshot[key] !== snapshot[key]) {
        pulseElement(els.resourceBar.querySelector(`[data-resource="${key}"]`), "resource-pill-bump");
      }
    });
    if (snapshot.inPlay > previousRenderSnapshot.inPlay) {
      pulseElement(els.inPlayRow, "zone-bump");
    }
    if (snapshot.discard > previousRenderSnapshot.discard) {
      pulseElement(els.handDiscardPile, "mini-pile-bump");
    }
    const isFreshHand =
      snapshot.handCount > 0 &&
      snapshot.handSignature !== previousRenderSnapshot.handSignature &&
      (snapshot.turn !== previousRenderSnapshot.turn || previousRenderSnapshot.handCount === 0);
    if (isFreshHand) {
      startHandDealAnimation(snapshot.handCount);
    }
    if (previousRenderSnapshot.phase === "action" && snapshot.phase === "buy" && previousRenderSnapshot.turn === snapshot.turn) {
      els.supplyHeading.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (snapshot.turn > previousRenderSnapshot.turn) {
      scrollToTopSmooth();
    }
  } else if (snapshot.handCount > 0) {
    startHandDealAnimation(snapshot.handCount);
  }

  previousRenderSnapshot = snapshot;
}

function renderOutcomeModal() {
  if (!els.welcomeScreen.hidden) {
    currentChampionEntryId = null;
    els.outcomeModal.hidden = true;
    els.outcomeContent.innerHTML = "";
    resetOutcomePresentation();
    return;
  }

  if (!state.roundPreview && !state.reward && !state.lossShop && !state.gameOver) {
    currentChampionEntryId = null;
    els.outcomeModal.hidden = true;
    els.outcomeContent.innerHTML = "";
    resetOutcomePresentation();
    return;
  }

  if (state.roundPreview) {
    currentChampionEntryId = null;
    const previewSupply = state.kingdom
      .map((id) => `<span class="preview-supply-chip ${cardDefs[id].type}">${cardDefs[id].name}</span>`)
      .join("");
    const roundsRemaining = Math.max(0, state.totalRounds - state.round);
    const threatScale = Math.max(state.target, state.maxTurns, 1);
    const vpMeter = Math.max(10, Math.round((state.target / threatScale) * 100));
    const turnMeter = Math.max(10, Math.round((state.maxTurns / threatScale) * 100));

    delete els.outcomeModal.dataset.state;
    els.outcomeModal.hidden = false;
    els.outcomeContent.className = "outcome-card preview-card";
    els.outcomeContent.innerHTML = `
      <section class="preview-main-card">
        <div class="preview-round-banner">Game ${state.round}</div>
        <div class="preview-hero">
          <div class="preview-opponent-card preview-matchup-card">
            <div class="preview-opponent-logo-shell preview-opponent-logo-shell-large">
              ${previewOpponentLogoMarkup(state.roundPreview.opponent.name)}
            </div>
            <div class="preview-opponent-meta">
              <div class="preview-opponent-kicker">
                <span class="story-label">Opponent</span>
              </div>
              <h2 class="preview-opponent-name">${state.roundPreview.opponent.name}</h2>
            </div>
          </div>
          <article class="preview-threat-card">
            <span class="story-label">Win Condition</span>
            <div class="preview-threat-metrics">
              <div class="preview-threat-metric">
                <div class="preview-threat-value-row">
                  <strong>${state.target}</strong>
                  <span class="preview-threat-unit">PTS</span>
                </div>
                <div class="preview-threat-meter" aria-hidden="true">
                  <span class="preview-threat-meter-fill" style="width: ${vpMeter}%;"></span>
                </div>
              </div>
              <div class="preview-threat-metric">
                <div class="preview-threat-value-row">
                  <strong>${state.maxTurns}</strong>
                  <span class="preview-threat-unit">POSS</span>
                </div>
                <div class="preview-threat-meter" aria-hidden="true">
                  <span class="preview-threat-meter-fill preview-threat-meter-fill-alt" style="width: ${turnMeter}%;"></span>
                </div>
              </div>
            </div>
            <p>Hit the point target before the possessions run out.</p>
          </article>
        </div>
        <section class="preview-supply-panel">
          <div class="reward-section-head">
            <h3>Scouting Report</h3>
            <p>${state.roundPreview.opponent.text}</p>
          </div>
          <div class="preview-supply-row">${previewSupply}</div>
        </section>
        <div class="victory-actions preview-actions">
          <button id="beginRoundBtn" class="next-action" type="button">Tip Off</button>
        </div>
      </section>
      <section class="preview-progress-card">
        ${tournamentTimelineMarkup(state.round, state.totalRounds, "preview", `${roundsRemaining} games remaining`)}
      </section>
    `;
    els.outcomeContent.querySelector("#beginRoundBtn").addEventListener("click", () => dispatch({ type: "DISMISS_ROUND_PREVIEW" }));
    return;
  }

  if (state.reward) {
    currentChampionEntryId = null;
    const nextRound = Math.min(state.totalRounds, state.round + 1);
    const currentScore = scoreGame(state);
    const turnsProgress = clampPercent((state.turn / Math.max(1, state.maxTurns)) * 100);
    const vpProgress = clampPercent((currentScore / Math.max(1, state.target)) * 100);
    const opponentName = state.opponent?.name || "Opponent";
    const turnsRemaining = Math.max(0, state.maxTurns - state.turn);
    const roundsRemaining = Math.max(0, state.totalRounds - state.round);

    setOutcomePresentation("reward", "outcome-card--game outcome-card--reward");
    els.outcomeContent.innerHTML = `
      <div class="game-modal-shell">
        ${outcomeHeroMarkup({
          badge: "WIN",
          eyebrow: `Game ${state.round} complete`,
          title: "Game Won",
          detail: opponentName,
          summary: `${opponentName} went down with ${currentScore} points on possession ${state.turn}. Unused possessions and excess points are now banked for later overtime moments.`
        })}
        <section class="game-modal-band">
          ${outcomeMeterMarkup("Score pace", `${currentScore} / ${state.target} PTS`, vpProgress, `${Math.max(0, currentScore - state.target)} points banked beyond the target.`, "success")}
          ${outcomeMeterMarkup("Possession usage", `${state.turn} / ${state.maxTurns} possessions`, turnsProgress, `${turnsRemaining} possessions left at the finish.`, "neutral")}
        </section>
        <section class="game-modal-section">
          ${outcomeSectionHeadMarkup("Banked gains", "What this win saved", "These resources stay with the season and can be spent in overtime rescue moments later.")}
          <div class="game-modal-scoreboard">
            ${outcomeStatMarkup("Possessions banked", `+${state.reward.bankGain.turns}`, "Added from unused possessions.", "success")}
            ${outcomeStatMarkup("Points banked", `+${state.reward.bankGain.vp}`, "Added from points above the target.", "success")}
            ${outcomeStatMarkup("Banked possessions", `${state.bankedTurns}`, "Current overtime fuel.", "neutral")}
            ${outcomeStatMarkup("Banked points", `${bankedVpTotal()}`, "Available for matchup resets.", "neutral")}
          </div>
        </section>
        <section class="game-modal-section game-modal-section--progress">
          ${outcomeSectionHeadMarkup("Bracket progress", "Momentum carries forward", `${roundsRemaining} game${roundsRemaining === 1 ? "" : "s"} left in the bracket.`)}
          ${tournamentTimelineMarkup(nextRound, state.totalRounds, "reward", `Game ${nextRound} is next.`)}
        </section>
        <div class="victory-actions game-modal-actions">
          <button id="skipRewardBtn" class="next-action" type="button">Next Matchup</button>
        </div>
      </div>
    `;
    els.outcomeContent.querySelector("#skipRewardBtn").addEventListener("click", () => dispatch({ type: "SKIP_REWARD" }));
    return;
  }

  if (state.lossShop) {
    currentChampionEntryId = null;
    const currentScore = scoreGame(state);
    const vpShort = Math.max(0, state.target - currentScore);
    const selectedHelperId = state.lossShop.helperShop.includes(selectedRescueHelperId) ? selectedRescueHelperId : null;
    selectedRescueHelperId = selectedHelperId;
    const selectedHelper = selectedHelperId ? rescueHelperDefs[selectedHelperId] : null;
    const rescueCards = state.lossShop.helperShop
      .map((id) => {
        const helper = rescueHelperDefs[id];
        const affordable = helper && (state.bankedTurns >= (helper.cost?.turns || 0)) && (bankedVpTotal() >= (helper.cost?.vp || 0));
        const selected = id === selectedHelperId;
        if (!helper) {
          return "";
        }
        return `
          <button
            type="button"
            class="helper-choice-card ${affordable ? "helper-choice-card-affordable" : "helper-choice-card-locked"} ${selected ? "helper-choice-card-selected" : ""}"
            data-helper-tone="${rescueHelperTone(id)}"
            data-rescue-helper-id="${id}"
            aria-pressed="${selected ? "true" : "false"}"
            ${affordable ? "" : "disabled"}
          >
            <span class="helper-choice-kicker">${escapeHtml(rescueHelperTagline(id))}</span>
            <div class="helper-choice-topline">
              <strong>${escapeHtml(helper.name)}</strong>
              <span class="helper-choice-cost">${escapeHtml(rescueCostLabel(helper.cost))}</span>
            </div>
            <p>${escapeHtml(helper.text)}</p>
          </button>
        `;
      })
      .join("");

    setOutcomePresentation("lossshop", "outcome-card--game outcome-card--lossshop");
    els.outcomeContent.innerHTML = `
      <div class="game-modal-shell">
        ${outcomeHeroMarkup({
          badge: "OT",
          eyebrow: state.lossShop.canContinue ? "Overtime ready" : `Game ${state.round} on the line`,
          title: "Out Of Possessions",
          detail: state.opponent?.name || "Current matchup",
          summary: state.lossShop.canContinue
            ? "You bought enough time to keep playing. Take the next possession now, or spend more banked assets before you go back in."
            : `You hit possession ${state.maxTurns} at ${currentScore} points, ${vpShort} short of the target. You are out of possessions, but the season can still be saved.`
        })}
        <section class="game-modal-band">
          ${outcomeMeterMarkup("Score pressure", `${currentScore} / ${state.target} PTS`, clampPercent((currentScore / Math.max(1, state.target)) * 100), `${vpShort} points still needed.`, "warning")}
          ${outcomeMeterMarkup("Clock spent", `${state.turn} / ${state.maxTurns} possessions`, clampPercent((state.turn / Math.max(1, state.maxTurns)) * 100), "The possession clock is empty.", "warning")}
        </section>
        <section class="game-modal-section">
          ${outcomeSectionHeadMarkup("Season status", "What you still have to work with", "Banked assets are your lifelines here. Possession adds spend possessions, while a full replay spends points.")}
          <div class="game-modal-scoreboard game-modal-scoreboard--tight">
            ${outcomeStatMarkup("Short by", `${vpShort} PTS`, "Needed to hit the scoring target.", "warning")}
            ${outcomeStatMarkup("Possession budget", `${state.turn}/${state.maxTurns}`, "No possessions remain on the game clock.", "warning")}
            ${outcomeStatMarkup("Banked possessions", `${state.bankedTurns}`, "Spend these to add overtime.", "neutral")}
            ${outcomeStatMarkup("Banked points", `${bankedVpTotal()}`, "Spend these to replay the matchup.", "neutral")}
          </div>
        </section>
        <section class="game-modal-section">
          ${outcomeSectionHeadMarkup("Emergency helpers", "Choose a lifeline", "Pick a rescue option first, then confirm the spend when you are ready.")}
          <div class="reward-helper-row">${rescueCards}</div>
          <div class="lossshop-selection-summary">
            <span class="lossshop-selection-label">Selected</span>
            <strong>${escapeHtml(selectedHelper?.name || "No lifeline selected yet")}</strong>
            <span>${escapeHtml(selectedHelper ? `${rescueCostLabel(selectedHelper.cost)} • ${selectedHelper.text}` : "Choose one of the emergency helpers above to confirm the purchase.")}</span>
          </div>
        </section>
        <div class="victory-actions game-modal-actions">
          <button id="confirmLossShopBtn" class="next-action" type="button" ${selectedHelper ? "" : "disabled"}>
            ${escapeHtml(selectedHelper ? `Confirm ${selectedHelper.name}` : "Confirm Purchase")}
          </button>
          ${state.lossShop.canContinue ? '<button id="continueLossShopBtn" class="secondary-action" type="button">Play Overtime Possession</button>' : ""}
          <button id="declineLossShopBtn" class="secondary-action" type="button">End Season</button>
        </div>
      </div>
    `;
    els.outcomeContent.querySelectorAll("[data-rescue-helper-id]").forEach((button) => {
      button.addEventListener("click", () => {
        selectedRescueHelperId = button.dataset.rescueHelperId === selectedRescueHelperId ? null : button.dataset.rescueHelperId;
        renderOutcomeModal();
      });
    });
    const confirmLossShopBtn = els.outcomeContent.querySelector("#confirmLossShopBtn");
    if (confirmLossShopBtn) {
      confirmLossShopBtn.addEventListener("click", () => {
        if (selectedRescueHelperId) {
          dispatch({ type: "BUY_RESCUE_HELPER", helperId: selectedRescueHelperId });
        }
      });
    }
    const continueLossShopBtn = els.outcomeContent.querySelector("#continueLossShopBtn");
    if (continueLossShopBtn) {
      continueLossShopBtn.addEventListener("click", () => dispatch({ type: "CONTINUE_FROM_LOSS_SHOP" }));
    }
    els.outcomeContent.querySelector("#declineLossShopBtn").addEventListener("click", () => dispatch({ type: "DECLINE_LOSS_SHOP" }));
    return;
  }

  const currentScore = scoreGame(state);
  const turnsRemaining = Math.max(0, state.maxTurns - state.turn);
  const opponentName = state.opponent?.name || "Final matchup";
  const runCompletion = clampPercent((state.round / Math.max(1, state.totalRounds)) * 100);

  if (state.runResult === "champion") {
    if (!currentChampionEntryId) {
      currentChampionEntryId = `champ-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const leaderboardEntries = sortLeaderboardEntries(loadLeaderboardEntries());
    const hasSavedCurrentWin = leaderboardEntries.some((entry) => entry.id === currentChampionEntryId);
    setOutcomePresentation("champion", "outcome-card--game outcome-card--champion");
    els.outcomeContent.innerHTML = `
      <div class="game-modal-shell">
        ${outcomeHeroMarkup({
          badge: "CUP",
          eyebrow: "Bracket complete",
          title: "Championship Won",
          detail: opponentName,
          summary: `You cleared all ${state.totalRounds} games and closed the bracket in style. The championship is yours.`
        })}
        <section class="game-modal-band">
          ${outcomeMeterMarkup("Final game score", `${currentScore} / ${state.target} PTS`, clampPercent((currentScore / Math.max(1, state.target)) * 100), `${Math.max(0, currentScore - state.target)} points above the final target.`, "celebration")}
          ${outcomeMeterMarkup("Bracket completion", `${state.totalRounds} / ${state.totalRounds} games`, 100, "Every matchup cleared.", "celebration")}
        </section>
        <section class="game-modal-section">
          ${outcomeSectionHeadMarkup("Victory summary", "The championship is yours", "A clean reset starts a fresh season whenever you want to climb again.")}
          <div class="game-modal-scoreboard">
            ${outcomeStatMarkup("Games cleared", `${state.totalRounds}/${state.totalRounds}`, "The full bracket.", "celebration")}
            ${outcomeStatMarkup("Possessions left", `${turnsRemaining}`, "Still on the clock in the clincher.", "celebration")}
            ${outcomeStatMarkup("Banked possessions", `${state.bankedTurns}`, "Resources carried through the season.", "neutral")}
            ${outcomeStatMarkup("Banked points", `${bankedVpTotal()}`, "Saved across the bracket.", "neutral")}
          </div>
        </section>
        <section class="game-modal-section game-modal-section--leaderboard">
          ${outcomeSectionHeadMarkup("Leaderboard", "Put this championship on the board", "Ranking uses final banked assets first, then the most recent win.")}
          <div class="champion-entry-row">
            <label class="champion-entry-field" for="leaderboardInitialsInput">
              <span>Your initials</span>
              <input
                id="leaderboardInitialsInput"
                class="champion-entry-input"
                type="text"
                inputmode="text"
                maxlength="3"
                autocomplete="off"
                spellcheck="false"
                placeholder="AAA"
                ${hasSavedCurrentWin ? "disabled" : ""}
              />
            </label>
            <button id="saveLeaderboardBtn" class="secondary-action" type="button" ${hasSavedCurrentWin ? "disabled" : ""}>
              ${hasSavedCurrentWin ? "Recorded" : "Enter Leaderboard"}
            </button>
          </div>
          <p id="leaderboardEntryNote" class="champion-entry-note">${hasSavedCurrentWin ? "This championship is already recorded." : "Save this win with 3 initials."}</p>
          <div class="leaderboard-panel">
            ${championLeaderboardMarkup(leaderboardEntries.slice(0, 8))}
          </div>
        </section>
        <div class="victory-actions game-modal-actions">
          <button id="saveLeaderboardActionBtn" class="secondary-action" type="button" ${hasSavedCurrentWin ? "disabled" : ""}>
            ${hasSavedCurrentWin ? "Leaderboard Saved" : "Enter Leaderboard"}
          </button>
          <button id="outcomeRestartBtn" class="next-action" type="button">Start Another Championship Run</button>
        </div>
      </div>
    `;
    const initialsInput = els.outcomeContent.querySelector("#leaderboardInitialsInput");
    const saveLeaderboardBtn = els.outcomeContent.querySelector("#saveLeaderboardBtn");
    const saveLeaderboardActionBtn = els.outcomeContent.querySelector("#saveLeaderboardActionBtn");
    const leaderboardEntryNote = els.outcomeContent.querySelector("#leaderboardEntryNote");
    const syncInitialsValue = () => {
      if (initialsInput instanceof HTMLInputElement) {
        initialsInput.value = sanitizeInitials(initialsInput.value);
      }
    };
    const submitLeaderboardEntry = () => {
      if (!(initialsInput instanceof HTMLInputElement) || !(leaderboardEntryNote instanceof HTMLElement)) {
        return;
      }
      const result = saveChampionLeaderboardEntry(initialsInput.value);
      leaderboardEntryNote.textContent = result.message;
      if (result.ok) {
        renderOutcomeModal();
      }
    };
    if (initialsInput instanceof HTMLInputElement) {
      initialsInput.addEventListener("input", syncInitialsValue);
      initialsInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          submitLeaderboardEntry();
        }
      });
    }
    if (saveLeaderboardBtn) {
      saveLeaderboardBtn.addEventListener("click", submitLeaderboardEntry);
    }
    if (saveLeaderboardActionBtn) {
      saveLeaderboardActionBtn.addEventListener("click", submitLeaderboardEntry);
    }
  } else {
    currentChampionEntryId = null;
    setOutcomePresentation("gameover", "outcome-card--game outcome-card--gameover");
    els.outcomeContent.innerHTML = `
      <div class="game-modal-shell">
        ${outcomeHeroMarkup({
          badge: "END",
          eyebrow: "Season complete",
          title: "Season Over",
          detail: opponentName,
          summary: `The season ended in game ${state.round}. You finished at ${currentScore} points, ${Math.max(0, state.target - currentScore)} short of the target.`
        })}
        <section class="game-modal-band game-modal-band--single">
          ${outcomeMeterMarkup("Bracket progress", `Game ${state.round} / ${state.totalRounds}`, runCompletion, "A new season starts clean from game 1.", "muted")}
        </section>
        <section class="game-modal-section">
          ${outcomeSectionHeadMarkup("Final snapshot", "What this season reached", "A fresh season resets the bracket, but your read on the field carries forward.")}
          <div class="game-modal-scoreboard">
            ${outcomeStatMarkup("Reached game", `${state.round}`, "Last matchup played.", "muted")}
            ${outcomeStatMarkup("Final score", `${currentScore} PTS`, "Score at the finish.", "muted")}
            ${outcomeStatMarkup("Target", `${state.target} PTS`, "Needed in the last matchup.", "muted")}
            ${outcomeStatMarkup("Banked assets", `${state.bankedTurns} POSS / ${bankedVpTotal()} PTS`, "Unused rescue resources.", "neutral")}
          </div>
        </section>
        <div class="victory-actions game-modal-actions">
          <button id="outcomeRestartBtn" class="next-action" type="button">Start Another Season</button>
        </div>
      </div>
    `;
  }
  els.outcomeContent.querySelector("#outcomeRestartBtn").addEventListener("click", beginNewRunFlow);
}

function render() {
  els.supplyHeading.textContent = state.phase === "buy" ? `Available Adds • ${state.coins} momentum • ${state.buys} adds` : "Available Adds";
  els.handHeading.textContent = "Hand";
  renderTableStatusSummary();
  renderRoundRevealBar();
  renderTurnBanner();
  renderResourceBar();
  renderRunModule();
  renderProgressModules();
  renderPhaseModule();
  renderHandModeBar();
  renderMarket();
  renderHand();
  renderInPlayRow();
  renderRevealedRow();
  renderZones();
  renderLog();
  renderControls();
  renderOutcomeModal();
  animateUiChanges();
}

function startGame() {
  clearQaScenarioParam();
  currentChampionEntryId = null;
  selectedRescueHelperId = null;
  cancelRoundSetupLoading();
  state = reduceGame(state, {
    type: "START_GAME",
    seed: els.seedInput.value
  });
  saveCurrentRun();
  showWelcome(false);
  render();
}

function continueSavedGame() {
  const savedState = loadSavedRun();
  if (!savedState) {
    refreshWelcomeActions();
    return;
  }
  currentChampionEntryId = null;
  selectedRescueHelperId = null;
  cancelRoundSetupLoading();
  state = savedState;
  showWelcome(false);
  render();
}

function beginNewRunFlow() {
  clearQaScenarioParam();
  currentChampionEntryId = null;
  selectedRescueHelperId = null;
  cancelRoundSetupLoading();
  els.outcomeModal.hidden = true;
  els.seedInput.value = "";
  showWelcome(true);
}

els.advanceBtn.addEventListener("click", () => {
  if (!els.advanceBtn.disabled && state.phase === "buy" && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver) {
    scrollToTopSmooth();
  }
  dispatch({ type: "ADVANCE" });
});
els.turnBanner.addEventListener("click", () => {
  if (canTurnBannerAdvance()) {
    if (state.phase === "buy" && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver) {
      scrollToTopSmooth();
    }
    dispatch({ type: "ADVANCE" });
  }
});
els.restartBtn.addEventListener("click", beginNewRunFlow);
els.openGlossaryBtn.addEventListener("click", () => showGlossary(true));
els.closeGlossaryBtn.addEventListener("click", () => showGlossary(false));
els.closePlayerModalBtn.addEventListener("click", () => {
  els.playerModal.hidden = true;
});
els.continueGameBtn.addEventListener("click", continueSavedGame);
els.startGameBtn.addEventListener("click", startGame);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.glossaryModal.hidden) {
    showGlossary(false);
  }
});

renderGlossary();
renderQaQuickLinks();
showGlossary(false);
if (!maybeLoadQaScenario()) {
  showWelcome(true);
  render();
}

})();
