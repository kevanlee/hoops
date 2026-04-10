export const DEFAULT_LINEUP = [];

export const playerDefs = {};

export const authoredRoundDefs = [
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

export const helperDefs = {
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

export const rescueHelperDefs = {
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

export const opponentDefs = {};

export function helperIds() {
  return Object.keys(helperDefs);
}

export function rescueHelperIds() {
  return Object.keys(rescueHelperDefs);
}

export function opponentIds() {
  return [];
}
