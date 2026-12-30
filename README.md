# Claude's Cycles, interactive

[Português](README.pt-BR.md)

A static web page about "Claude's Cycles", Donald Knuth's 2026 note on splitting a directed graph into three Hamiltonian cycles. You can choose the size `m`, see the cycles drawn layer by layer and check that the rule works.

The graph has `m³` vertices `(i, j, k)`. Each vertex has three arrows, and each arrow adds 1 to one coordinate, modulo `m`. The question is whether all the arrows can be split into three cycles that each visit every vertex once.

## Run it

Open `index.html` in a browser, or serve the folder with `python3 -m http.server 8000`. The page loads MathJax from a CDN to draw the formulas.

## Check it

```bash
node test.js
```

The test confirms three separate Hamiltonian cycles for `m` from 3 to 7. It also confirms that the rule for odd `m` fails when `m` is even. It is a check of those sizes, not a proof for every `m`.

## Files

| File | What it does |
|---|---|
| `engine.js` | The graph, the routing rules, the tables for even `m` and the cycle check. No page code |
| `app.js` | The page: layer view and two comparison charts |
| `test.js` | The check above |
| `k2.c` | The offline search in C that found the tables for even `m`, up to `m = 8` |
| `k2.rs` | The same search in Rust, with no limit on `m` |

The page itself is in Portuguese.
