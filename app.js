const CYCLE_COLORS = ["#38bdf8", "#10b981", "#f59e0b"];

// ============================================================================
// Estado da Interface & Renderização
// ============================================================================

const state = {
  m: 4,
  rule: "validated",
  visible: [true, true, true],
  step: 64,
  playing: false,
  animTimer: null,
  hoveredNode: null,
  nodePositions: [],
  simData: null
};

const selectM = document.getElementById("select-m");
const selectRule = document.getElementById("select-rule");
const selectCycle = document.getElementById("select-cycle");
const sliderStep = document.getElementById("slider-step");
const stepLabel = document.getElementById("step-label");
const INSPECTOR_HINT = "Passe o mouse ou clique em um vértice na grade de fibras.";
const btnPlay = document.getElementById("btn-play");
const btnReset = document.getElementById("btn-reset");
const btnEnd = document.getElementById("btn-end");
const chkLoop = document.getElementById("chk-loop");

const fiberCanvas = document.getElementById("fiber-canvas");
const lengthCanvas = document.getElementById("chart-lengths");
const fibersChartCanvas = document.getElementById("chart-fibers");

function recomputeSimulation() {
  state.simData = simulateDigraph(state.m, state.rule);
  const maxSteps = state.simData.total;
  sliderStep.max = maxSteps;
  state.step = maxSteps;
  sliderStep.value = maxSteps;
  // Old hover belongs to the previous m or rule
  state.hoveredNode = null;
  document.getElementById("inspector-content").textContent = INSPECTOR_HINT;
  updateAuditPanel();
  renderAll();
}

function updateAuditPanel() {
  const d = state.simData;
  stepLabel.textContent = `${state.step} / ${d.total}`;

  const statusEl = document.getElementById("audit-status");
  if (d.allHamiltonian) {
    statusEl.textContent = "100% Hamiltoniano (3 × m³)";
    statusEl.className = "status-badge ok";
  } else {
    statusEl.textContent = "Não Hamiltoniano";
    statusEl.className = "status-badge fail";
  }

  const list = document.getElementById("audit-list");
  list.innerHTML = `
    <li data-cycle="0" role="button" tabindex="0" title="Clique para ligar/desligar"><span>Ciclo 0 (Azul):</span><strong>${d.cycleLengths[0]} / ${d.total}</strong></li>
    <li data-cycle="1" role="button" tabindex="0" title="Clique para ligar/desligar"><span>Ciclo 1 (Esmeralda):</span><strong>${d.cycleLengths[1]} / ${d.total}</strong></li>
    <li data-cycle="2" role="button" tabindex="0" title="Clique para ligar/desligar"><span>Ciclo 2 (Âmbar):</span><strong>${d.cycleLengths[2]} / ${d.total}</strong></li>
    <li><span>Cobertura de Arcos:</span><strong>${d.usedArcCount} / ${d.totalArcs}</strong></li>
    <li><span>Paridade de m:</span><strong>${d.m % 2 === 0 ? "Par (2 | m)" : "Ímpar (gcd(2,m)=1)"}</strong></li>
  `;
  syncCycleToggles();
}

// Liga/desliga ciclos: lista da auditoria + legenda da projeção ([data-cycle])
function syncCycleToggles() {
  document.querySelectorAll("[data-cycle]").forEach(el => {
    const on = state.visible[el.dataset.cycle];
    el.classList.toggle("off", !on);
    el.setAttribute("aria-pressed", String(on));
  });
  const shown = [0, 1, 2].filter(c => state.visible[c]);
  selectCycle.value = shown.length === 3 ? "all" : shown.length === 1 ? String(shown[0]) : "custom";
}

function toggleCycle(el) {
  const c = el.dataset.cycle;
  state.visible[c] = !state.visible[c];
  syncCycleToggles();
  renderFiberGraph();
}

document.addEventListener("click", e => {
  const el = e.target.closest("[data-cycle]");
  if (el) toggleCycle(el);
});
document.addEventListener("keydown", e => {
  const el = e.target.closest("[data-cycle]");
  if (el && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    toggleCycle(el);
  }
});

function renderFiberGraph() {
  const ctx = fiberCanvas.getContext("2d");
  const W = fiberCanvas.width;
  const H = fiberCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const d = state.simData;
  const m = d.m;
  const padX = 36;
  const padTop = 38;
  const padBottom = 26;
  const colWidth = (W - padX * 2) / m;
  const cellSize = Math.min((colWidth - 20) / m, (H - padTop - padBottom - 20) / m, 34);

  state.nodePositions = [];
  const posMap = {};

  // Desenha colunas das fibras s = 0 .. m-1
  for (let s = 0; s < m; s++) {
    const colX = padX + s * colWidth;
    ctx.fillStyle = "rgba(30, 41, 59, 0.45)";
    ctx.fillRect(colX + 4, padTop - 24, colWidth - 8, H - padTop - padBottom + 18);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Fibra s = ${s}`, colX + colWidth / 2, padTop - 8);

    const gridW = m * cellSize;
    const gridH = m * cellSize;
    const startX = colX + (colWidth - gridW) / 2 + cellSize / 2;
    const startY = padTop + (H - padTop - padBottom - gridH) / 2 + cellSize / 2;

    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        const k = (s - i - j + 2 * m) % m;
        const x = startX + j * cellSize;
        const y = startY + i * cellSize;
        const key = `${i},${j},${k}`;
        const node = { i, j, k, s, x, y, r: Math.max(3.5, cellSize * 0.22) };
        posMap[key] = node;
        state.nodePositions.push(node);
      }
    }
  }

  // Desenha arcos até o passo state.step
  const activeCycles = [0, 1, 2].filter(c => state.visible[c]);
  const all = activeCycles.length === 3;
  for (const c of activeCycles) {
    const path = d.cycles[c];
    const limit = Math.min(state.step, path.length);
    ctx.strokeStyle = CYCLE_COLORS[c];
    ctx.lineWidth = all ? 1.35 : 2.1;
    ctx.globalAlpha = all ? 0.65 : 0.9;

    for (let t = 0; t < limit; t++) {
      const edge = path[t];
      const p1 = posMap[`${edge.i},${edge.j},${edge.k}`];
      const p2 = posMap[`${edge.ni},${edge.nj},${edge.nk}`];
      if (!p1 || !p2) continue;

      const offset = (c - 1) * 2.2;
      ctx.beginPath();
      ctx.moveTo(p1.x + offset, p1.y + offset);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2 - (p2.x < p1.x ? 28 : 8);
      ctx.quadraticCurveTo(midX, midY, p2.x + offset, p2.y + offset);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Desenha vértices
  for (const node of state.nodePositions) {
    const isOrigin = node.i === 0 && node.j === 0 && node.k === 0;
    const isHovered = state.hoveredNode &&
      state.hoveredNode.i === node.i &&
      state.hoveredNode.j === node.j &&
      state.hoveredNode.k === node.k;

    ctx.beginPath();
    ctx.arc(node.x, node.y, isHovered ? node.r + 3 : node.r, 0, Math.PI * 2);
    ctx.fillStyle = isOrigin ? "#ffffff" : (isHovered ? "#38bdf8" : "#cbd5e1");
    ctx.fill();
    if (isOrigin || isHovered) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function renderLengthChart() {
  const ctx = lengthCanvas.getContext("2d");
  const W = lengthCanvas.width;
  const H = lengthCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const d = state.simData;
  const pad = { left: 48, right: 20, top: 24, bottom: 34 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  // Linha de meta m^3
  ctx.strokeStyle = "#475569";
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(W - pad.right, pad.top);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px Inter, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`Meta m³ = ${d.total}`, W - pad.right, pad.top - 6);
  ctx.fillText(`${d.total}`, pad.left - 8, pad.top + 4);
  ctx.fillText("0", pad.left - 8, H - pad.bottom);

  const barW = plotW / 5;
  for (let c = 0; c < 3; c++) {
    const val = d.cycleLengths[c];
    const ratio = val / d.total;
    const barH = ratio * plotH;
    const x = pad.left + (c + 0.6) * barW * 1.3;
    const y = H - pad.bottom - barH;

    ctx.fillStyle = CYCLE_COLORS[c];
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${val}`, x + barW / 2, y - 6);

    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`Ciclo ${c}`, x + barW / 2, H - pad.bottom + 18);
  }
}

function renderFibersChart() {
  const ctx = fibersChartCanvas.getContext("2d");
  const W = fibersChartCanvas.width;
  const H = fibersChartCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const d = state.simData;
  const m = d.m;
  const expectedPerFiber = m * m;
  const pad = { left: 44, right: 16, top: 24, bottom: 34 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  ctx.strokeStyle = "#475569";
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(W - pad.right, pad.top);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px Inter, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`m² = ${expectedPerFiber}`, W - pad.right, pad.top - 6);
  ctx.fillText(`${expectedPerFiber}`, pad.left - 6, pad.top + 4);
  ctx.fillText("0", pad.left - 6, H - pad.bottom);

  const groupW = plotW / m;
  const subBarW = (groupW - 10) / 3;

  for (let s = 0; s < m; s++) {
    const gx = pad.left + s * groupW + 5;
    for (let c = 0; c < 3; c++) {
      const count = d.fiberVisits[c][s];
      const barH = Math.min(1, count / expectedPerFiber) * plotH;
      const x = gx + c * subBarW;
      const y = H - pad.bottom - barH;
      ctx.fillStyle = CYCLE_COLORS[c];
      ctx.fillRect(x, y, subBarW - 1.5, barH);
    }
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`s=${s}`, gx + (groupW - 10) / 2, H - pad.bottom + 18);
  }
}

function renderAll() {
  renderFiberGraph();
  renderLengthChart();
  renderFibersChart();
}

// Eventos
selectM.addEventListener("change", () => {
  state.m = Number(selectM.value);
  recomputeSimulation();
});

selectRule.addEventListener("change", () => {
  state.rule = selectRule.value;
  recomputeSimulation();
});

selectCycle.addEventListener("change", () => {
  state.visible = [0, 1, 2].map(c => selectCycle.value === "all" || selectCycle.value === String(c));
  syncCycleToggles();
  renderFiberGraph();
});

function setStep(n) {
  state.step = n;
  sliderStep.value = n;
  stepLabel.textContent = `${n} / ${state.simData.total}`;
  renderFiberGraph();
}

sliderStep.addEventListener("input", () => setStep(Number(sliderStep.value)));

btnPlay.addEventListener("click", () => {
  if (state.playing) {
    state.playing = false;
    btnPlay.textContent = "Animar";
    cancelAnimationFrame(state.animTimer);
    return;
  }
  if (state.step >= state.simData.total) state.step = 1;
  state.playing = true;
  btnPlay.textContent = "Pausar";

  let lastTime = 0;
  function tick(ts) {
    if (!state.playing) return;
    if (ts - lastTime > 45) {
      lastTime = ts;
      if (state.step < state.simData.total) {
        setStep(state.step + 1);
      } else if (chkLoop.checked) {
        setStep(1);
      } else {
        state.playing = false;
        btnPlay.textContent = "Animar";
        return;
      }
    }
    state.animTimer = requestAnimationFrame(tick);
  }
  state.animTimer = requestAnimationFrame(tick);
});

btnReset.addEventListener("click", () => {
  state.playing = false;
  btnPlay.textContent = "Animar";
  setStep(1);
});

btnEnd.addEventListener("click", () => {
  state.playing = false;
  btnPlay.textContent = "Animar";
  setStep(state.simData.total);
});

function inspectAt(e) {
  const rect = fiberCanvas.getBoundingClientRect();
  const scaleX = fiberCanvas.width / rect.width;
  const scaleY = fiberCanvas.height / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;

  let closest = null;
  let minDist = 18;
  for (const node of state.nodePositions) {
    const dist = Math.hypot(node.x - mx, node.y - my);
    if (dist < minDist) {
      minDist = dist;
      closest = node;
    }
  }

  // nodePositions is rebuilt each render, so compare coordinates, not objects
  const nodeKey = (n) => n && `${n.i},${n.j},${n.k}`;
  if (nodeKey(closest) !== nodeKey(state.hoveredNode)) {
    state.hoveredNode = closest;
    const info = document.getElementById("inspector-content");
    if (closest) {
      const perm = getPermutation(closest.i, closest.j, closest.k, state.m, state.rule);
      const axisNames = ["i+1", "j+1", "k+1"];
      info.innerHTML = `
        <strong>Vértice (${closest.i}, ${closest.j}, ${closest.k})</strong> · Fibra <code>s = ${closest.s}</code><br/>
        Permutação <code>σ = "${perm.join("")}"</code><br/>
        • Ciclo 0 → <code>${axisNames[perm[0]]}</code><br/>
        • Ciclo 1 → <code>${axisNames[perm[1]]}</code><br/>
        • Ciclo 2 → <code>${axisNames[perm[2]]}</code>
      `;
    } else {
      info.textContent = INSPECTOR_HINT;
    }
    renderFiberGraph();
  }
}
// pointerdown covers a tap on touch screens, where there is no hover
fiberCanvas.addEventListener("pointermove", inspectAt);
fiberCanvas.addEventListener("pointerdown", inspectAt);

// Navegação por Abas
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => {
      b.classList.remove("active");
      b.setAttribute("aria-selected", "false");
    });
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Inicialização
recomputeSimulation();
