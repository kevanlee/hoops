export const KINGDOM_COUNT = 10;

export const cardDefs = {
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

export const kingdomPool = [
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

export const kingdomBuckets = {
  economy: ["cellar", "harbinger", "moneylender", "mint", "marketSquare", "forge", "planning"],
  draw: ["village", "smithy", "laboratory", "councilRoom", "courtyard", "warehouse", "engineRoom", "market"],
  trash: ["chapel", "remodel", "rebrand", "steward", "lookout", "mine"],
  payload: ["festival", "grandMarket", "countingHouse", "conspirator", "nobles", "gardens"],
  gain: ["workshop", "expansion", "harbinger", "rebrand"],
  utility: ["library", "pawn", "vassal", "sentry", "market", "planning"],
  wildcard: [...kingdomPool]
};

export const baseSupply = {
  copper: 60,
  silver: 40,
  gold: 30,
  estate: 12,
  duchy: 12,
  province: 12
};

export const STARTING_DECK = [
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
