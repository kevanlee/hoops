import { KINGDOM_COUNT, STARTING_DECK, baseSupply, cardDefs, kingdomBuckets, kingdomPool } from "./cards.js";
import { authoredRoundDefs, helperDefs, helperIds, rescueHelperDefs, rescueHelperIds } from "./basketball.js";
import { applyCardEffect } from "./effects.js";
import { deriveWinConditions, normalizeSeed, seedToState, shuffleRandom, shuffleWithState } from "./random.js";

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

export function allCards(state) {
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

export function scoreGame(state) {
  const cards = allCards(state);
  const totalCardsCount = cards.length;
  return cards.reduce((sum, id) => sum + (cardDefs[id].vp || 0) + dynamicVp(id, totalCardsCount), 0);
}

export function marketIds(state) {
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

export function createInitialState(seedInput = "") {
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
    `Heatcheck set aside ${aside.length} Play card${aside.length === 1 ? "" : "s"}.`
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
    `${cardDefs[state.pending.sourceCardId]?.name || "Play"} added ${cardDefs[cardId].name} to ${destination}.`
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

export function pendingPrompt(state) {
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

export function playerMessage(state) {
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

export function canBuy(state, cardId) {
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
    `Stashed ${cardDefs[cardId].name} for future matchups.`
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

export function reduceGame(state, action) {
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
      return state.roundPreview ? addLog({ ...state, roundPreview: null }, `Game ${state.round} tips off.`) : state;
    default:
      return state;
  }

  return applyRoundWinState(nextState, state);
}

export function stashableCardIndices(state) {
  return eligibleStashCards(state);
}

export function helperInventorySummary(state) {
  return helperInventoryLabel(state);
}
