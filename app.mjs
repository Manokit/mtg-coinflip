const SIDES = ["heads", "tails"];
const DEFAULT_COUNT = 5;
const MAX_COUNT = 200;
const MAX_HISTORY = 10;

function createEmptySummary() {
  return {
    heads: 0,
    tails: 0,
    rawFlips: 0,
    mixedPairs: 0,
  };
}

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
    createEmptySummary(),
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

function buildRunCaption(thumbEnabled, preferredSide) {
  return thumbEnabled
    ? `If a pair disagreed, the simulator kept ${titleCase(preferredSide)}.`
    : "Each card below shows one fair coin flip.";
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

function buildHistoryMeta({ count, thumbEnabled, preferredSide }) {
  const coinLabel = count === 1 ? "coin" : "coins";

  if (!thumbEnabled) {
    return `${count} ${coinLabel} • fair flips`;
  }

  return `${count} ${coinLabel} • Krark's Thumb • favor ${titleCase(preferredSide)}`;
}

function buildHistorySequence(outcomes) {
  const previewLimit = 12;
  const tokens = outcomes
    .slice(0, previewLimit)
    .map(({ kept }) => (kept === "heads" ? "H" : "T"));

  if (outcomes.length > previewLimit) {
    tokens.push(`+${outcomes.length - previewLimit}`);
  }

  return tokens.join(" ");
}

function createHistoryEntry({
  runNumber,
  outcomes,
  summary,
  thumbEnabled,
  preferredSide,
}) {
  return {
    runNumber,
    count: outcomes.length,
    thumbEnabled,
    preferredSide,
    summary,
    sequence: buildHistorySequence(outcomes),
  };
}

function createPill(side, label) {
  const pill = document.createElement("span");
  pill.className = `pill ${side}`;
  pill.textContent = label;
  return pill;
}

function renderEmptyState(resultsGrid, message = "Choose a batch size and flip the coins.") {
  resultsGrid.innerHTML = "";
  const emptyState = document.createElement("div");
  emptyState.className = "empty-state";
  emptyState.textContent = message;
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

function renderHistory(history, historyList) {
  historyList.innerHTML = "";

  if (history.length === 0) {
    renderEmptyState(historyList, "No runs saved yet. Flip coins to start a history.");
    return;
  }

  history.forEach((entry) => {
    const item = document.createElement("article");
    item.className = "history-item";

    const topLine = document.createElement("div");
    topLine.className = "history-topline";

    const title = document.createElement("strong");
    title.className = "history-title";
    title.textContent = `Run ${entry.runNumber}`;

    const summary = document.createElement("span");
    summary.className = "history-summary";
    summary.textContent = `${entry.summary.heads} heads • ${entry.summary.tails} tails`;

    topLine.append(title, summary);

    const meta = document.createElement("p");
    meta.className = "history-meta";
    meta.textContent = buildHistoryMeta(entry);

    const sequence = document.createElement("p");
    sequence.className = "history-sequence";
    sequence.textContent = entry.sequence;

    item.append(topLine, meta, sequence);
    historyList.append(item);
  });
}

function syncThumbPreference({ thumbEnabledInput, preferenceGroup }) {
  preferenceGroup.classList.toggle("is-hidden", !thumbEnabledInput.checked);
}

function readPreferredSide(form) {
  const selected = form.querySelector('input[name="preferredSide"]:checked');
  return selected?.value ?? "heads";
}

function updateStats(summary, statNodes) {
  statNodes.heads.textContent = String(summary.heads);
  statNodes.tails.textContent = String(summary.tails);
  statNodes.rawFlips.textContent = String(summary.rawFlips);
  statNodes.mixedPairs.textContent = String(summary.mixedPairs);
}

function updateHistoryButton(historyButton, historyPanel, historyLength) {
  const visible = !historyPanel.classList.contains("is-hidden");
  const prefix = visible ? "Hide History" : "History";
  const suffix = historyLength > 0 ? ` (${historyLength})` : "";

  historyButton.textContent = `${prefix}${suffix}`;
  historyButton.setAttribute("aria-expanded", String(visible));
}

function syncSetupDisplay({
  form,
  thumbEnabledInput,
  preferenceGroup,
  probabilityCopy,
}) {
  syncThumbPreference({ thumbEnabledInput, preferenceGroup });
  probabilityCopy.textContent = buildProbabilityCopy(
    thumbEnabledInput.checked,
    readPreferredSide(form),
  );
}

function clearCurrentRun(elements) {
  elements.runTitle.textContent = "No outcomes yet";
  elements.runCaption.textContent = "Flip coins to generate a run.";
  elements.boardCopy.textContent = "Flip the coins to populate the board.";
  updateStats(createEmptySummary(), elements.statNodes);
  renderEmptyState(
    elements.resultsGrid,
    "No outcomes yet. Flip the coins to generate a run.",
  );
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
  elements.runCaption.textContent = buildRunCaption(
    thumbEnabled,
    preferredSide,
  );
  elements.probabilityCopy.textContent = buildProbabilityCopy(
    thumbEnabled,
    preferredSide,
  );
  elements.boardCopy.textContent = buildBoardCopy(
    thumbEnabled,
    preferredSide,
    summary.mixedPairs,
  );

  updateStats(summary, elements.statNodes);
  renderResults({
    outcomes,
    summary,
    thumbEnabled,
    preferredSide,
    resultsGrid: elements.resultsGrid,
    template: elements.template,
  });

  return { outcomes, summary };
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
    historyButton: document.getElementById("history-button"),
    historyPanel: document.getElementById("history-panel"),
    historyList: document.getElementById("history-list"),
    statNodes: {
      heads: document.querySelector('[data-stat="heads"]'),
      tails: document.querySelector('[data-stat="tails"]'),
      rawFlips: document.querySelector('[data-stat="rawFlips"]'),
      mixedPairs: document.querySelector('[data-stat="mixedPairs"]'),
    },
  };

  if (
    !elements.resultsGrid ||
    !elements.template ||
    !elements.probabilityCopy ||
    !elements.runTitle ||
    !elements.runCaption ||
    !elements.boardCopy ||
    !elements.historyButton ||
    !elements.historyPanel ||
    !elements.historyList ||
    !elements.statNodes.heads ||
    !elements.statNodes.tails ||
    !elements.statNodes.rawFlips ||
    !elements.statNodes.mixedPairs
  ) {
    return;
  }
  const historyState = {
    items: [],
    nextRunNumber: 1,
  };

  thumbEnabledInput.addEventListener("change", () => {
    syncSetupDisplay({
      form,
      thumbEnabledInput,
      preferenceGroup,
      probabilityCopy: elements.probabilityCopy,
    });
  });

  form
    .querySelectorAll('input[name="preferredSide"]')
    .forEach((input) =>
      input.addEventListener("change", () => {
        syncSetupDisplay({
          form,
          thumbEnabledInput,
          preferenceGroup,
          probabilityCopy: elements.probabilityCopy,
        });
      }),
    );

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const thumbEnabled = thumbEnabledInput.checked;
    const preferredSide = readPreferredSide(form);
    const runResult = runSimulation({
      count: coinCountInput.value,
      thumbEnabled,
      preferredSide,
      elements,
    });

    historyState.items.unshift(
      createHistoryEntry({
        runNumber: historyState.nextRunNumber,
        outcomes: runResult.outcomes,
        summary: runResult.summary,
        thumbEnabled,
        preferredSide,
      }),
    );
    historyState.nextRunNumber += 1;
    historyState.items = historyState.items.slice(0, MAX_HISTORY);
    renderHistory(historyState.items, elements.historyList);
    updateHistoryButton(
      elements.historyButton,
      elements.historyPanel,
      historyState.items.length,
    );
  });

  resetButton.addEventListener("click", () => {
    form.reset();
    coinCountInput.value = String(DEFAULT_COUNT);
    syncSetupDisplay({
      form,
      thumbEnabledInput,
      preferenceGroup,
      probabilityCopy: elements.probabilityCopy,
    });
    clearCurrentRun(elements);
  });

  elements.historyButton.addEventListener("click", () => {
    elements.historyPanel.classList.toggle("is-hidden");
    updateHistoryButton(
      elements.historyButton,
      elements.historyPanel,
      historyState.items.length,
    );
  });

  syncSetupDisplay({
    form,
    thumbEnabledInput,
    preferenceGroup,
    probabilityCopy: elements.probabilityCopy,
  });
  clearCurrentRun(elements);
  renderHistory(historyState.items, elements.historyList);
  updateHistoryButton(
    elements.historyButton,
    elements.historyPanel,
    historyState.items.length,
  );
}

if (typeof document !== "undefined") {
  boot();
}

export { buildProbabilityCopy, normalizeCount, resolveThumbPair };
