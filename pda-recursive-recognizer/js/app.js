/**
 * js/app.js
 * UI controller connecting language profiles, the PDA engine, SVG visualizers,
 * playback controls, formal model inspector, and automated test suite runner.
 */

(function () {
  "use strict";

  const state = {
    profileId: "brackets",
    result: null,
    stepIdx: 0,
    timerId: null,
    speedMs: 650,
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    profileSelector: $("profile-selector"),
    automatonBadge: $("automaton-badge"),
    languageFormula: $("language-formula"),
    inputString: $("input-string"),
    btnRun: $("btn-run"),
    btnClear: $("btn-clear"),
    tokenError: $("token-error-banner"),
    ignoreWrap: $("ignore-non-delim-wrap"),
    toggleIgnore: $("toggle-ignore-non-delim"),
    sampleChips: $("sample-chips"),
    btnReset: $("btn-reset"),
    btnPrev: $("btn-prev"),
    btnPlay: $("btn-play"),
    btnNext: $("btn-next"),
    btnEnd: $("btn-end"),
    speedRange: $("speed-range"),
    speedLabel: $("speed-label"),
    stepCounter: $("step-counter"),
    verdictBadge: $("verdict-badge"),
    tapeMeta: $("tape-meta"),
    inputTape: $("input-tape"),
    verdictBanner: $("verdict-banner"),
    verdictBannerTitle: $("verdict-banner-title"),
    verdictBannerDetail: $("verdict-banner-detail"),
    verdictStats: $("verdict-stats"),
    currentStatePill: $("current-state-pill"),
    stateDiagram: $("state-diagram"),
    stackDepthPill: $("stack-depth-pill"),
    stackContainer: $("stack-container"),
    stackTopVal: $("stack-top-val"),
    stackMaxVal: $("stack-max-val"),
    stackOpVal: $("stack-op-val"),
    ruleIdPill: $("rule-id-pill"),
    idDisplay: $("id-display"),
    activeRuleFormula: $("active-rule-formula"),
    stepExplanation: $("step-explanation"),
    npdaPanel: $("npda-panel"),
    npdaSummary: $("npda-summary"),
    npdaBranches: $("npda-branches"),
    traceTbody: $("trace-tbody"),
    treeNote: $("tree-note"),
    parseTreeContainer: $("parse-tree-container"),
    simCfgBox: $("sim-cfg-box"),
    derivationList: $("derivation-list"),
    simDeltaTbody: $("sim-delta-tbody"),
    whyPdaContent: $("why-pda-content"),
    // Formal model tab
    modelProfileName: $("model-profile-name"),
    modelAutomatonBadge: $("model-automaton-badge"),
    tupleGrid: $("tuple-grid"),
    modelAcceptanceDesc: $("model-acceptance-desc"),
    modelCfgBox: $("model-cfg-box"),
    modelDeltaTbody: $("model-delta-tbody"),
    // Tests tab
    testFilter: $("test-filter"),
    btnRunAllTests: $("btn-run-all-tests"),
    testSummary: $("test-summary"),
    testsTbody: $("tests-tbody"),
  };

  function getDef() {
    return window.PDA_DEFINITIONS[state.profileId];
  }

  function displayStateName(stateId) {
    const map = { q0: "q₀", q1: "q₁", q_accept: "q_accept", q_exp: "q_exp", q_op: "q_op" };
    return map[stateId] || stateId;
  }

  function stopPlayback() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
      els.btnPlay.innerHTML = "&#9654; Play";
    }
  }

  function startPlayback() {
    if (!state.result || !state.result.ok || state.result.steps.length === 0) return;
    if (state.stepIdx >= state.result.steps.length - 1) {
      state.stepIdx = 0;
      renderCurrentStep();
    }
    stopPlayback();
    els.btnPlay.innerHTML = "&#10074;&#10074; Pause";
    state.timerId = setInterval(() => {
      if (state.stepIdx < state.result.steps.length - 1) {
        state.stepIdx++;
        renderCurrentStep();
      } else {
        stopPlayback();
      }
    }, state.speedMs);
  }

  function renderProfileButtons() {
    els.profileSelector.innerHTML = "";
    window.PDA_ORDER.forEach((id) => {
      const def = window.PDA_DEFINITIONS[id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `profile-btn${id === state.profileId ? " active" : ""}`;
      btn.innerHTML = `
        <div class="profile-btn-top">
          <span class="profile-btn-title">${def.name}</span>
          <span class="pill ${def.isDeterministic ? "pill-dpda" : "pill-npda"}">${def.badge}</span>
        </div>
        <span class="profile-btn-sub">${def.shortSub}</span>
      `;
      btn.addEventListener("click", () => selectProfile(id));
      els.profileSelector.appendChild(btn);
    });
  }

  function renderSampleChips() {
    const def = getDef();
    els.sampleChips.innerHTML = "";
    def.samples.forEach((sample) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `chip${sample.valid ? "" : " chip-invalid"}`;
      chip.textContent = sample.label;
      chip.title = sample.valid ? "Valid sample input" : "Invalid sample input (expect reject)";
      chip.addEventListener("click", () => {
        els.inputString.value = sample.value;
        runAnalysis(true);
      });
      els.sampleChips.appendChild(chip);
    });
  }

  function renderStaticProfileViews() {
    const def = getDef();
    els.automatonBadge.textContent = def.badge;
    els.automatonBadge.className = `pill ${def.isDeterministic ? "pill-dpda" : "pill-npda"}`;
    els.languageFormula.textContent = def.formula;
    els.ignoreWrap.classList.toggle("hidden", !def.supportsIgnoreNonDelim);

    // CFG & Why FA fails
    els.simCfgBox.textContent = def.cfg;
    els.whyPdaContent.innerHTML = `
      <h3>${def.whyFaFails.title}</h3>
      ${def.whyFaFails.paragraphs.map((p) => `<p>${p}</p>`).join("")}
    `;

    // Transition tables (Simulator + Formal Model tab)
    const buildDeltaRows = (tbody, includeIds) => {
      tbody.innerHTML = "";
      def.rules.forEach((r) => {
        const tr = document.createElement("tr");
        if (includeIds) tr.dataset.ruleId = r.id;
        tr.innerHTML = `
          <td class="mono"><strong>${r.id}</strong></td>
          <td class="mono">${r.from}</td>
          <td class="mono">${r.input}</td>
          <td class="mono">${r.top}</td>
          <td class="mono">${r.to}</td>
          <td class="mono">${r.push}</td>
          <td>${r.meaning}</td>
        `;
        tbody.appendChild(tr);
      });
    };
    buildDeltaRows(els.simDeltaTbody, true);
    buildDeltaRows(els.modelDeltaTbody, false);

    // Formal Model Tab
    els.modelProfileName.textContent = def.name;
    els.modelAutomatonBadge.textContent = def.badge;
    els.modelAutomatonBadge.className = `pill ${def.isDeterministic ? "pill-dpda" : "pill-npda"}`;
    els.modelAcceptanceDesc.textContent = def.acceptanceDesc;
    els.modelCfgBox.textContent = def.cfg;
    els.tupleGrid.innerHTML = [
      ["Q (States)", def.tuple.Q],
      ["Σ (Input Alphabet)", def.tuple.Sigma],
      ["Γ (Stack Alphabet)", def.tuple.Gamma],
      ["q₀ (Start State)", def.tuple.q0],
      ["Z₀ (Start Stack Symbol)", def.tuple.Z0],
      ["F (Accepting States)", def.tuple.F],
      ["δ (Transition Function)", def.tuple.deltaNote],
    ]
      .map(
        ([k, v]) => `
        <div class="tuple-item">
          <div class="tuple-symbol">${k}</div>
          <div class="tuple-val">${v}</div>
        </div>`
      )
      .join("");
  }

  function selectProfile(profileId, customInput = null) {
    stopPlayback();
    state.profileId = profileId;
    const def = getDef();
    els.inputString.value = customInput !== null ? customInput : def.defaultInput;
    renderProfileButtons();
    renderSampleChips();
    renderStaticProfileViews();
    runAnalysis(true);
  }

  function runAnalysis(jumpToStart = true) {
    stopPlayback();
    const def = getDef();
    const raw = els.inputString.value;
    const options = { ignoreNonDelim: els.toggleIgnore.checked };
    const result = window.PDAEngine.analyze(state.profileId, raw, options);
    state.result = result;

    if (!result.ok) {
      els.tokenError.textContent = result.lexError;
      els.tokenError.classList.remove("hidden");
      els.verdictBadge.textContent = "LEX ERROR";
      els.verdictBadge.className = "verdict verdict-reject";
      els.verdictBanner.className = "verdict-banner rejected";
      els.verdictBannerTitle.textContent = "✗ REJECTED — Lexical Scanner Error";
      els.verdictBannerDetail.textContent = result.lexError;
      els.verdictStats.textContent = "";
      els.stepCounter.textContent = "Step 0 / 0";
      els.traceTbody.innerHTML = "";
      els.derivationList.innerHTML = '<span class="muted-small">No derivation available due to lexical error.</span>';
      window.PDAVisualizers.renderTape(els.inputTape, result.tokens || [], 0, els.tapeMeta, "");
      window.PDAVisualizers.renderStateDiagram(els.stateDiagram, def, def.diagram.nodes[0].id, null);
      window.PDAVisualizers.renderStack(els.stackContainer, ["Z₀"], "INIT");
      window.PDAVisualizers.renderParseTree(els.parseTreeContainer, null, false, els.treeNote);
      els.npdaPanel.classList.add("hidden");
      updatePlaybackButtons();
      return;
    }

    els.tokenError.classList.add("hidden");
    state.stepIdx = jumpToStart ? 0 : result.steps.length - 1;

    renderTraceTable();
    renderDerivation();
    window.PDAVisualizers.renderParseTree(els.parseTreeContainer, result.parseTree, result.accepted, els.treeNote);
    renderNpdaPanel();
    renderCurrentStep();
  }

  function renderTraceTable() {
    const res = state.result;
    els.traceTbody.innerHTML = "";
    res.steps.forEach((s, i) => {
      const tr = document.createElement("tr");
      tr.className = "clickable-row";
      if (s.isReject) tr.classList.add("row-reject");
      if (s.isAccept) tr.classList.add("row-accept");
      tr.dataset.stepIdx = String(i);
      tr.innerHTML = `
        <td class="mono">${s.step}</td>
        <td class="mono">${displayStateName(s.state)}</td>
        <td class="mono">${escapeHtml(s.readDisplay)}</td>
        <td class="mono">${escapeHtml(s.remaining)}</td>
        <td class="mono">${escapeHtml(window.PDAEngine.formatStackTopFirst(s.stack))}</td>
        <td class="mono"><strong>${s.op}</strong></td>
        <td class="mono">${s.ruleId}</td>
      `;
      tr.addEventListener("click", () => {
        stopPlayback();
        state.stepIdx = i;
        renderCurrentStep();
      });
      els.traceTbody.appendChild(tr);
    });
  }

  function renderDerivation() {
    const res = state.result;
    els.derivationList.innerHTML = "";
    if (!res.accepted || !res.derivation || res.derivation.length === 0) {
      els.derivationList.innerHTML =
        '<span class="muted-small">CFG derivation is generated only for accepted strings.</span>';
      return;
    }
    res.derivation.forEach((d, idx) => {
      const row = document.createElement("div");
      row.className = "deriv-step";
      row.innerHTML = `
        <span class="deriv-arrow">${idx === 0 ? " " : "⇒"}</span>
        <span>${escapeHtml(d.form)}</span>
        <span class="deriv-rule">${escapeHtml(d.rule)}</span>
      `;
      els.derivationList.appendChild(row);
    });
  }

  function renderNpdaPanel() {
    const res = state.result;
    if (!res.branches) {
      els.npdaPanel.classList.add("hidden");
      return;
    }
    els.npdaPanel.classList.remove("hidden");
    els.npdaSummary.textContent = `BFS explored ${res.branches.explored} configuration(s) across ${res.branches.outcomes.length} midpoint guess branch(es).`;
    els.npdaBranches.innerHTML = "";
    res.branches.outcomes.slice(0, 12).forEach((b) => {
      const div = document.createElement("div");
      div.className = `branch-item${b.winner ? " winner" : ""}`;
      div.innerHTML = `<span>${escapeHtml(b.detail)}</span><strong>${b.status}</strong>`;
      els.npdaBranches.appendChild(div);
    });
  }

  function renderCurrentStep() {
    const def = getDef();
    const res = state.result;
    if (!res || !res.ok || res.steps.length === 0) return;

    const s = res.steps[state.stepIdx];
    const total = res.steps.length - 1;
    const isFinalStep = state.stepIdx === total;

    // Header & pills
    els.stepCounter.textContent = `Step ${state.stepIdx} / ${total}`;
    els.currentStatePill.textContent = displayStateName(s.state);
    els.stackDepthPill.textContent = `Depth: ${s.stack.length}`;
    els.stackTopVal.textContent = s.stack[s.stack.length - 1];
    els.stackMaxVal.textContent = String(res.maxDepth);
    els.stackOpVal.textContent = s.op;
    els.ruleIdPill.textContent = s.ruleId;

    // ID box: (state, remaining, top→bottom stack)
    const stackStr = window.PDAEngine.formatStackTopFirst(s.stack);
    els.idDisplay.textContent = `(${displayStateName(s.state)}, ${s.remaining}, ${stackStr})`;
    els.activeRuleFormula.textContent = s.ruleFormula;
    els.stepExplanation.textContent = s.explanation;

    // Verdict badge & banner
    if (isFinalStep) {
      if (res.accepted) {
        els.verdictBadge.textContent = "ACCEPTED";
        els.verdictBadge.className = "verdict verdict-accept";
        els.verdictBanner.className = "verdict-banner accepted";
        els.verdictBannerTitle.textContent = `✓ ACCEPTED by ${def.name} (${def.badge})`;
      } else {
        els.verdictBadge.textContent = "REJECTED";
        els.verdictBadge.className = "verdict verdict-reject";
        els.verdictBanner.className = "verdict-banner rejected";
        els.verdictBannerTitle.textContent = `✗ REJECTED by ${def.name} (${def.badge})`;
      }
      els.verdictBannerDetail.textContent = res.reason;
      const stats = [
        `Tokens: ${res.tokens.length}`,
        `Steps: ${total}`,
        `Max Stack Depth: ${res.maxDepth}`,
      ];
      if (res.branches) stats.push(`BFS Explored: ${res.branches.explored}`);
      els.verdictStats.textContent = stats.join("  ·  ");
    } else {
      els.verdictBadge.textContent = "STEPPING";
      els.verdictBadge.className = "verdict verdict-stepping";
      els.verdictBanner.classList.add("hidden");
    }

    // Visualizers
    window.PDAVisualizers.renderTape(els.inputTape, res.tokens, s.index, els.tapeMeta, res.note);
    window.PDAVisualizers.renderStateDiagram(els.stateDiagram, def, s.state, s.ruleId);
    window.PDAVisualizers.renderStack(els.stackContainer, s.stack, s.op);

    // Highlight active trace row
    els.traceTbody.querySelectorAll("tr").forEach((tr) => {
      const idx = Number(tr.dataset.stepIdx);
      tr.classList.toggle("row-active", idx === state.stepIdx);
    });

    // Highlight active transition rule row
    els.simDeltaTbody.querySelectorAll("tr").forEach((tr) => {
      tr.classList.toggle("row-rule-active", tr.dataset.ruleId === s.ruleId);
    });

    updatePlaybackButtons();
  }

  function updatePlaybackButtons() {
    const hasSteps = state.result && state.result.ok && state.result.steps.length > 0;
    const total = hasSteps ? state.result.steps.length - 1 : 0;
    els.btnReset.disabled = !hasSteps || state.stepIdx === 0;
    els.btnPrev.disabled = !hasSteps || state.stepIdx === 0;
    els.btnNext.disabled = !hasSteps || state.stepIdx >= total;
    els.btnEnd.disabled = !hasSteps || state.stepIdx >= total;
    els.btnPlay.disabled = !hasSteps;
  }

  // ==================== TEST SUITE ====================
  function initTestSuite() {
    window.PDA_ORDER.forEach((id) => {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = window.PDA_DEFINITIONS[id].name;
      els.testFilter.appendChild(opt);
    });

    els.testFilter.addEventListener("change", () => renderTestSuite(false));
    els.btnRunAllTests.addEventListener("click", () => renderTestSuite(true));
    renderTestSuite(false);
  }

  function renderTestSuite(executeAll) {
    const filter = els.testFilter.value;
    const cases = window.PDA_TEST_CASES.filter((t) => filter === "all" || t.profile === filter);
    els.testsTbody.innerHTML = "";

    let passed = 0;
    let failed = 0;

    cases.forEach((tc, i) => {
      const def = window.PDA_DEFINITIONS[tc.profile];
      const tr = document.createElement("tr");
      let actualHtml = "—";
      let metricsHtml = "—";
      let resultHtml = '<span class="pill pill-neutral">Pending</span>';

      if (executeAll) {
        const res = window.PDAEngine.analyze(tc.profile, tc.input, tc.options || {});
        const ok = res.accepted === tc.expected;
        if (ok) passed++;
        else failed++;
        actualHtml = `<span class="pill ${res.accepted ? "pill-pass" : "pill-fail"}">${res.accepted ? "ACCEPT" : "REJECT"}</span>`;
        metricsHtml = `<span class="mono-sm">${Math.max(0, res.steps.length - 1)} / ${res.maxDepth}</span>`;
        resultHtml = ok
          ? '<span class="pill pill-pass">PASS</span>'
          : '<span class="pill pill-fail">FAIL</span>';
      }

      const displayInput = tc.input === "" ? "ε (empty)" : tc.input;
      tr.innerHTML = `
        <td class="mono">${i + 1}</td>
        <td>${def.name}</td>
        <td class="mono">${escapeHtml(displayInput)}</td>
        <td>${escapeHtml(tc.category)}</td>
        <td><span class="pill ${tc.expected ? "pill-pass" : "pill-fail"}">${tc.expected ? "ACCEPT" : "REJECT"}</span></td>
        <td>${actualHtml}</td>
        <td>${metricsHtml}</td>
        <td>${resultHtml}</td>
        <td><button type="button" class="btn btn-sm">Load</button></td>
      `;

      tr.querySelector("button").addEventListener("click", () => {
        switchMainTab("simulator");
        if (tc.profile === "brackets" && tc.options && typeof tc.options.ignoreNonDelim === "boolean") {
          els.toggleIgnore.checked = tc.options.ignoreNonDelim;
        }
        selectProfile(tc.profile, tc.input);
      });

      els.testsTbody.appendChild(tr);
    });

    if (executeAll) {
      els.testSummary.classList.remove("hidden", "all-pass", "has-fail");
      els.testSummary.classList.add(failed === 0 ? "all-pass" : "has-fail");
      els.testSummary.textContent =
        failed === 0
          ? `✓ All ${passed} / ${cases.length} automated test cases passed!`
          : `✗ ${passed} passed, ${failed} failed out of ${cases.length} test cases.`;
    } else {
      els.testSummary.classList.add("hidden");
    }
  }

  // ==================== TABS & EVENTS ====================
  function switchMainTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabName}`);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchMainTab(btn.dataset.tab));
    });

    document.querySelectorAll(".subtab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.subtab;
        document.querySelectorAll(".subtab").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".subtab-panel").forEach((p) => {
          p.classList.toggle("active", p.id === `subtab-${target}`);
        });
      });
    });

    els.btnRun.addEventListener("click", () => runAnalysis(true));
    els.inputString.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runAnalysis(true);
      }
    });
    els.btnClear.addEventListener("click", () => {
      els.inputString.value = "";
      runAnalysis(true);
      els.inputString.focus();
    });
    els.toggleIgnore.addEventListener("change", () => runAnalysis(true));

    els.btnReset.addEventListener("click", () => {
      stopPlayback();
      state.stepIdx = 0;
      renderCurrentStep();
    });
    els.btnPrev.addEventListener("click", () => {
      stopPlayback();
      if (state.stepIdx > 0) {
        state.stepIdx--;
        renderCurrentStep();
      }
    });
    els.btnNext.addEventListener("click", () => {
      stopPlayback();
      if (state.result && state.stepIdx < state.result.steps.length - 1) {
        state.stepIdx++;
        renderCurrentStep();
      }
    });
    els.btnEnd.addEventListener("click", () => {
      stopPlayback();
      if (state.result && state.result.ok) {
        state.stepIdx = state.result.steps.length - 1;
        renderCurrentStep();
      }
    });
    els.btnPlay.addEventListener("click", () => {
      if (state.timerId !== null) stopPlayback();
      else startPlayback();
    });

    els.speedRange.addEventListener("input", () => {
      state.speedMs = Number(els.speedRange.value);
      els.speedLabel.textContent = `${state.speedMs}ms`;
      if (state.timerId !== null) startPlayback();
    });

    // Keyboard shortcuts when not typing in input
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!document.getElementById("tab-simulator").classList.contains("active")) return;

      if (e.code === "Space") {
        e.preventDefault();
        if (state.timerId !== null) stopPlayback();
        else startPlayback();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        els.btnNext.click();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        els.btnPrev.click();
      } else if (e.key === "Home") {
        e.preventDefault();
        els.btnReset.click();
      } else if (e.key === "End") {
        e.preventDefault();
        els.btnEnd.click();
      }
    });
  }

  function init() {
    bindEvents();
    initTestSuite();
    selectProfile("brackets");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
