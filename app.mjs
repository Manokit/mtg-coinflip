const SIDES = ["heads", "tails"];
const DEFAULT_COUNT = 10;
const MAX_COUNT = 200;

function randomSide() {
  return Math.random() < 0.5 ? "heads" : "tails";
}

function normalizeCount(rawCount) {
  const parsedCount = Number.parseInt(rawCount, 10);

  if (!Number.isFinite(parsedCount)) {
    return DEFAULT_COUNT;
  }

  return Math.min(Math.max(parsedCount, 1), MAX_COUNT);
}

function resolveThumbPair(first, second, preferredSide) {
  if (!SIDES.includes(preferredSide)) {
    throw new Error(`Unsupported preferred side: ${preferredSide}`);
  }

  if (first === second) {
    return {
      kept: first,
      discarded: second,
      mixedPair: false,
    };
  }

  const discarded = first === preferredSide ? second : first;

  return {
    kept: preferredSide,
    discarded,
    mixedPair: true,
  };
}

export function flipCoins({
  count = DEFAULT_COUNT,
  thumbEnabled = false,
  preferredSide = "heads",
} = {}) {
  const safeCount = normalizeCount(count);
  const outcomes = [];

  for (let index = 0; index < safeCount; index += 1) {
    if (!thumbEnabled) {
      const result = randomSide();
      outcomes.push({
        index: index + 1,
        kept: result,
        rawFlips: [result],
        discarded: null,
        mixedPair: false,
      });
      continue;
    }

    const first = randomSide();
    const second = randomSide();
    const resolution = resolveThumbPair(first, second, preferredSide);

    outcomes.push({
      index: index + 1,
      kept: resolution.kept,
      rawFlips: [first, second],
      discarded: resolution.discarded,
      mixedPair: resolution.mixedPair,
    });
  }

  return outcomes;
}

export function summarizeOutcomes(outcomes) {
  return outcomes.reduce(
    (summary, outcome) => {
      summary[outcome.kept] += 1;
      summary.rawFlips += outcome.rawFlips.length;
      summary.mixedPairs += outcome.mixedPair ? 1 : 0;
      return summary;
    },
    {
      heads: 0,
      tails: 0,
      rawFlips: 0,
      mixedPairs: 0,
    },
  );
}

function titleCase(side) {
  return `${side[0].toUpperCase()}${side.slice(1)}`;
}

function buildRunTitle(count, thumbEnabled) {
  const coinLabel = count === 1 ? "coin" : "coins";
  return thumbEnabled
    ? `${count} ${coinLabel}, Krark's Thumb enabled`
    : `${count} ${coinLabel}, fair flips`;
}

function buildProbabilityCopy(thumbEnabled, preferredSide) {
  if (!thumbEnabled) {
    return "Honest flips: each coin is a straight 50/50.";
  }

  const oppositeSide = preferredSide === "heads" ? "tails" : "heads";
  return `${titleCase(preferredSide)} becomes a 75% keep with Krark's Thumb, while ${oppositeSide} drops to 25%.`;
}

function buildBoardCopy(thumbEnabled, preferredSide, mixedPairs) {
  if (!thumbEnabled) {
    return "Each card shows one raw coin flip.";
  }

  return `${mixedPairs} mixed pair${mixedPairs === 1 ? "" : "s"} resolved in favor of ${titleCase(preferredSide)}.`;
}

function buildResultDetail(outcome, thumbEnabled, preferredSide) {
  if (!thumbEnabled) {
    return "Single fair flip.";
  }

  if (!outcome.mixedPair) {
    return `Both flips matched, so ${titleCase(outcome.kept)} stayed locked in.`;
  }

  return `${titleCase(preferredSide)} was kept and ${titleCase(outcome.discarded)} was ignored.`;
}

function createPill(side, label) {
  const pill = document.createElement("span");
  pill.className = `pill ${side}`;
  pill.textContent = label;
  return pill;
}

function renderEmptyState(resultsGrid) {
  resultsGrid.innerHTML = "";
  const emptyState = document.createElement("div");
  emptyState.className = "empty-state";
  emptyState.textContent = "Choose a batch size and flip the coins.";
  resultsGrid.append(emptyState);
}

function renderResults({
  outcomes,
  summary,
  thumbEnabled,
  preferredSide,
  resultsGrid,
  template,
}) {
  resultsGrid.innerHTML = "";

  outcomes.forEach((outcome, cardIndex) => {
    const fragment = template.content.cloneNode(true);
    const card = fragment.querySelector(".result-card");
    const indexNode = fragment.querySelector(".result-index");
    const badgeNode = fragment.querySelector(".result-badge");
    const keptNode = fragment.querySelector(".result-kept");
    const detailNode = fragment.querySelector(".result-detail");
    const rawNode = fragment.querySelector(".result-raw");

    card.classList.add(outcome.kept);
    card.style.animationDelay = `${cardIndex * 30}ms`;
    indexNode.textContent = `Coin ${outcome.index}`;
    badgeNode.textContent = outcome.kept;
    keptNode.textContent = titleCase(outcome.kept);
    detailNode.textContent = buildResultDetail(
      outcome,
      thumbEnabled,
      preferredSide,
    );

    outcome.rawFlips.forEach((side, flipIndex) => {
      rawNode.append(createPill(side, `Flip ${flipIndex + 1}: ${titleCase(side)}`));
    });

    if (thumbEnabled && outcome.mixedPair) {
      rawNode.append(createPill(outcome.kept, `Kept ${titleCase(outcome.kept)}`));
    }

    resultsGrid.append(fragment);
  });

  if (summary.rawFlips === 0) {
    renderEmptyState(resultsGrid);
  }
}

function syncThumbPreference({ thumbEnabledInput, preferenceGroup }) {
  preferenceGroup.classList.toggle("is-hidden", !thumbEnabledInput.checked);
}

function readPreferredSide(form) {
  const selected = form.querySelector('input[name="preferredSide"]:checked');
  return selected?.value ?? "heads";
}

function updateStats(summary) {
  document.querySelector('[data-stat="heads"]').textContent = String(summary.heads);
  document.querySelector('[data-stat="tails"]').textContent = String(summary.tails);
  document.querySelector('[data-stat="rawFlips"]').textContent = String(summary.rawFlips);
  document.querySelector('[data-stat="mixedPairs"]').textContent = String(summary.mixedPairs);
}

function runSimulation({
  count,
  thumbEnabled,
  preferredSide,
  elements,
}) {
  const outcomes = flipCoins({ count, thumbEnabled, preferredSide });
  const summary = summarizeOutcomes(outcomes);

  elements.runTitle.textContent = buildRunTitle(outcomes.length, thumbEnabled);
  elements.runCaption.textContent = thumbEnabled
    ? `If a pair disagreed, the simulator kept ${titleCase(preferredSide)}.`
    : "Each card below shows one fair coin flip.";
  elements.probabilityCopy.textContent = buildProbabilityCopy(
    thumbEnabled,
    preferredSide,
  );
  elements.boardCopy.textContent = buildBoardCopy(
    thumbEnabled,
    preferredSide,
    summary.mixedPairs,
  );

  updateStats(summary);
  renderResults({
    outcomes,
    summary,
    thumbEnabled,
    preferredSide,
    resultsGrid: elements.resultsGrid,
    template: elements.template,
  });
}

function boot() {
  const form = document.getElementById("simulator-form");
  const coinCountInput = document.getElementById("coin-count");
  const thumbEnabledInput = document.getElementById("thumb-enabled");
  const preferenceGroup = document.getElementById("preference-group");
  const resetButton = document.getElementById("reset-button");

  if (!form || !coinCountInput || !thumbEnabledInput || !preferenceGroup || !resetButton) {
    return;
  }

  const elements = {
    resultsGrid: document.getElementById("results-grid"),
    template: document.getElementById("result-card-template"),
    probabilityCopy: document.getElementById("probability-copy"),
    runTitle: document.getElementById("run-title"),
    runCaption: document.getElementById("run-caption"),
    boardCopy: document.getElementById("board-copy"),
  };

  thumbEnabledInput.addEventListener("change", () => {
    syncThumbPreference({ thumbEnabledInput, preferenceGroup });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    runSimulation({
      count: coinCountInput.value,
      thumbEnabled: thumbEnabledInput.checked,
      preferredSide: readPreferredSide(form),
      elements,
    });
  });

  resetButton.addEventListener("click", () => {
    form.reset();
    coinCountInput.value = String(DEFAULT_COUNT);
    syncThumbPreference({ thumbEnabledInput, preferenceGroup });
    runSimulation({
      count: DEFAULT_COUNT,
      thumbEnabled: false,
      preferredSide: "heads",
      elements,
    });
  });

  syncThumbPreference({ thumbEnabledInput, preferenceGroup });
  renderEmptyState(elements.resultsGrid);
  runSimulation({
    count: DEFAULT_COUNT,
    thumbEnabled: false,
    preferredSide: "heads",
    elements,
  });
}

if (typeof document !== "undefined") {
  boot();
}

export { buildProbabilityCopy, normalizeCount, resolveThumbPair };
