// Run: node test.js
const assert = require("assert");
const { simulateDigraph } = require("./engine.js");

for (const m of [3, 4, 5, 6, 7]) {
  const d = simulateDigraph(m, "validated");
  assert.deepStrictEqual(d.cycleLengths, [d.total, d.total, d.total], `m=${m} lengths`);
  assert.strictEqual(d.usedArcCount, d.totalArcs, `m=${m} arcs disjoint`);
  for (const path of d.cycles) {
    const last = path[path.length - 1];
    assert.ok(last.ni === 0 && last.nj === 0 && last.nk === 0, `m=${m} cycle closes at origin`);
  }
}
console.log("ok: validated rule gives 3 arc-disjoint Hamiltonian cycles for m = 3..7");
