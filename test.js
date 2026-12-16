// Run: node test.js
const assert = require("assert");
const { simulateDigraph } = require("./engine.js");

for (const m of [3, 4, 5, 6, 7]) {
  const d = simulateDigraph(m, "validated");
  assert.ok(d.allHamiltonian, `m=${m} validated: lengths ${d.cycleLengths}, arcs ${d.usedArcCount}/${d.totalArcs}`);
  if (m % 2 === 0) assert.ok(!simulateDigraph(m, "knuth").allHamiltonian, `m=${m} knuth must fail`);
}
console.log("ok: validated rule gives 3 arc-disjoint Hamiltonian cycles for m = 3..7");
