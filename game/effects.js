import { cardDefs } from "./cards.js";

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

export function applyCardEffect(state, card, helpers) {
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
