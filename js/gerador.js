/*
 * gerador.js — Geração de tabuleiros com quantidade de pistas escolhida
 *
 * Estratégia:
 *  1. Gera uma coloração completa e aleatória do grafo (um Sudoku resolvido),
 *     rodando o DSatur com ordem de cores aleatória a partir do grafo vazio.
 *  2. Apaga células em ordem aleatória até sobrarem as pistas pedidas.
 *
 * Como as pistas são um subconjunto de uma coloração própria completa, o
 * tabuleiro gerado SEMPRE tem pelo menos uma solução.
 *
 * Modo "solução única" (opcional): só apaga uma célula se, depois de apagada,
 * o tabuleiro continuar com exatamente uma solução. Abaixo de ~22-25 pistas
 * isso normalmente não é possível (lembre: o mínimo teórico é 17 e esses
 * tabuleiros são raríssimos), então o gerador informa quantas conseguiu.
 */
(function (global) {
  'use strict';

  const { N } = global.Grafo;
  const { resolver, verificarUnicidade, embaralhar } = global.Algoritmos;

  function solucaoAleatoria() {
    const r = resolver(new Array(N).fill(0), { estrategia: 'dsatur', coresAleatorias: true });
    return r.cores;
  }

  /** Uma tentativa de remoção mantendo a unicidade. */
  function removerMantendoUnica(solucao, numPistas) {
    const tabuleiro = solucao.slice();
    let restantes = N;
    for (const v of embaralhar([...Array(N).keys()])) {
      if (restantes === numPistas) break;
      const guardado = tabuleiro[v];
      tabuleiro[v] = 0;
      const u = verificarUnicidade(tabuleiro, 100_000);
      if (u.solucoes === 1 && !u.abortado) restantes--;
      else tabuleiro[v] = guardado; // apagar quebraria a unicidade: devolve
    }
    return { tabuleiro, restantes };
  }

  function gerar(numPistas, op = {}) {
    numPistas = Math.max(17, Math.min(81, Math.round(numPistas)));
    const t0 = performance.now();
    let solucao = solucaoAleatoria();
    let tabuleiro = solucao.slice();
    let restantes = N;
    let rodadas = 1;

    if (!op.unica) {
      const ordem = embaralhar([...Array(N).keys()]);
      for (let i = 0; i < N - numPistas; i++) tabuleiro[ordem[i]] = 0;
      restantes = numPistas;
    } else {
      // Várias rodadas (até ~1,5 s), guardando o tabuleiro com menos pistas
      const orcamentoMs = op.orcamentoMs || 1500;
      ({ tabuleiro, restantes } = removerMantendoUnica(solucao, numPistas));
      while (restantes > numPistas && performance.now() - t0 < orcamentoMs) {
        rodadas++;
        const s = solucaoAleatoria();
        const r = removerMantendoUnica(s, numPistas);
        if (r.restantes < restantes) { solucao = s; tabuleiro = r.tabuleiro; restantes = r.restantes; }
      }
    }

    return {
      tabuleiro,
      solucaoBase: solucao,
      rodadas,
      pistas: restantes,
      pedido: numPistas,
      alvoAtingido: restantes === numPistas,
      unica: !!op.unica,
      tempoMs: performance.now() - t0,
    };
  }

  global.Gerador = { gerar, solucaoAleatoria };
})(typeof window !== 'undefined' ? window : globalThis);
