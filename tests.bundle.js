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
    text: "Draw +1 card on turn 1 of every round."
  },
  practiceRhythm: {
    id: "practiceRhythm",
    name: "Practice Rhythm",
    cost: 5,
    text: "Every 5th turn starts with +1 Coin."
  },
  overtimeClinic: {
    id: "overtimeClinic",
    name: "Overtime Clinic",
    cost: 9,
    text: "Each round gets +2 extra turns."
  },
  scoutNotes: {
    id: "scoutNotes",
    name: "Scout Notes",
    cost: 7,
    text: "Your first buy each round costs 1 less."
  },
  supplyRunner: {
    id: "supplyRunner",
    name: "Supply Runner",
    cost: 8,
    text: "Start each round with a Silver in your discard pile."
  },
  comebackTape: {
    id: "comebackTape",
    name: "Comeback Tape",
    cost: 14,
    text: "Prevent one run-ending loss and replay that round. Consumed on use.",
    oneShot: true
  },
  extraSession: {
    id: "extraSession",
    name: "Extra Session",
    cost: 11,
    text: "The first round after you buy this gets +5 turns. Consumed on use.",
    oneShot: true
  }
};

const rescueHelperDefs = {
  restartRound: {
    id: "restartRound",
    name: "Restart This Round",
    cost: { vp: 6 },
    text: "Reset the current round to turn 1. Paid with banked VP.",
    effect: "restartRound"
  },
  addTurn: {
    id: "addTurn",
    name: "Add 1 Turn",
    cost: { turns: 1 },
    text: "Gain 1 extra turn immediately. Repeatable.",
    effect: "addTurns",
    turnsAdded: 1,
    repeatable: true
  },
  addFiveTurns: {
    id: "addFiveTurns",
    name: "Add 5 Turns",
    cost: { turns: 4 },
    text: "Gain 5 extra turns immediately for 4 banked turns.",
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
return { DEFAULT_LINEUP, playerDefs, helperDefs, rescueHelperDefs, opponentDefs, helperIds, rescueHelperIds, opponentIds };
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
        ? "Moneylender: trash a Copper from your hand for +3 Coins, or skip."
        : "Moneylender: no Copper in hand to trash."
    );
  }

  if (effect.special === "mine") {
    const hasTreasure = nextState.hand.some((id) => cardDefs[id].type === "treasure");
    if (!hasTreasure) {
      return addLog(nextState, "Mine found no Treasure to upgrade.");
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
      "Mine: choose a Treasure from your hand to trash, then gain a Treasure costing up to 3 more to your hand."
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
          { id: "coins", label: "+2 Coins" },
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
          { id: "actions", label: "+1 Action" },
          { id: "buys", label: "+1 Buy" },
          { id: "coins", label: "+1 Coin" }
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
          { id: "actions", label: "+2 Actions" }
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
const { helperDefs, rescueHelperDefs, helperIds, rescueHelperIds } = __mod_basketball;
const { applyCardEffect } = __mod_effects;
const { deriveWinConditions, normalizeSeed, seedToState, shuffleRandom, shuffleWithState } = __mod_random;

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

function deriveRoundOpponent(seed, round) {
  const opponentPool = [
    { name: "Boston Celtics", text: "A disciplined opponent that punishes slow starts and wasted turns." },
    { name: "Denver Nuggets", text: "A balanced team that rewards efficient scoring and steady hands." },
    { name: "Golden State Warriors", text: "A quick-strike offense that makes tempo feel precious." },
    { name: "Milwaukee Bucks", text: "A powerful matchup where clean deckbuilding matters more each round." },
    { name: "Miami Heat", text: "A gritty opponent that asks you to squeeze value from every turn." },
    { name: "New York Knicks", text: "A physical bracket test with little room for sloppy buys." },
    { name: "Oklahoma City Thunder", text: "A rising challenger that pressures you to build momentum early." },
    { name: "Los Angeles Lakers", text: "A high-profile matchup that gets tighter the longer the run goes." }
  ];
  const opponent = opponentPool[seedToState(`${seed}:round:${round}:opponent`) % opponentPool.length];
  return opponent;
}

function currentCardCost(state, cardId) {
  const baseCost = cardDefs[cardId].cost;
  if (state.helperState?.firstBuyDiscountAvailable && state.phase === "buy" && state.buysSpentThisTurn === 0) {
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
  const { maxTurns: baseTurns, target } = deriveWinConditions(round);
  const kingdom = buildCuratedKingdom(baseState.seed, round);
  const opponent = deriveRoundOpponent(baseState.seed, round);
  const supply = { ...baseSupply };

  kingdom.forEach((id) => {
    supply[id] = 10;
  });

  const extraTurnsFromHelpers = helperEntryCount(baseState, "overtimeClinic") * 2;
  const openingCoins = helperEntryCount(baseState, "benchSpark");
  const openingDraw = helperEntryCount(baseState, "tipoffScript");
  const startingDiscard = helperEntryCount(baseState, "supplyRunner") ? Array(helperEntryCount(baseState, "supplyRunner")).fill("silver") : [];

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
  return addLog(state, logMessage || `Round ${round} started. Reach ${target} VP within ${maxTurns} turns.`);
}

function createBaseState(seedInput = "") {
  const seed = normalizeSeed(seedInput);
  return {
    seed,
    round: 1,
    totalRounds: 30,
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
    actionsPlayed: 0,
    pending: null,
    buysSpentThisTurn: 0,
    bankedTurns: 0,
    bankedVp: 0,
    stash: [],
    ownedHelpers: [],
    reward: null,
    lossShop: null,
    roundPreview: null,
    helperState: helperRoundState({ ownedHelpers: [] })
  };
}

function createInitialState(seedInput = "") {
  const baseState = createBaseState(seedInput);
  return createRoundState(baseState, 1, "Tournament run started.");
}

function applyTurnStartEffects(state) {
  let nextState = state;
  if (hasActiveHelper(nextState, "practiceRhythm") && nextState.turn % 5 === 0) {
    nextState = addLog(
      {
        ...nextState,
        coins: nextState.coins + 1
      },
      "Practice Rhythm added +1 Coin on the 5th hand cadence."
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
    `Tournament run ended on round ${state.round}.`
  );
}

function handleRoundLoss(state) {
  if (hasActiveHelper(state, "comebackTape")) {
    const restarted = consumeHelper(state, "comebackTape");
    return createRoundState(
      addLog(restarted, "Comeback Tape prevented elimination. Replay the round."),
      restarted.round,
      `Round ${restarted.round} replayed after a saved loss.`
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
      "Out of turns before reaching the VP goal. Spend banked assets to stay alive, or end the run."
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
      `Championship secured with ${scoreGame(updatedState)} VP.`
    );
  }

  const alreadyLogged = previousState?.reward;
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

  return alreadyLogged
    ? rewardState
    : addLog(
        rewardState,
        `Round ${updatedState.round} won with ${scoreGame(updatedState)} VP. Banked ${bankGainTurns} turn${bankGainTurns === 1 ? "" : "s"} and ${bankGainVp} VP.`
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
    actions: "+1 Action",
    buys: "+1 Buy",
    coins: "+1 Coin"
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
        state.pending.noCopper ? "Moneylender had no Copper to trash." : "Moneylender skipped."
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
      "Moneylender trashed Copper for +3 Coins."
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
      return addLog({ ...nextState, pending: null }, "Mine found no Treasure gain target.");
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
      `Trashed ${cardDefs[trashedId].name}. Gain a Treasure costing up to ${maxCost} to your hand for Mine.`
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
    return `${sourceName}: gain a supply card costing up to ${state.pending.maxCost} ${destination}.`;
  }
  if (state.pending.type === "trashAny") {
    return `${sourceName}: select up to ${state.pending.remaining} cards in your hand to trash, then confirm or done.`;
  }
  if (state.pending.type === "discardForDraw") {
    return `${sourceName}: select any number of cards in your hand to discard, then confirm or done.`;
  }
  if (state.pending.type === "moneylender") {
    return state.pending.noCopper
      ? `${sourceName}: no Copper is in your hand, so there is nothing to trash. Skip to continue.`
      : `${sourceName}: select a Copper to trash for +3 Coins, then confirm or skip.`;
  }
  if (state.pending.type === "mineTrash") {
    return `${sourceName}: select a Treasure in your hand to trash, then confirm to gain a Treasure to hand.`;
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
      ? "Round won. Choose a stash card from your final hand or buy one helper."
      : "Round won. No stashable card is available, so buy one helper if you can afford it.";
  }
  if (state.lossShop) {
    return "You ran out of turns. Spend banked assets to stay alive, or end the run.";
  }
  if (state.roundPreview) {
    return "Review the round preview, then begin when ready.";
  }
  if (state.pending) {
    return pendingPrompt(state);
  }
  if (state.gameOver) {
    return state.runResult === "champion" ? "Tournament complete. Start a new run when ready." : "Run over. Start a new run when ready.";
  }
  if (state.phase === "action") {
    const hasActionInHand = state.hand.some((id) => cardDefs[id].type === "action");
    if (state.actions <= 0) {
      return "You have no Actions left. Advance to Buy phase.";
    }
    if (!hasActionInHand) {
      return "You have no Action cards to play. Advance to Buy phase.";
    }
    return "Play an Action card, or advance to Buy phase.";
  }
  if (state.buys <= 0) {
    return "You have used all your Buys. Proceed to next turn.";
  }
  const canAffordAny = marketIds(state).some((id) => (state.supply[id] || 0) > 0 && currentCardCost(state, id) <= state.coins);
  if (!canAffordAny) {
    return "You cannot afford any Supply cards. Proceed to next turn.";
  }
  return "Buy a card from Supply or advance to next turn.";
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
    `Round ${state.round + 1} started. Reach ${deriveWinConditions(state.round + 1).target} VP within ${deriveWinConditions(state.round + 1).maxTurns} turns.`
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
    `Bought helper ${helper.name} for ${helper.cost} banked turn${helper.cost === 1 ? "" : "s"}.`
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

  return applyTurnStartEffects(drawMany(addLog(reset, "Overtime begins."), 5));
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
      `${helper.name} restarted round ${spentState.round}.`
    );
  }

  if (helper.effect === "addTurns") {
    const updatedState = {
      ...spentState,
      maxTurns: spentState.maxTurns + helper.turnsAdded
    };
    const extraTurnLabel = helper.turnsAdded === 1 ? "1 extra turn" : `${helper.turnsAdded} extra turns`;
    return addLog(
      {
        ...updatedState,
        lossShop: {
          helperShop: availableRescueHelpers(updatedState),
          canContinue: updatedState.maxTurns > updatedState.turn
        }
      },
      `${helper.name} added ${extraTurnLabel}. Turn budget is now ${updatedState.turn}/${updatedState.maxTurns}.`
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
        nextState = addLog(autoPlayTreasures({ ...state, phase: "buy" }), "Entered buy phase. Treasures auto-played.");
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

const { helperDefs } = __mod_basketball;
const { createInitialState, reduceGame, scoreGame, stashableCardIndices } = __mod_reducer;
const { deriveWinConditions } = __mod_random;

const resultsEl = document.getElementById("results");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function withState(overrides) {
  return {
    ...createInitialState("test-seed"),
    roundPreview: null,
    ...overrides
  };
}

const tests = [
  {
    name: "Round one starts at 25 VP within 25 turns",
    run() {
      const state = createInitialState("test-seed");
      assert(state.round === 1, "Expected first round.");
      assert(state.target === 25, "Expected 25 VP target.");
      assert(state.maxTurns === 25, "Expected 25 turn cap.");
      assert(Boolean(state.roundPreview), "Expected a round preview before play begins.");
    }
  },
  {
    name: "Difficulty scaling raises VP faster than turns fall",
    run() {
      const first = deriveWinConditions(1);
      const tenth = deriveWinConditions(10);
      const thirtieth = deriveWinConditions(30);
      assert(first.target === 25 && first.maxTurns === 25, "Expected baseline round values.");
      assert(tenth.target > first.target, "Expected VP target growth.");
      assert(thirtieth.target - first.target > first.maxTurns - thirtieth.maxTurns, "Expected VP to scale faster than turns.");
    }
  },
  {
    name: "Gardens scoring uses total deck size",
    run() {
      const state = withState({
        deck: ["gardens", "estate", "estate", "estate", "copper", "copper", "copper", "copper", "copper", "copper"],
        discard: [],
        hand: [],
        inPlay: []
      });
      assert(scoreGame(state) === 4, "Expected 4 VP from Gardens plus 3 Estates.");
    }
  },
  {
    name: "Curated kingdom still builds ten-card supply",
    run() {
      const state = createInitialState("curated-seed");
      assert(state.kingdom.length === 10, "Expected ten kingdom cards.");
      assert(new Set(state.kingdom).size === 10, "Expected kingdom cards to be unique.");
    }
  },
  {
    name: "Winning a round opens reward state and banks unused turns",
    run() {
      const state = withState({
        target: 6,
        maxTurns: 25,
        turn: 3,
        phase: "buy",
        coins: 8,
        buys: 1,
        discard: [],
        hand: [],
        inPlay: [],
        deck: []
      });
      const next = reduceGame(state, { type: "CLICK_MARKET", cardId: "province" });
      assert(Boolean(next.reward), "Expected reward screen after hitting target.");
      assert(next.bankedTurns === 22, "Expected unused turns to bank.");
      assert(next.reward.bankGain.turns === 22, "Expected turn bank gain in reward summary.");
    }
  },
  {
    name: "Winning above target banks excess VP",
    run() {
      const state = withState({
        target: 6,
        maxTurns: 25,
        turn: 4,
        phase: "buy",
        coins: 8,
        buys: 1,
        discard: ["estate"],
        hand: ["estate"],
        inPlay: [],
        deck: []
      });
      const next = reduceGame(state, { type: "CLICK_MARKET", cardId: "province" });
      assert(next.bankedVp === 2, "Expected VP above the target to bank.");
      assert(next.reward.bankGain.vp === 2, "Expected reward summary to show VP bank gain.");
    }
  },
  {
    name: "Hand and in-play non-VP cards are stashable unless gained this turn",
    run() {
      const state = withState({
        reward: { helperShop: ["benchSpark"], bankGain: { turns: 0, vp: 0 } },
        hand: ["smithy", "estate", "gold"],
        handSources: ["starter", "starter", "gained"],
        inPlay: ["market"],
        inPlaySources: ["starter"]
      });
      const stashable = stashableCardIndices(state);
      const eligible = stashable.filter((entry) => entry.stashable);
      assert(eligible.length === 2, "Expected one hand card and one in-play card to be stashable.");
      assert(eligible.some((entry) => entry.zone === "hand" && entry.index === 0), "Expected Smithy in hand to be stashable.");
      assert(eligible.some((entry) => entry.zone === "inPlay" && entry.index === 0), "Expected Market in play to be stashable.");
    }
  },
  {
    name: "Stashing advances to next round and preserves card",
    run() {
      const state = withState({
        reward: { helperShop: ["benchSpark"], bankGain: { turns: 2, vp: 0 } },
        hand: ["smithy"],
        handSources: ["starter"],
        inPlay: ["silver"],
        inPlaySources: ["starter"],
        stash: [],
        round: 1
      });
      const next = reduceGame(state, { type: "CHOOSE_STASH_REWARD", zone: "inPlay", index: 0 });
      assert(next.round === 2, "Expected next round after stash.");
      assert(next.stash.includes("silver"), "Expected chosen in-play card to persist.");
      assert(next.reward === null, "Expected reward state to clear.");
    }
  },
  {
    name: "Trashing a stashed card removes it from future rounds",
    run() {
      const state = withState({
        stash: ["smithy"],
        hand: ["chapel", "smithy"],
        handSources: ["starter", "stash"],
        actions: 1,
        pending: null
      });
      const afterPlay = reduceGame(state, { type: "CLICK_HAND", index: 0 });
      const selected = reduceGame(afterPlay, { type: "TOGGLE_PENDING_SELECTION", index: 0 });
      const afterTrash = reduceGame(selected, { type: "CONFIRM_PENDING_SELECTION" });
      assert(!afterTrash.stash.includes("smithy"), "Expected trashed stash card to be removed from stash.");
    }
  },
  {
    name: "Buying a helper spends bank and advances to next round",
    run() {
      const helperId = "benchSpark";
      const state = withState({
        reward: { helperShop: [helperId], bankGain: { turns: 3, vp: 0 } },
        bankedTurns: helperDefs[helperId].cost,
        round: 2
      });
      const next = reduceGame(state, { type: "BUY_HELPER_REWARD", helperId });
      assert(next.round === 3, "Expected next round after helper purchase.");
      assert(next.bankedTurns === 0, "Expected helper purchase to spend bank.");
      assert(next.ownedHelpers.some((entry) => entry.id === helperId), "Expected helper to be owned.");
    }
  },
  {
    name: "Scout Notes discounts the first buy each round",
    run() {
      const state = withState({
        phase: "buy",
        buys: 1,
        coins: 2,
        ownedHelpers: [{ id: "scoutNotes", consumed: false, pendingActivation: false }],
        helperState: { firstBuyDiscountAvailable: true }
      });
      const next = reduceGame(state, { type: "CLICK_MARKET", cardId: "silver" });
      assert(next.discard.includes("silver"), "Expected discounted silver purchase.");
      assert(next.coins === 0, "Expected discount to reduce cost by 1.");
    }
  },
  {
    name: "Comeback Tape prevents one run-ending loss",
    run() {
      const state = withState({
        ownedHelpers: [{ id: "comebackTape", consumed: false, pendingActivation: false }],
        turn: 25,
        maxTurns: 25,
        target: 999,
        hand: [],
        handSources: [],
        inPlay: [],
        discard: [],
        deck: []
      });
      const next = reduceGame({ ...state, phase: "buy" }, { type: "ADVANCE" });
      assert(next.gameOver === false, "Expected loss prevention to keep run alive.");
      assert(next.round === state.round, "Expected same round to replay.");
      assert(next.ownedHelpers.some((entry) => entry.id === "comebackTape" && entry.consumed), "Expected helper to be consumed.");
    }
  },
  {
    name: "Running out of turns opens rescue bank shop when affordable",
    run() {
      const state = withState({
        bankedTurns: 4,
        bankedVp: 6,
        turn: 25,
        maxTurns: 25,
        target: 999,
        phase: "buy",
        hand: [],
        handSources: [],
        inPlay: [],
        discard: [],
        deck: []
      });
      const next = reduceGame(state, { type: "ADVANCE" });
      assert(Boolean(next.lossShop), "Expected overtime rescue shop.");
      assert(next.lossShop.helperShop.includes("restartRound"), "Expected round restart to be offered.");
      assert(next.lossShop.helperShop.includes("addFiveTurns"), "Expected bulk turns to be offered.");
    }
  },
  {
    name: "Buying restart round rescue spends banked VP and replays round",
    run() {
      const state = withState({
        round: 4,
        bankedTurns: 0,
        bankedVp: rescueHelperDefs.restartRound.cost.vp,
        lossShop: { helperShop: ["restartRound"] },
        turn: 25,
        maxTurns: 25,
        target: 999,
        phase: "buy",
        hand: [],
        handSources: [],
        inPlay: [],
        discard: [],
        deck: []
      });
      const next = reduceGame(state, { type: "BUY_RESCUE_HELPER", helperId: "restartRound" });
      assert(next.round === 4, "Expected same round after restart.");
      assert(next.turn === 1, "Expected restarted round to begin at turn 1.");
      assert(next.bankedVp === 0, "Expected VP bank to pay for round restart.");
      assert(Boolean(next.roundPreview), "Expected scouting preview after restart.");
    }
  },
  {
    name: "Buying overtime turns resumes play on a new turn",
    run() {
      const state = withState({
        bankedTurns: rescueHelperDefs.addTurn.cost.turns,
        bankedVp: 0,
        lossShop: { helperShop: ["addTurn"], canContinue: false },
        turn: 25,
        maxTurns: 25,
        target: 999,
        phase: "buy",
        hand: [],
        handSources: [],
        inPlay: [],
        discard: [],
        deck: []
      });
      const purchased = reduceGame(state, { type: "BUY_RESCUE_HELPER", helperId: "addTurn" });
      assert(Boolean(purchased.lossShop), "Expected rescue shop to stay open for stacked purchases.");
      assert(purchased.maxTurns === 26, "Expected max turns to grow.");
      assert(purchased.lossShop.canContinue === true, "Expected overtime to become continueable.");
      assert(purchased.bankedTurns === 0, "Expected turn bank to pay for overtime.");
      const next = reduceGame(purchased, { type: "CONTINUE_FROM_LOSS_SHOP" });
      assert(next.lossShop === null, "Expected rescue shop to close after continuing.");
      assert(next.turn === 26, "Expected a fresh overtime turn to begin.");
      assert(next.hand.length === 5, "Expected a new hand for overtime.");
    }
  }
];

function run() {
  const lines = [];
  let failures = 0;

  for (const test of tests) {
    try {
      test.run();
      lines.push(`<li class="pass">PASS: ${test.name}</li>`);
    } catch (error) {
      failures += 1;
      lines.push(`<li class="fail">FAIL: ${test.name}<br><small>${error.message}</small></li>`);
    }
  }

  resultsEl.innerHTML = `
    <p><strong>${tests.length - failures}</strong> passed, <strong>${failures}</strong> failed.</p>
    <ul>${lines.join("")}</ul>
  `;
}

run();

})();
