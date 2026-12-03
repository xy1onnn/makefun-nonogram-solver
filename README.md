# Deterministic Nonogram Solver

Entry for [Build the best nonogram solver, 2 December 2026](https://make.fun/bounty/nonogram-solver-01-run-20261202).

The solver uses line-consistency dynamic programming, two-color probing, and bounded deterministic search. It requires Node.js 22 and no external packages.

```sh
node main.ts /path/to/input /path/to/output
```

With no arguments, it reads `/input/iNN/puzzle.txt` and writes `/output/iNN/solution.txt`, according to the contest protocol.
