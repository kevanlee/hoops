import { cardDefs } from "./game/cards.js";
import { authoredRoundDefs, helperDefs, rescueHelperDefs } from "./game/basketball.js";
import {
  allCards,
  canBuy,
  createInitialState,
  marketIds,
  pendingPrompt,
  reduceGame,
  scoreGame,
  stashableCardIndices
} from "./game/reducer.js";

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
const HAND_DEAL_DURATION_MS = 340;
const HAND_DEAL_STAGGER_MS = 52;
const HAND_DEAL_SETTLE_MS = 120;

let state = createInitialState("");
let lastFocused = null;
let previousRenderSnapshot = null;
let handDealTimeout = null;
let isHandDealing = false;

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
    // Ignore persistence failures and keep the run playable.
  }
}

function continueNoteText(savedState) {
  const opponentName = savedState.opponent?.name || savedState.roundPreview?.opponent?.name || "Saved matchup";
  const runStatus = savedState.gameOver
    ? savedState.runResult === "champion"
      ? "Tournament complete"
      : "Run ended"
    : savedState.roundPreview
      ? "Ready to tip off"
      : "Mid-round";
  return `${opponentName} • Round ${savedState.round}/${savedState.totalRounds} • Seed ${savedState.seed} • ${runStatus}`;
}

function refreshWelcomeActions() {
  const savedState = loadSavedRun();
  const hasSavedRun = Boolean(savedState);
  els.continueGameBtn.hidden = !hasSavedRun;
  els.continueGameBtn.disabled = !hasSavedRun;
  els.continueGameNote.hidden = !hasSavedRun;
  els.continueGameNote.textContent = hasSavedRun ? continueNoteText(savedState) : "";
}

function tournamentTimelineMarkup(currentRound, totalRounds, mode = "preview", footerText = "") {
  const checkpoints = [1, 5, 10, 15, 20, 25, totalRounds];
  const uniqueCheckpoints = [...new Set(checkpoints)].filter((round) => round >= 1 && round <= totalRounds);
  const progressPercent = totalRounds > 1 ? ((currentRound - 1) / (totalRounds - 1)) * 100 : 100;

  return `
    <section class="timeline-panel ${mode === "reward" ? "timeline-panel-compact" : ""}">
      <div class="timeline-copy">
        <strong>Tourney progress</strong>
        <span>Round ${currentRound} of ${totalRounds}</span>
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

function dispatch(action) {
  state = reduceGame(state, action);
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
    action: "Action",
    treasure: "Treasure",
    victory: "Victory"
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
      name: `Wildcard Round ${roundNumber}`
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
  return `R${roundNumber}`;
}

function mascotBadgeMarkup(roundNumber, visualState) {
  const roundConfig = roundConfigAt(roundNumber);
  const art = roundConfig ? teamArt(roundConfig.name) : null;
  if (visualState === "current" || visualState === "current-preview") {
    return `<img class="round-mascot-image round-mascot-image-outline" src="${ROUND_REVEAL_OUTLINE}" alt="Current round plush outline">`;
  }
  if (visualState === "complete") {
    return `<img class="round-mascot-image round-mascot-image-earned" src="${art?.plush || DEFAULT_ROUND_REVEAL_PLUSH}" alt="${escapeHtml(roundConfig?.name || `Round ${roundNumber}`)} plush mascot">`;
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
    .replace(/(\+\d+\s(?:Cards?|Actions?|Buys?|Coins?|Coin))/g, '<strong class="card-callout">$1</strong>')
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
    pieces.push(`${cost.turns} turn${cost.turns === 1 ? "" : "s"}`);
  }
  if (cost.vp) {
    pieces.push(`${cost.vp} VP`);
  }
  return pieces.join(" + ") || "Free";
}

function choiceLabel(optionId) {
  return {
    cards: "+1 Card",
    actions: "+1 Action",
    buys: "+1 Buy",
    coins: "+1 Coin"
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
      title: state.pending.noCopper ? `${sourceName} • No Copper available` : `${sourceName} • Select a Copper to trash for +3 Coins`,
      status: state.pending.noCopper ? "Nothing to trash. Skip to continue." : selectedCount ? "Copper selected" : "No Copper selected",
      tag: "Trash",
      confirmLabel: "Trash Copper",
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
            ? `${sourceName} • Select a Treasure to trash`
            : `${sourceName} • Select a card to topdeck`,
      status: selectedCount ? "1 selected" : "Choose 1 card",
      tag: state.pending.type === "topdeckFromHand" ? "Topdeck" : "Trash",
      confirmLabel:
        state.pending.type === "topdeckFromHand"
          ? "Topdeck Selected"
          : state.pending.type === "mineTrash"
            ? "Trash Treasure"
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
  const sourceName = cardDefs[state.pending.sourceCardId]?.name || "Current Action";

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
      title: `${sourceName} • Gain a card from Supply`,
      status: `Choose a Supply card costing up to ${state.pending.maxCost} to gain to ${destination}.`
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
  const roundsLeft = Math.max(0, state.totalRounds - state.round);
  const roundProgress = state.totalRounds ? Math.min(100, Math.max(0, (state.round / state.totalRounds) * 100)) : 0;
  const currentOpponent = state.opponent?.name || state.roundPreview?.opponent?.name || "Upcoming matchup";
  const progressStatus = state.reward
    ? "Round won"
    : state.lossShop
      ? "Overtime bank"
    : state.roundPreview
      ? "Preview ready"
      : state.gameOver
        ? state.runResult === "champion"
          ? "Champion"
          : "Run over"
        : "Round in progress";
  els.runModule.innerHTML = `
    <div class="round-progress-row run-progress-row" aria-label="Tournament progress">
      <div class="round-progress-copy">
        <strong>Tournament Progress</strong>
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
  const currentOpponentText = state.opponent?.text || state.roundPreview?.opponent?.text || "Fresh deck each round, 15 rounds per run with seeded bosses and wildcard matchups, and no between-round powerups for now.";
  const turnsProgress = state.maxTurns ? Math.min(100, Math.max(0, (state.turn / state.maxTurns) * 100)) : 0;
  const vpProgress = state.target ? Math.min(100, Math.max(0, (scoreGame(state) / state.target) * 100)) : 0;
  const progressStatus = state.reward
    ? "Round won"
    : state.lossShop
      ? "Overtime bank"
    : state.roundPreview
      ? "Preview ready"
      : state.gameOver
        ? state.runResult === "champion"
          ? "Champion"
          : "Run over"
        : "Round in progress";
  els.activeTeamSummary.innerHTML = `
    <span class="team-strip-chip team-strip-chip-team">
      ${teamLogoBadgeMarkup(currentOpponent, { shellClass: "team-strip-chip-logo", imageClass: "team-strip-chip-logo-image", placeholderClass: "team-strip-chip-logo-fallback" })}
      <span>${escapeHtml(currentOpponent)}</span>
    </span>
    <span class="team-strip-chip">${progressStatus}</span>
  `;
  els.teamMiniRow.innerHTML = `
    <div class="progress-pill-row">
      <div class="progress-pill">
        <div class="progress-pill-fill" style="width: ${turnsProgress}%;"></div>
        <span class="progress-pill-label">Turns ${state.turn}/${state.maxTurns}</span>
      </div>
      <div class="progress-pill">
        <div class="progress-pill-fill" style="width: ${vpProgress}%;"></div>
        <span class="progress-pill-label">VP ${scoreGame(state)}/${state.target}</span>
      </div>
    </div>
  `;
  els.turnTriggerSummary.innerHTML = "";
  els.headerDescription.textContent = currentOpponentText;
  els.headerTeamLogo.innerHTML = teamLogoBadgeMarkup(currentOpponent, {
    shellClass: "header-team-logo-badge",
    imageClass: "header-team-logo-image",
    placeholderClass: "header-team-logo-fallback"
  });
  els.teamLineup.innerHTML = `
    <p class="team-strip-summary"><strong>Bank:</strong> ${state.bankedTurns} turns, ${bankedVpTotal()} VP</p>
  `;
  els.teamSupport.innerHTML = `
    <p class="team-strip-summary"><strong>Helpers:</strong> ${
      state.ownedHelpers.filter((entry) => !entry.consumed).map((entry) => helperDefs[entry.id]?.name).filter(Boolean).join(", ") || "None"
    }</p>
  `;
}

function renderTableStatusSummary() {
  const currentOpponent = state.opponent?.name || state.roundPreview?.opponent?.name || "Upcoming matchup";
  const statusLabel = state.reward
    ? "Reward"
    : state.lossShop
      ? "Overtime"
    : state.roundPreview
      ? "Preview"
      : state.gameOver
        ? state.runResult === "champion"
          ? "Champion"
          : "Run Over"
        : state.phase === "buy"
          ? "Buy Phase"
          : "Action Phase";

  els.headerTitle.textContent = currentOpponent;
  els.tableStatusMeta.innerHTML = `
    <span class="table-status-chip table-status-chip-team">
      ${teamLogoBadgeMarkup(currentOpponent, { shellClass: "table-status-chip-logo", imageClass: "table-status-chip-logo-image", placeholderClass: "table-status-chip-logo-fallback" })}
      <span>${escapeHtml(currentOpponent)}</span>
    </span>
    <span class="table-status-chip">R${state.round}/${state.totalRounds}</span>
    ${state.reward || state.lossShop || state.roundPreview || state.gameOver ? `<span class="table-status-chip table-status-chip-primary">${statusLabel}</span>` : ""}
    <span class="table-status-chip">${state.reward || state.lossShop || state.roundPreview || state.gameOver ? `T${state.turn}/${state.maxTurns}` : `VP ${scoreGame(state)}/${state.target}`}</span>
    <span class="table-status-chip table-status-chip-subtle">T${state.turn}/${state.maxTurns}</span>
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
    const ariaLabel = escapeHtml(`Round ${roundNumber}, ${statusLabel}, ${roundConfig?.name || "Unknown matchup"}`);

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
  if (state.roundPreview) {
    return {
      phase: "Scouting Report",
      title: "Review the matchup",
      detail: "Check the win condition and kingdom cards, then begin the round.",
      mode: "modal"
    };
  }
  if (state.reward) {
    return {
      phase: "Reward",
      title: "Choose your reward",
      detail: "Stash one eligible card or spend banked turns on a helper.",
      mode: "modal"
    };
  }
  if (state.lossShop) {
    return {
      phase: "Overtime Bank",
      title: "Spend bank or concede",
      detail: "You ran out of turns before hitting the VP target.",
      mode: "modal"
    };
  }
  if (state.gameOver) {
    return {
      phase: "Run Complete",
      title: state.runResult === "champion" ? "Start a new run when ready" : "Try another run",
      detail: state.runResult === "champion" ? "You cleared the full tournament." : "This run is over.",
      mode: "modal"
    };
  }
  if (state.pending) {
    const meta = actionBarMeta();
    if (meta?.kind === "selection") {
      return {
        phase: "Resolve Card",
        title: meta.confirmDisabled ? "Make your selection" : meta.confirmLabel,
        detail: meta.status,
        mode: "pending"
      };
    }
    if (meta?.kind === "options") {
      return {
        phase: "Resolve Card",
        title: "Choose an option",
        detail: meta.title,
        mode: "pending"
      };
    }
    if (meta?.kind === "message") {
      return {
        phase: "Resolve Card",
        title: meta.title.includes("•") ? meta.title.split("•")[1].trim() : "Finish the card effect",
        detail: meta.status,
        mode: "pending"
      };
    }
    return {
      phase: "Resolve Card",
      title: "Finish the current effect",
      detail: pendingPrompt(state),
      mode: "pending"
    };
  }

  if (state.phase === "action") {
    if (state.actions <= 0) {
      return {
        phase: "Action Phase",
        title: "Go to Buy Phase",
        detail: "You are out of Actions, so your next step is to spend coins.",
        mode: "advance"
      };
    }
    if (!hasActionCardInHand()) {
      return {
        phase: "Action Phase",
        title: "Go to Buy Phase",
        detail: "No Action cards are playable right now.",
        mode: "advance"
      };
    }
    return {
      phase: "Action Phase",
      title: "Play a card",
      detail: "Tap a highlighted Action card in your hand, or move to Buy Phase when ready.",
      mode: "play"
    };
  }

  if (state.buys <= 0) {
    return {
      phase: "Cleanup",
      title: "End turn",
      detail: "You have used all of your Buys this turn.",
      mode: "advance"
    };
  }
  if (!hasAffordableSupplyCard()) {
    return {
      phase: "Cleanup",
      title: "End turn",
      detail: "Nothing in Supply is affordable right now.",
      mode: "advance"
    };
  }
  return {
    phase: "Buy Phase",
    title: "Buy a card",
    detail: "Tap a highlighted Supply card to gain it, or end your turn when finished.",
    mode: "buy"
  };
}

function canTurnBannerAdvance() {
  return currentTurnGuidance().mode === "advance" && !isHandDealing && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver;
}

function renderTurnBanner() {
  const guidance = currentTurnGuidance();
  const showingDealStatus = isHandDealing && !state.pending && !state.reward && !state.lossShop && !state.roundPreview && !state.gameOver;
  const actionable = !showingDealStatus && canTurnBannerAdvance();
  els.turnBanner.disabled = !actionable;
  els.turnBanner.dataset.mode = showingDealStatus ? "drawing" : guidance.mode;
  els.turnBanner.classList.toggle("turn-banner-actionable", actionable);
  els.turnBanner.innerHTML = `
    <strong>${showingDealStatus ? "Drawing..." : guidance.title}</strong>
  `;
  els.turnBannerDetail.innerHTML = `
    <span class="turn-banner-status-row">
      <span class="turn-detail-chip">Currently</span>
      <span class="turn-detail-chip turn-detail-chip-phase">${escapeHtml(showingDealStatus ? "Drawing..." : guidance.phase)}</span>
    </span>
    <span class="turn-banner-status-copy">${escapeHtml(showingDealStatus ? "Your new hand is falling into place." : guidance.detail)}</span>
  `;
}

function renderResourceBar() {
  const resources = [
    { key: "actions", label: "Actions", value: state.actions },
    { key: "coins", label: "Coins", value: state.coins },
    { key: "buys", label: "Buys", value: state.buys },
    { key: "turn", label: "Turn", value: `${state.turn}/${state.maxTurns}` }
  ];
  els.resourceBar.innerHTML = resources
    .map(
      (resource) => `
        <div class="resource-pill" data-resource="${resource.key}">
          <span>${resource.label}</span>
          <strong>${resource.value}</strong>
        </div>
      `
    )
    .join("");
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
      <div class="phase-step ${classes[0]}">Play Cards</div>
      <div class="phase-step ${classes[1]}">Buy Cards</div>
      <div class="phase-step ${classes[2]}">End Turn</div>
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
      `${isEmpty ? '<span class="supply-badge">Empty</span><br>' : ""}<small class="card-supply">Supply: ${count}</small>`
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
  els.hand.innerHTML = "";
  els.handDeckPile.innerHTML = `<span>Deck</span><strong>${state.deck.length}</strong>`;
  els.handDiscardPile.innerHTML = `<span>Discard</span><strong>${state.discard.length}</strong>`;
  const handMeta = handSelectionMeta();
  const stashable = new Set(
    stashableCardIndices(state)
      .filter((entry) => entry.zone === "hand" && entry.stashable)
      .map((entry) => entry.index)
  );

  state.hand.forEach((id, index) => {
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
    if (state.reward && stashable.has(index)) {
      badges.push('<span class="selection-tag">Stashable</span>');
    }
    if (state.reward && state.handSources[index] === "gained") {
      badges.push('<span class="selection-tag">No Stash</span>');
    }

    btn.innerHTML = cardMarkup(card, badges.join(""));
    els.hand.appendChild(btn);
  });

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
    ? "ROUND WON"
    : state.lossShop
      ? "OVERTIME BANK"
    : state.roundPreview
      ? "ROUND PREVIEW"
    : state.gameOver
      ? state.runResult === "champion"
        ? "TOURNAMENT WON"
        : "GAME OVER"
      : "IN PROGRESS";
  els.log.innerHTML = `
    ${state.log.map((line) => `<p>${line}</p>`).join("")}
    <p class="log-status">Status: ${statusText}</p>
  `;
}

function renderControls() {
  const guidance = currentTurnGuidance();
  els.prompt.innerHTML = `<strong>${guidance.title}</strong><span>${guidance.detail}</span>`;
  const pendingCanAdvance = ["topdeckFromDiscard"].includes(state.pending?.type);
  els.advanceBtn.disabled = state.gameOver || Boolean(state.reward) || Boolean(state.lossShop) || Boolean(state.roundPreview) || (Boolean(state.pending) && !pendingCanAdvance);
  els.choiceButtons.innerHTML = "";
  els.advanceBtn.classList.remove("next-action", "secondary-action");

  if (state.pending) {
    els.advanceBtn.textContent = pendingCanAdvance ? "Skip" : "Resolve Current Card";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  if (state.reward) {
    els.advanceBtn.textContent = "Choose Reward";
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
    els.advanceBtn.textContent = state.runResult === "champion" ? "Tournament Complete" : "Run Over";
    els.advanceBtn.classList.add("secondary-action");
    return;
  }
  els.advanceBtn.textContent = state.phase === "action" ? "Go to Buy Phase" : "End Turn";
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

function animateUiChanges() {
  const snapshot = {
    actions: state.actions,
    coins: state.coins,
    buys: state.buys,
    turn: state.turn,
    phase: state.phase,
    inPlay: state.inPlay.length,
    discard: state.discard.length,
    handCount: state.hand.length,
    handSignature: state.hand.join("|")
  };

  if (previousRenderSnapshot) {
    ["actions", "coins", "buys", "turn"].forEach((key) => {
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
  } else if (snapshot.handCount > 0) {
    startHandDealAnimation(snapshot.handCount);
  }

  previousRenderSnapshot = snapshot;
}

function renderOutcomeModal() {
  if (!els.welcomeScreen.hidden) {
    els.outcomeModal.hidden = true;
    els.outcomeContent.innerHTML = "";
    els.outcomeContent.classList.remove("preview-card", "reward-summary-card");
    return;
  }

  if (!state.roundPreview && !state.reward && !state.lossShop && !state.gameOver) {
    els.outcomeModal.hidden = true;
    els.outcomeContent.innerHTML = "";
    els.outcomeContent.classList.remove("preview-card", "reward-summary-card");
    return;
  }

  if (state.roundPreview) {
    const previewSupply = state.kingdom
      .map((id) => `<span class="preview-supply-chip ${cardDefs[id].type}">${cardDefs[id].name}</span>`)
      .join("");
    const roundsRemaining = Math.max(0, state.totalRounds - state.round);
    const threatScale = Math.max(state.target, state.maxTurns, 1);
    const vpMeter = Math.max(10, Math.round((state.target / threatScale) * 100));
    const turnMeter = Math.max(10, Math.round((state.maxTurns / threatScale) * 100));

    els.outcomeModal.hidden = false;
    els.outcomeContent.classList.add("preview-card");
    els.outcomeContent.classList.remove("reward-summary-card");
    els.outcomeContent.innerHTML = `
      <section class="preview-main-card">
        <div class="preview-round-banner">Round ${state.round}</div>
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
                  <span class="preview-threat-unit">VP</span>
                </div>
                <div class="preview-threat-meter" aria-hidden="true">
                  <span class="preview-threat-meter-fill" style="width: ${vpMeter}%;"></span>
                </div>
              </div>
              <div class="preview-threat-metric">
                <div class="preview-threat-value-row">
                  <strong>${state.maxTurns}</strong>
                  <span class="preview-threat-unit">Turns</span>
                </div>
                <div class="preview-threat-meter" aria-hidden="true">
                  <span class="preview-threat-meter-fill preview-threat-meter-fill-alt" style="width: ${turnMeter}%;"></span>
                </div>
              </div>
            </div>
            <p>Hit the target before time runs out.</p>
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
          <button id="beginRoundBtn" class="next-action" type="button">Begin Round</button>
        </div>
      </section>
      <section class="preview-progress-card">
        ${tournamentTimelineMarkup(state.round, state.totalRounds, "preview", `${roundsRemaining} rounds remaining`)}
      </section>
    `;
    els.outcomeContent.querySelector("#beginRoundBtn").addEventListener("click", () => dispatch({ type: "DISMISS_ROUND_PREVIEW" }));
    return;
  }

  els.outcomeContent.classList.remove("preview-card");

  if (state.reward) {
    const stashableCards = stashableCardIndices(state);
    const turnsUsed = state.turn;
    const affordableHelpers = state.reward.helperShop.filter((id) => state.bankedTurns >= helperDefs[id].cost);
    const recapHandCards = stashableCards
      .map((entry) => {
        const card = cardDefs[entry.cardId];
        const selectable = entry.stashable;
        const source = entry.source;
        const badges = [
          source === "stash" ? '<span class="selection-tag">Stash</span>' : "",
          source === "gained" ? '<span class="selection-tag">Gained This Turn</span>' : ""
        ]
          .filter(Boolean)
          .join("");
        return `
          <button
            type="button"
            class="card ${card.type} reward-card-choice ${selectable ? "reward-card-selectable" : "reward-card-locked"}"
            data-stash-zone="${entry.zone}"
            data-stash-index="${entry.index}"
            ${selectable ? "" : "disabled"}
          >
            ${rewardCardMarkup(card, badges)}
          </button>
        `;
      })
      .join("");
    const helperCards = state.reward.helperShop
      .map((id) => {
        const helper = helperDefs[id];
        const affordable = state.bankedTurns >= helper.cost;
        return `
          <button type="button" class="helper-choice-card ${affordable ? "helper-choice-card-affordable" : "helper-choice-card-locked"}" data-helper-id="${id}" ${affordable ? "" : "disabled"}>
            <div class="helper-choice-topline">
              <strong>${helper.name}</strong>
              <span class="supply-badge">${helper.cost} bank</span>
            </div>
            <p>${helper.text}</p>
          </button>
        `;
      })
      .join("");

    els.outcomeModal.hidden = false;
    els.outcomeContent.classList.add("reward-summary-card");
    els.outcomeContent.innerHTML = `
      <h2>Round ${state.round} Won</h2>
      <p class="reward-recap-copy">You won the game with ${turnsUsed} out of ${state.maxTurns} turns.</p>
      ${tournamentTimelineMarkup(state.round + 1, state.totalRounds, "reward")}
      <section class="reward-bank-strip">
        <article class="reward-bank-chip">
          <span>Turns Banked</span>
          <strong>+${state.reward.bankGain.turns}</strong>
        </article>
        <article class="reward-bank-chip">
          <span>VP Banked</span>
          <strong>+${state.reward.bankGain.vp}</strong>
        </article>
        <article class="reward-bank-chip">
          <span>Total Turns</span>
          <strong>${state.bankedTurns}</strong>
        </article>
        <article class="reward-bank-chip">
          <span>Total VP</span>
          <strong>${bankedVpTotal()}</strong>
        </article>
      </section>
      <section class="reward-section">
        <div class="reward-section-head">
          <h3>Stash or Helper</h3>
          <p>Choose one reward. Stash a non-VP card from the final hand, or buy one helper with banked turns. Excess VP is now banked for emergency rescues.</p>
        </div>
        <div class="reward-section-head">
          <h4>End Of Round Cards</h4>
          <p>Action and Treasure cards from your remaining hand or cards in play can be stashed. Victory cards cannot be stashed.</p>
        </div>
        <div class="reward-hand-grid">${recapHandCards || "<p>No cards in the final hand.</p>"}</div>
      </section>
      <section class="reward-section">
        <div class="reward-section-head">
          <h4>Helpers</h4>
          <p>Spend banked turns on a persistent helper instead of taking a stash card.</p>
        </div>
        <div class="reward-helper-row">${helperCards || "<p>No helpers available.</p>"}</div>
      </section>
      ${
        !stashableCards.some((entry) => entry.stashable) && affordableHelpers.length === 0
          ? '<div class="victory-actions"><button id="skipRewardBtn" type="button">Continue</button></div>'
          : ""
      }
    `;
    els.outcomeContent.querySelectorAll("[data-stash-index]").forEach((button) => {
      button.addEventListener("click", () =>
        dispatch({
          type: "CHOOSE_STASH_REWARD",
          zone: button.dataset.stashZone,
          index: Number(button.dataset.stashIndex)
        })
      );
    });
    els.outcomeContent.querySelectorAll("[data-helper-id]").forEach((button) => {
      button.addEventListener("click", () => dispatch({ type: "BUY_HELPER_REWARD", helperId: button.dataset.helperId }));
    });
    const skipRewardBtn = els.outcomeContent.querySelector("#skipRewardBtn");
    if (skipRewardBtn) {
      skipRewardBtn.addEventListener("click", () => dispatch({ type: "SKIP_REWARD" }));
    }
    return;
  }

  if (state.lossShop) {
    const rescueCards = state.lossShop.helperShop
      .map((id) => {
        const helper = rescueHelperDefs[id];
        const affordable = helper && (state.bankedTurns >= (helper.cost?.turns || 0)) && (bankedVpTotal() >= (helper.cost?.vp || 0));
        if (!helper) {
          return "";
        }
        return `
          <button type="button" class="helper-choice-card ${affordable ? "helper-choice-card-affordable" : "helper-choice-card-locked"}" data-rescue-helper-id="${id}" ${affordable ? "" : "disabled"}>
            <div class="helper-choice-topline">
              <strong>${helper.name}</strong>
              <span class="supply-badge">${rescueCostLabel(helper.cost)}</span>
            </div>
            <p>${helper.text}</p>
          </button>
        `;
      })
      .join("");

    els.outcomeModal.hidden = false;
    els.outcomeContent.classList.add("reward-summary-card");
    els.outcomeContent.innerHTML = `
      <h2>Out Of Turns</h2>
      <p class="reward-recap-copy">You finished turn ${state.turn} at ${scoreGame(state)} VP and needed ${state.target} VP. Spend banked assets to keep the round alive.</p>
      <section class="reward-bank-strip">
        <article class="reward-bank-chip">
          <span>Turn Budget</span>
          <strong>${state.turn}/${state.maxTurns}</strong>
        </article>
        <article class="reward-bank-chip">
          <span>Banked Turns</span>
          <strong>${state.bankedTurns}</strong>
        </article>
        <article class="reward-bank-chip">
          <span>Banked VP</span>
          <strong>${bankedVpTotal()}</strong>
        </article>
      </section>
      <section class="reward-section">
        <div class="reward-section-head">
          <h3>Emergency Helpers</h3>
          <p>Add time or reset the round. “Add 1 Turn” can be stacked repeatedly here before you continue into overtime.</p>
        </div>
        <div class="reward-helper-row">${rescueCards}</div>
      </section>
      <div class="victory-actions">
        ${state.lossShop.canContinue ? '<button id="continueLossShopBtn" class="next-action" type="button">Start Next Turn</button>' : ""}
        <button id="declineLossShopBtn" type="button">End Run</button>
      </div>
    `;
    els.outcomeContent.querySelectorAll("[data-rescue-helper-id]").forEach((button) => {
      button.addEventListener("click", () => dispatch({ type: "BUY_RESCUE_HELPER", helperId: button.dataset.rescueHelperId }));
    });
    const continueLossShopBtn = els.outcomeContent.querySelector("#continueLossShopBtn");
    if (continueLossShopBtn) {
      continueLossShopBtn.addEventListener("click", () => dispatch({ type: "CONTINUE_FROM_LOSS_SHOP" }));
    }
    els.outcomeContent.querySelector("#declineLossShopBtn").addEventListener("click", () => dispatch({ type: "DECLINE_LOSS_SHOP" }));
    return;
  }

  els.outcomeContent.classList.remove("reward-summary-card");
  const title = state.runResult === "champion" ? "Championship Won" : "Tournament Over";
  const body =
    state.runResult === "champion"
      ? `You cleared all ${state.totalRounds} rounds.`
      : `The run ended on round ${state.round}.`;
  els.outcomeModal.hidden = false;
  els.outcomeContent.innerHTML = `
    <h2>${title}</h2>
    <p>${body}</p>
    <div class="victory-actions">
      <button id="outcomeRestartBtn" type="button">New Run</button>
    </div>
  `;
  els.outcomeContent.querySelector("#outcomeRestartBtn").addEventListener("click", beginNewRunFlow);
}

function render() {
  els.supplyHeading.textContent = "Supply";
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
  state = savedState;
  showWelcome(false);
  render();
}

function beginNewRunFlow() {
  els.seedInput.value = "";
  showWelcome(true);
}

els.advanceBtn.addEventListener("click", () => dispatch({ type: "ADVANCE" }));
els.turnBanner.addEventListener("click", () => {
  if (canTurnBannerAdvance()) {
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
showGlossary(false);
showWelcome(true);
render();
