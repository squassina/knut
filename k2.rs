// Busca offline de decomposições hamiltonianas para m par (gera EVEN_TABLES em engine.js).
//
// Uso:  rustc -O k2.rs && timeout 600 ./k2 <m> <semente> > out.txt
// Saída: uma permutação por vértice (i*m + j)*m + k, como "012 210 ...".
// Para engine.js: troque cada permutação pelo seu índice em PERMS e cole os dígitos em EVEN_TABLES[m].
// Depois rode `node test.js`.
//
// Método: início aleatório válido com paridade par do total de ciclos (trocas de Kempe preservam
// essa paridade), depois simulated annealing com trocas em cadeias de Kempe.
// Mesmo gerador e mesma ordem de sorteios de k2.c: a mesma semente dá a mesma tabela.
// Roda até achar; use timeout.

use std::process::exit;

const NONE: usize = usize::MAX;

struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
    fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
    fn unit(&mut self) -> f64 {
        (self.next() >> 11) as f64 * (1.0 / 9007199254740992.0)
    }
}

struct Graph {
    n: usize,
    nb: Vec<[usize; 3]>, // nb[v][d]: vizinho de v ao incrementar a coordenada d
    pr: Vec<[usize; 3]>, // pr[v][d]: vértice que chega em v pela direção d
}

impl Graph {
    fn new(m: usize) -> Graph {
        let n = m * m * m;
        let idx = |i: usize, j: usize, k: usize| (i * m + j) * m + k;
        let (mut nb, mut pr) = (vec![[0; 3]; n], vec![[0; 3]; n]);
        for i in 0..m {
            for j in 0..m {
                for k in 0..m {
                    let v = idx(i, j, k);
                    nb[v] = [idx((i + 1) % m, j, k), idx(i, (j + 1) % m, k), idx(i, j, (k + 1) % m)];
                    pr[v] = [idx((i + m - 1) % m, j, k), idx(i, (j + m - 1) % m, k), idx(i, j, (k + m - 1) % m)];
                }
            }
        }
        Graph { n, nb, pr }
    }
}

// sg[v][c]: direção que o ciclo c toma em v
type Assign = Vec<[usize; 3]>;

fn cycles(g: &Graph, sg: &Assign, c: usize) -> usize {
    let mut vis = vec![false; g.n];
    let mut count = 0;
    for s in 0..g.n {
        if !vis[s] {
            count += 1;
            let mut v = s;
            while !vis[v] {
                vis[v] = true;
                v = g.nb[v][sg[v][c]];
            }
        }
    }
    count
}

fn energy(g: &Graph, sg: &Assign) -> i64 {
    (cycles(g, sg, 0) + cycles(g, sg, 1) + cycles(g, sg, 2)) as i64 - 3
}

// Cada cor precisa ser uma bijeção: grau de entrada 1 em todo vértice
fn valid(g: &Graph, sg: &Assign) -> bool {
    if sg.iter().any(|p| p.iter().any(|&d| d > 2)) {
        return false;
    }
    (0..3).all(|c| {
        let mut indeg = vec![0u32; g.n];
        for v in 0..g.n {
            indeg[g.nb[v][sg[v][c]]] += 1;
        }
        indeg.iter().all(|&x| x == 1)
    })
}

// Troca as cores a e b ao longo da cadeia alternada que passa por u0
fn kempe(g: &Graph, sg: &mut Assign, u0: usize, a: usize, b: usize) {
    let mut chain = Vec::new();
    let mut u = u0;
    loop {
        chain.push(u);
        let x = g.nb[u][sg[u][a]];
        u = (0..3)
            .map(|d| (g.pr[x][d], d))
            .find(|&(p, d)| sg[p][b] == d)
            .expect("atribuição inválida")
            .0;
        if u == u0 {
            break;
        }
    }
    for &v in &chain {
        sg[v].swap(a, b);
    }
}

// Fatoração aleatória: emparelhamento perfeito aleatório (uma cor) e o 2-fator restante
// colorido alternadamente com as outras duas cores
fn random_start(g: &Graph, rng: &mut Rng) -> Assign {
    let n = g.n;
    let (mut match_in, mut match_out) = (vec![NONE; n], vec![NONE; n]);
    let mut ord: Vec<usize> = (0..n).collect();
    for v in (1..n).rev() {
        let r = rng.below(v + 1);
        ord.swap(v, r);
    }
    let (mut seen, mut par) = (vec![false; n], vec![NONE; n]);
    let (mut stk, mut dirs, mut off) = (vec![0; n + 1], vec![0; n + 1], vec![0; n + 1]);
    for &u0 in &ord {
        // DFS iterativa por caminho aumentante, com ordem de direções aleatória
        seen.iter_mut().for_each(|s| *s = false);
        let mut found = NONE;
        let mut top: isize = 0;
        stk[0] = u0;
        dirs[0] = 0;
        off[0] = rng.below(3);
        while top >= 0 {
            let t = top as usize;
            let u = stk[t];
            if dirs[t] == 3 {
                top -= 1;
                continue;
            }
            let d = (off[t] + dirs[t]) % 3;
            dirs[t] += 1;
            let x = g.nb[u][d];
            if seen[x] {
                continue;
            }
            seen[x] = true;
            par[x] = u;
            if match_in[x] == NONE {
                found = x;
                break;
            }
            top += 1;
            let t = top as usize;
            stk[t] = match_in[x];
            dirs[t] = 0;
            off[t] = rng.below(3);
        }
        if found == NONE {
            eprintln!("sem caminho aumentante");
            exit(1);
        }
        let mut x = found;
        loop {
            let u = par[x];
            let px = match_out[u];
            match_in[x] = u;
            match_out[u] = x;
            if u == u0 {
                break;
            }
            x = px;
        }
    }

    let mut perm = [0, 1, 2];
    for t in (1..3).rev() {
        let r = rng.below(t + 1);
        perm.swap(t, r);
    }
    let mut sg: Assign = vec![[3; 3]; n]; // 3 = ainda sem cor
    let mut used = vec![[false; 3]; n];
    for v in 0..n {
        for d in 0..3 {
            if g.nb[v][d] == match_out[v] {
                sg[v][perm[0]] = d;
                used[v][d] = true;
            }
        }
    }
    for v0 in 0..n {
        for d0 in 0..3 {
            if used[v0][d0] {
                continue;
            }
            let (mut v, mut d, col) = (v0, d0, 1);
            while !used[v][d] {
                used[v][d] = true;
                sg[v][perm[col]] = d;
                let x = g.nb[v][d];
                // o outro arco livre que entra em x
                let Some((nv, nd)) = (0..3).map(|e| (g.pr[x][e], e)).filter(|&(p, e)| !used[p][e]).last() else { break };
                used[nv][nd] = true;
                sg[nv][perm[3 - col]] = nd;
                // o outro arco livre que sai de nv
                let Some(ne) = (0..3).filter(|&e| !used[nv][e]).last() else { break };
                v = nv;
                d = ne;
            }
        }
    }
    sg
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let m: usize = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(0);
    let seed: i64 = match args.get(2).and_then(|s| s.parse().ok()) {
        Some(s) if m >= 3 => s,
        _ => {
            eprintln!("uso: ./k2 <m >= 3> <semente>");
            exit(1);
        }
    };
    let g = Graph::new(m);
    let mut rng = Rng(88172645463325252u64 ^ (seed as u64).wrapping_mul(2654435761));

    let mut sg = loop {
        let sg = random_start(&g, &mut rng);
        if !valid(&g, &sg) {
            eprintln!("início inválido");
            continue;
        }
        if energy(&g, &sg) % 2 == 0 {
            break sg;
        }
    };

    let mut e = energy(&g, &sg);
    let mut temp = 1.0f64;
    eprintln!("start E={e}");
    let mut it: u64 = 0;
    while e > 0 {
        let u = rng.below(g.n);
        let a = rng.below(3);
        let b = (a + 1 + rng.below(2)) % 3;
        let save = sg.clone();
        kempe(&g, &mut sg, u, a, b);
        let e2 = energy(&g, &sg);
        if e2 <= e || rng.unit() < (((e - e2) as f64) / temp).exp() {
            e = e2;
        } else {
            sg = save;
        }
        temp *= 0.99999;
        if temp < 0.15 {
            temp = 0.6;
        }
        if it % 1_000_000 == 0 {
            eprintln!("it {it} E={e}");
        }
        it += 1;
    }
    if !valid(&g, &sg) {
        eprintln!("BUG: resultado inválido");
        exit(1);
    }
    let out: Vec<String> = sg.iter().map(|p| format!("{}{}{}", p[0], p[1], p[2])).collect();
    println!("{} ", out.join(" "));
}
