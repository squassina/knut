// ============================================================================
// Claude's Cycles — Motor Matemático (sem DOM; carregado no navegador e no Node)
// ============================================================================

const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

// Decomposições hamiltonianas para m par, encontradas offline por busca com trocas de
// cadeias de Kempe (preservam grau 1 por cor). Um dígito por vértice (i*m + j)*m + k,
// índice em PERMS. Verificadas por test.js.
const EVEN_TABLES = {
  4: "3342131025415130125110115435332404113132533112540033230514234301",
  6: "440540304143215101504440415505550545214525142051312235300003054210431545124454041433345115103141404313413515540352520410053145213502105212041334035355020025350042045102144202531521135143001513510404441252550221423035"
};

/**
 * Retorna a permutação sigma(i, j, k) = [d0, d1, d2] conforme a regra selecionada.
 */
function getPermutation(i, j, k, m, ruleMode) {
  const s = (i + j + k) % m;

  // Regra de Knuth / Claude; no modo "validated" também é usada para m ímpar
  if (ruleMode === "knuth" || (ruleMode === "validated" && m % 2 === 1)) {
    if (s === 0) return j === m - 1 ? [0, 1, 2] : [2, 1, 0];
    if (s === m - 1) return i === 0 ? [2, 1, 0] : [1, 2, 0];
    return i === m - 1 ? [2, 0, 1] : [1, 0, 2];
  }

  if (ruleMode === "c3_naive") {
    // Tentativa simétrica C3 ingênua (gera conflitos/fragmentação como analisado no texto)
    const f = (a, b, c) => {
      if (s === 0) return b === m - 1 ? 0 : 2;
      if (s === m - 1) return a === 0 ? 2 : 1;
      return a === m - 1 ? 2 : 1;
    };
    const d0 = f(i, j, k);
    const d1 = (f(j, k, i) + 1) % 3;
    const d2 = (f(k, i, j) + 2) % 3;
    // Resolve colisões locais para manter S3, o que fragmenta os ciclos globais
    const used = new Set([d0]);
    let r1 = d1;
    while (used.has(r1)) r1 = (r1 + 1) % 3;
    used.add(r1);
    let r2 = d2;
    while (used.has(r2)) r2 = (r2 + 1) % 3;
    return [d0, r1, r2];
  }

  // Modo "validated", m par (4 ou 6): tabela pré-computada
  return PERMS[Number(EVEN_TABLES[m][(i * m + j) * m + k])];
}

/**
 * Traça os 3 ciclos a partir de (0,0,0) e audita comprimentos, cobertura de arcos e visitas por fibra.
 */
function simulateDigraph(m, ruleMode) {
  const total = m * m * m;
  const cycles = [[], [], []];
  const cycleLengths = [0, 0, 0];
  const fiberVisits = [
    new Array(m).fill(0),
    new Array(m).fill(0),
    new Array(m).fill(0)
  ];
  const usedArcs = new Set();

  for (let c = 0; c < 3; c++) {
    let i = 0, j = 0, k = 0;
    const visited = new Set();
    for (let t = 0; t < total; t++) {
      const key = `${i},${j},${k}`;
      if (visited.has(key)) break;
      visited.add(key);

      const s = (i + j + k) % m;
      const perm = getPermutation(i, j, k, m, ruleMode);
      const dir = perm[c];

      let ni = i, nj = j, nk = k;
      if (dir === 0) ni = (i + 1) % m;
      else if (dir === 1) nj = (j + 1) % m;
      else nk = (k + 1) % m;

      cycles[c].push({ i, j, k, s, ni, nj, nk, dir, perm });
      fiberVisits[c][s]++;
      usedArcs.add(`${key}->${dir}`);

      i = ni; j = nj; k = nk;
    }
    cycleLengths[c] = cycles[c].length;
  }

  // Hamiltoniano: m³ passos, volta à origem e os 3 ciclos não repetem arcos
  const allHamiltonian = usedArcs.size === 3 * total && cycles.every(path => {
    const last = path[path.length - 1];
    return path.length === total && last.ni === 0 && last.nj === 0 && last.nk === 0;
  });
  return {
    m,
    total,
    cycles,
    cycleLengths,
    fiberVisits,
    usedArcCount: usedArcs.size,
    totalArcs: 3 * total,
    allHamiltonian
  };
}

if (typeof module !== "undefined") module.exports = { getPermutation, simulateDigraph };
