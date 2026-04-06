export const KINGDOM_COUNT = 10;

export const cardDefs = {
  copper: {
    id: "copper",
    name: "Copper",
    type: "treasure",
    cost: 0,
    treasure: 1,
    text: "+1 Coin"
  },
  silver: {
    id: "silver",
    name: "Silver",
    type: "treasure",
    cost: 3,
    treasure: 2,
    text: "+2 Coins"
  },
  gold: {
    id: "gold",
    name: "Gold",
    type: "treasure",
    cost: 6,
    treasure: 3,
    text: "+3 Coins"
  },
  estate: {
    id: "estate",
    name: "Estate",
    type: "victory",
    cost: 2,
    vp: 1,
    text: "1 VP"
  },
  duchy: {
    id: "duchy",
    name: "Duchy",
    type: "victory",
    cost: 5,
    vp: 3,
    text: "3 VP"
  },
  province: {
    id: "province",
    name: "Province",
    type: "victory",
    cost: 8,
    vp: 6,
    text: "6 VP"
  },
  gardens: {
    id: "gardens",
    name: "Gardens",
    type: "victory",
    cost: 4,
    text: "Worth 1 VP per 10 cards in your deck.",
    vpDynamic: "gardens"
  },
  chapel: {
    id: "chapel",
    name: "Chapel",
    type: "action",
    cost: 2,
    effect: { special: "chapel" },
    text: "Trash up to 4 cards from your hand."
  },
  cellar: {
    id: "cellar",
    name: "Cellar",
    type: "action",
    cost: 2,
    effect: { actions: 1, special: "cellar" },
    text: "+1 Action. Discard any number of cards, then draw that many."
  },
  harbinger: {
    id: "harbinger",
    name: "Harbinger",
    type: "action",
    cost: 3,
    effect: { cards: 1, actions: 1, special: "harbinger" },
    text: "+1 Card, +1 Action. Put a card from your discard pile onto your deck."
  },
  village: {
    id: "village",
    name: "Village",
    type: "action",
    cost: 3,
    effect: { cards: 1, actions: 2 },
    text: "+1 Card, +2 Actions"
  },
  smithy: {
    id: "smithy",
    name: "Smithy",
    type: "action",
    cost: 4,
    effect: { cards: 3 },
    text: "+3 Cards"
  },
  market: {
    id: "market",
    name: "Market",
    type: "action",
    cost: 5,
    effect: { cards: 1, actions: 1, buys: 1, coins: 1 },
    text: "+1 Card, +1 Action, +1 Buy, +1 Coin"
  },
  festival: {
    id: "festival",
    name: "Festival",
    type: "action",
    cost: 5,
    effect: { actions: 2, buys: 1, coins: 2 },
    text: "+2 Actions, +1 Buy, +2 Coins"
  },
  laboratory: {
    id: "laboratory",
    name: "Laboratory",
    type: "action",
    cost: 5,
    effect: { cards: 2, actions: 1 },
    text: "+2 Cards, +1 Action"
  },
  workshop: {
    id: "workshop",
    name: "Workshop",
    type: "action",
    cost: 3,
    effect: { special: "gainToTopDeckMaxCost", maxCost: 4 },
    text: "Gain a card costing up to 4 to the top of your deck."
  },
  remodel: {
    id: "remodel",
    name: "Remodel",
    type: "action",
    cost: 4,
    effect: { special: "remodel" },
    text: "Trash a card from your hand. Gain a card costing up to 2 more to discard."
  },
  conspirator: {
    id: "conspirator",
    name: "Conspirator",
    type: "action",
    cost: 4,
    effect: { coins: 2, special: "conspirator" },
    text: "+2 Coins. If you've played at least 2 Actions before this one this turn: +1 Card, +1 Action."
  },
  marketSquare: {
    id: "marketSquare",
    name: "Market Square",
    type: "action",
    cost: 3,
    effect: { cards: 1, actions: 1, coins: 1 },
    text: "+1 Card, +1 Action, +1 Coin"
  },
  councilRoom: {
    id: "councilRoom",
    name: "Council Room",
    type: "action",
    cost: 5,
    effect: { cards: 4, buys: 1 },
    text: "+4 Cards, +1 Buy"
  },
  forge: {
    id: "forge",
    name: "Forge",
    type: "action",
    cost: 5,
    effect: { cards: 1, coins: 3 },
    text: "+1 Card, +3 Coins"
  },
  mint: {
    id: "mint",
    name: "Mint",
    type: "action",
    cost: 4,
    effect: { coins: 3 },
    text: "+3 Coins"
  },
  countingHouse: {
    id: "countingHouse",
    name: "Counting House",
    type: "action",
    cost: 6,
    effect: { buys: 2, coins: 2 },
    text: "+2 Buys, +2 Coins"
  },
  planning: {
    id: "planning",
    name: "Planning",
    type: "action",
    cost: 3,
    effect: { actions: 2, coins: 1 },
    text: "+2 Actions, +1 Coin"
  },
  expansion: {
    id: "expansion",
    name: "Expansion",
    type: "action",
    cost: 5,
    effect: { special: "gainToTopDeckMaxCost", maxCost: 5 },
    text: "Gain a card costing up to 5 to the top of your deck."
  },
  rebrand: {
    id: "rebrand",
    name: "Rebrand",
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
    text: "+2 Cards, +2 Actions"
  },
  grandMarket: {
    id: "grandMarket",
    name: "Grand Market",
    type: "action",
    cost: 6,
    effect: { cards: 1, actions: 1, buys: 1, coins: 2 },
    text: "+1 Card, +1 Action, +1 Buy, +2 Coins"
  },
  vassal: {
    id: "vassal",
    name: "Vassal",
    type: "action",
    cost: 3,
    effect: { coins: 2, special: "vassal" },
    text: "+2 Coins. Reveal the top card of your deck. If it is an Action, you may play it; otherwise discard it."
  },
  moneylender: {
    id: "moneylender",
    name: "Moneylender",
    type: "action",
    cost: 4,
    effect: { special: "moneylender" },
    text: "You may trash a Copper from your hand for +3 Coins."
  },
  mine: {
    id: "mine",
    name: "Mine",
    type: "action",
    cost: 5,
    effect: { special: "mine" },
    text: "Trash a Treasure from your hand. Gain a Treasure costing up to 3 more to your hand."
  },
  library: {
    id: "library",
    name: "Library",
    type: "action",
    cost: 5,
    effect: { special: "library" },
    text: "Draw until you have 7 cards in hand, skipping Action cards you choose to set aside. Discard the set aside cards after."
  },
  steward: {
    id: "steward",
    name: "Steward",
    type: "action",
    cost: 3,
    effect: { special: "steward" },
    text: "Choose one: +2 Cards; or +2 Coins; or trash 2 cards from your hand."
  },
  pawn: {
    id: "pawn",
    name: "Pawn",
    type: "action",
    cost: 2,
    effect: { special: "pawn" },
    text: "Choose 2 different: +1 Card; +1 Action; +1 Buy; +1 Coin."
  },
  courtyard: {
    id: "courtyard",
    name: "Courtyard",
    type: "action",
    cost: 2,
    effect: { cards: 3, special: "courtyard" },
    text: "+3 Cards. Put a card from your hand onto your deck."
  },
  warehouse: {
    id: "warehouse",
    name: "Warehouse",
    type: "action",
    cost: 3,
    effect: { cards: 3, actions: 1, special: "warehouse" },
    text: "+3 Cards, +1 Action. Discard 3 cards."
  },
  lookout: {
    id: "lookout",
    name: "Lookout",
    type: "action",
    cost: 3,
    effect: { actions: 1, special: "lookout" },
    text: "+1 Action. Look at the top 3 cards of your deck. Trash one, discard one, and put the rest back."
  },
  sentry: {
    id: "sentry",
    name: "Sentry",
    type: "action",
    cost: 5,
    effect: { cards: 1, actions: 1, special: "sentry" },
    text: "+1 Card, +1 Action. Look at the top 2 cards of your deck. Choose for each: trash, discard, or keep."
  },
  nobles: {
    id: "nobles",
    name: "Nobles",
    type: "action",
    cost: 6,
    effect: { special: "nobles" },
    text: "Choose one: +3 Cards; or +2 Actions."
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
