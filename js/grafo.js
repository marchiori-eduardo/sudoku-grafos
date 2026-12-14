/*
 * grafo.js — Modelagem do Sudoku 9x9 como grafo G = (V, E)
 *
 *  - V: 81 vértices, um para cada célula. O vértice v corresponde à célula
 *       (linha = floor(v / 9), coluna = v mod 9).
 *  - E: existe aresta {u, v} quando u e v estão na mesma linha, na mesma
 *       coluna ou no mesmo bloco 3x3.
 *  - Cores: os números 1..9. A cor 0 significa "vértice ainda não colorido".
 *
 * Resolver o Sudoku = encontrar uma coloração própria com 9 cores que
 * respeite as cores pré-atribuídas (as pistas).
 */
(function (global) {
  'use strict';

  const N = 81;          // número de vértices
  const K = 9;           // número de cores

  const linha  = (v) => Math.floor(v / 9);
  const coluna = (v) => v % 9;
  const bloco  = (v) => Math.floor(linha(v) / 3) * 3 + Math.floor(coluna(v) / 3);

  function adjacentes(u, v) {
    return u !== v && (linha(u) === linha(v) || coluna(u) === coluna(v) || bloco(u) === bloco(v));
  }

  // Lista de adjacência e lista de arestas
  const adj = Array.from({ length: N }, () => []);
  const arestas = [];
  for (let u = 0; u < N; u++) {
    for (let v = u + 1; v < N; v++) {
      if (adjacentes(u, v)) {
        adj[u].push(v);
        adj[v].push(u);
        arestas.push([u, v]);
      }
    }
  }

  // Tipo de cada aresta (útil para a visualização)
  function tipoAresta(u, v) {
    if (linha(u) === linha(v)) return 'linha';
    if (coluna(u) === coluna(v)) return 'coluna';
    return 'bloco';
  }

  const graus = adj.map((l) => l.length);

  /**
   * Verifica se uma coloração é própria e completa e se preserva as pistas.
   * Retorna um relatório detalhado.
   */
  function validar(cores, pistas) {
    let arestasOk = 0;
    const conflitos = [];
    for (const [u, v] of arestas) {
      if (cores[u] !== 0 && cores[u] === cores[v]) conflitos.push([u, v]);
      else if (cores[u] !== 0 && cores[v] !== 0) arestasOk++;
    }
    let vazios = 0;
    let foraDoIntervalo = 0;
    for (let v = 0; v < N; v++) {
      if (cores[v] === 0) vazios++;
      else if (cores[v] < 1 || cores[v] > K) foraDoIntervalo++;
    }
    let pistasAlteradas = 0;
    if (pistas) {
      for (let v = 0; v < N; v++) if (pistas[v] !== 0 && pistas[v] !== cores[v]) pistasAlteradas++;
    }
    return {
      valido: conflitos.length === 0 && vazios === 0 && foraDoIntervalo === 0 && pistasAlteradas === 0,
      arestasOk,
      totalArestas: arestas.length,
      conflitos,
      vazios,
      pistasAlteradas,
    };
  }

  /** Conjunto de vértices em conflito (mesma cor em vértices adjacentes). */
  function verticesEmConflito(cores) {
    const s = new Set();
    for (const [u, v] of arestas) {
      if (cores[u] !== 0 && cores[u] === cores[v]) { s.add(u); s.add(v); }
    }
    return s;
  }

  global.Grafo = {
    N, K, adj, arestas, graus,
    linha, coluna, bloco, adjacentes, tipoAresta,
    validar, verticesEmConflito,
  };
})(typeof window !== 'undefined' ? window : globalThis);
