# Claude's Cycles — WebApp Interativa

Aplicação web estática autônoma contendo a análise completa do artigo **"Claude's Cycles"** de Donald E. Knuth (Stanford CS, 2026), a discussão sobre simetrias ($C_3$ vs. $C_2$) e obstruções de paridade, além do simulador interativo e gráficos de validação.

## Conteúdo do Pacote
- `index.html`: Estrutura semântica com abas de navegação (Simulador & Gráficos, Análise & Validação, Simetria C3 vs. C2, Caso Par & Revisão) e renderização matemática via MathJax.
- `styles.css`: Estilização responsiva em tema escuro técnico.
- `engine.js`: Motor matemático em JavaScript puro (sem DOM) para o dígrafo de Cayley sobre $\mathbb{Z}_m^3$: regras de roteamento, tabelas verificadas para $m$ par e auditor de ciclos hamiltonianos.
- `app.js`: Interface: projeção em camadas de fibras $s = (i+j+k) \bmod m$ e dois gráficos comparativos em Canvas 2D.
- `test.js`: Verifica que a regra validada gera 3 ciclos hamiltonianos disjuntos em arcos para $m = 3..7$. Rode com `node test.js`.
- `k2.c`: Busca offline (C) que gerou as tabelas de $m$ par. Instruções de uso no comentário do topo do arquivo.

## Como Executar
Basta abrir o arquivo `index.html` diretamente em qualquer navegador moderno (ou servir a pasta via `python3 -m http.server 8000`).
