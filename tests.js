import { helperDefs, rescueHelperDefs } from "./game/basketball.js";
import { createInitialState, reduceGame, scoreGame, stashableCardIndices } from "./game/reducer.js";
import { deriveWinConditions } from "./game/random.js";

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
