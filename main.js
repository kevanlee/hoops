import { cardDefs } from "./game/cards.js";
import { authoredRoundDefs, helperDefs, rescueHelperDefs } from "./game/basketball.js";
import {
  allCards,
  canBuy,
  createInitialState,
  marketIds,
  pendingPrompt,
  reduceGame,
  scoreGame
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
    // Ignore persistence failures and keep the run playable.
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
    // Ignore persistence failures and keep the run playable.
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
    // Ignore URL update failures for local-file play.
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
        // Ignore URL update failures and still load the scenario in-place.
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
      status: `Choose a card costing up to ${state.pending.maxCost} to add to ${destination}.`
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
