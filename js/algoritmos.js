/*
 * algoritmos.js — Algoritmos de coloração de grafos aplicados ao Sudoku
 *
 * Três estratégias são implementadas para comparação:
 *
 *  1. 'dsatur'     — DSatur (Brélaz, 1979) com retrocesso (backtracking).
 *                    A cada passo escolhe o vértice não colorido de maior
 *                    GRAU DE SATURAÇÃO (quantidade de cores distintas já
 *                    usadas pelos vizinhos). Empate: maior grau no subgrafo
 *                    dos vértices ainda não coloridos.
 *  2. 'sequencial' — Backtracking "ingênuo": colore os vértices na ordem
 *                    fixa 0, 1, 2, ..., 80 (linha por linha).
 *  3. 'guloso'     — DSatur guloso SEM retrocesso: atribui a menor cor
 *                    disponível e nunca volta atrás. É rápido, mas pode
 *                    falhar — mostra por que o backtracking é necessário.
 *
 * Representação interna (eficiente):
 *  - cores[v]          cor atual do vértice v (0 = sem cor)
 *  - cont[v*10 + c]    quantos vizinhos de v têm a cor c
 *  - proibidas[v]      máscara de bits com as cores usadas pelos vizinhos
 *                      (bit c ligado => cor c proibida para v)
 *  - grauLivre[v]      quantos vizinhos de v ainda estão sem cor
 */
(function (global) {
  'use strict';

  const { N, adj } = global.Grafo;
  const TODAS = 0b1111111110; // bits 1..9

  // popcount para máscaras de 10 bits
  const POP = new Uint8Array(1024);
  for (let i = 1; i < 1024; i++) POP[i] = POP[i >> 1] + (i & 1);

  const agora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function embaralhar(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Cria a estrutura de estado e aplica as pistas (vértices pré-coloridos). */
  function criarEstado(pistas) {
    const cores = new Int8Array(N);
    const cont = new Uint8Array(N * 10);
    const proibidas = new Uint16Array(N);
    const grauLivre = new Uint8Array(N);
    for (let v = 0; v < N; v++) grauLivre[v] = adj[v].length;

    function pintar(v, c) {
      cores[v] = c;
      const a = adj[v];
      for (let i = 0; i < a.length; i++) {
        const w = a[i];
        if (cont[w * 10 + c]++ === 0) proibidas[w] |= (1 << c);
        grauLivre[w]--;
      }
    }

    function despintar(v) {
      const c = cores[v];
      cores[v] = 0;
      const a = adj[v];
      for (let i = 0; i < a.length; i++) {
        const w = a[i];
        if (--cont[w * 10 + c] === 0) proibidas[w] &= ~(1 << c);
        grauLivre[w]++;
      }
    }

    // Aplica as pistas e detecta pistas contraditórias
    let consistente = true;
    for (let v = 0; v < N; v++) {
      const c = pistas[v];
      if (c) {
        if (proibidas[v] & (1 << c)) consistente = false;
        pintar(v, c);
      }
    }

    return { cores, proibidas, grauLivre, pintar, despintar, consistente };
  }

  /** Seleção DSatur: maior saturação, desempate por maior grau livre. */
  function escolherDSatur(E, ignorar) {
    let melhor = -1, melhorSat = -1, melhorGrau = -1;
    for (let v = 0; v < N; v++) {
      if (E.cores[v] !== 0 || (ignorar && ignorar[v])) continue;
      const s = POP[E.proibidas[v]];
      const g = E.grauLivre[v];
      if (s > melhorSat || (s === melhorSat && g > melhorGrau)) {
        melhor = v; melhorSat = s; melhorGrau = g;
      }
    }
    return melhor;
  }

  /** Seleção sequencial: primeiro vértice sem cor na ordem 0..80. */
  function escolherSequencial(E) {
    for (let v = 0; v < N; v++) if (E.cores[v] === 0) return v;
    return -1;
  }

  /**
   * Resolve o Sudoku por coloração com backtracking.
   *
   * @param {number[]} pistas  vetor de 81 posições (0 = vazio)
   * @param {object}   op
   *   estrategia:        'dsatur' | 'sequencial'
   *   coresAleatorias:   tenta as cores em ordem aleatória (usado pelo gerador)
   *   registrar:         guarda cada passo para animação
   *   contarAte:         para após encontrar esse nº de soluções (2 = teste de unicidade)
   *   limiteTentativas:  aborta após esse nº de atribuições de cor
   */
  function resolver(pistas, op = {}) {
    const estrategia = op.estrategia || 'dsatur';
    const contarAte = op.contarAte || 1;
    const limite = op.limiteTentativas || 5_000_000;
    const registrar = !!op.registrar;
    const LIMITE_PASSOS = 300_000;

    const t0 = agora();
    const E = criarEstado(pistas);
    const passos = registrar ? [] : null;
    let tentativas = 0, retrocessos = 0, solucoes = 0;
    let abortado = false, passosTruncados = false;
    let primeira = null;

    const escolher = estrategia === 'sequencial' ? escolherSequencial : escolherDSatur;
    const ordemBase = [1, 2, 3, 4, 5, 6, 7, 8, 9];

    function registra(v, c) {
      if (!passos) return;
      if (passos.length < LIMITE_PASSOS) passos.push(v, c);
      else passosTruncados = true;
    }

    function busca() {
      const v = escolher(E);
      if (v === -1) {                        // todos os vértices coloridos
        solucoes++;
        if (!primeira) primeira = Array.from(E.cores);
        return solucoes >= contarAte;
      }
      const livres = ~E.proibidas[v] & TODAS;
      if (!livres) return false;             // nenhuma cor disponível: beco sem saída
      const ordem = op.coresAleatorias ? embaralhar(ordemBase.slice()) : ordemBase;
      for (let i = 0; i < 9; i++) {
        const c = ordem[i];
        if (!(livres & (1 << c))) continue;
        if (++tentativas > limite) { abortado = true; return true; }
        E.pintar(v, c);
        registra(v, c);
        if (busca()) return true;
        E.despintar(v);
        registra(v, 0);
        retrocessos++;
      }
      return false;
    }

    if (E.consistente) busca();
    const tempoMs = agora() - t0;

    return {
      estrategia,
      sucesso: !!primeira,
      cores: primeira,
      solucoes,
      tentativas,
      retrocessos,
      abortado,
      tempoMs,
      passos,
      passosTruncados,
      consistente: E.consistente,
    };
  }

  /**
   * DSatur guloso, sem retrocesso. Cada vértice recebe a menor cor
   * disponível; se não houver cor, o vértice fica sem cor (falha).
   */
  function guloso(pistas, op = {}) {
    const t0 = agora();
    const E = criarEstado(pistas);
    const passos = op.registrar ? [] : null;
    const semCor = new Uint8Array(N);
    let tentativas = 0, falhas = 0;

    while (true) {
      const v = escolherDSatur(E, semCor);
      if (v === -1) break;
      const livres = ~E.proibidas[v] & TODAS;
      if (!livres) { semCor[v] = 1; falhas++; continue; }
      let c = 1;
      while (!(livres & (1 << c))) c++;
      tentativas++;
      E.pintar(v, c);
      if (passos) passos.push(v, c);
    }

    return {
      estrategia: 'guloso',
      sucesso: falhas === 0 && E.consistente,
      cores: Array.from(E.cores),
      solucoes: falhas === 0 ? 1 : 0,
      tentativas,
      retrocessos: 0,
      falhas,
      abortado: false,
      tempoMs: agora() - t0,
      passos,
      passosTruncados: false,
      consistente: E.consistente,
    };
  }

  /** Conta soluções até 2 (para saber se a solução é única). */
  function verificarUnicidade(pistas, limiteTentativas = 2_000_000) {
    const r = resolver(pistas, { estrategia: 'dsatur', contarAte: 2, limiteTentativas });
    return { solucoes: r.solucoes, abortado: r.abortado, tempoMs: r.tempoMs, tentativas: r.tentativas };
  }

  global.Algoritmos = { resolver, guloso, verificarUnicidade, embaralhar };
})(typeof window !== 'undefined' ? window : globalThis);
