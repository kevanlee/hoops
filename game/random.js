export function normalizeSeed(seedInput = "") {
  const trimmed = String(seedInput).trim();
  if (trimmed) {
    return trimmed;
  }

  return `run-${Date.now()}`;
}

export function seedToState(seed) {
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

export function nextRandom(rngState) {
  const nextState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0 || 1;
  return {
    rngState: nextState,
    value: nextState / 4294967296
  };
}

export function shuffleWithState(list, rngState) {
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

export function shuffleRandom(list) {
  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFloat() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

export function deriveWinConditions(roundNumber) {
  const round = Math.max(1, Number(roundNumber) || 1);
  const target = 25 + Math.floor((round - 1) * 1.5);
  const maxTurns = Math.max(17, 25 - Math.floor((round - 1) / 4));
  return { maxTurns, target };
}
