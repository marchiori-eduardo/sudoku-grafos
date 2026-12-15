/*
 * app.js — Interface: liga o tabuleiro, os botões, a animação e o grafo.
 */
(function () {
  'use strict';

  const { N, adj, linha, coluna, bloco, validar, verticesEmConflito } = window.Grafo;
  const { resolver, guloso, verificarUnicidade } = window.Algoritmos;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const NOMES = {
    dsatur: 'DSatur + backtracking',
    sequencial: 'Backtracking sequencial',
    guloso: 'DSatur guloso (sem retrocesso)',
  };
  const LIMITE_TENTATIVAS = 3_000_000;

  // ----------------------------------------------------------- estado
  const est = {
    pistas: new Array(N).fill(0),   // vértices pré-coloridos
    valores: new Array(N).fill(0),  // cores atuais exibidas
    origem: new Array(N).fill(''),  // 'pista' | 'algoritmo' | 'manual' | ''
    falhas: new Set(),              // vértices que o guloso não conseguiu colorir
    selecionado: -1,
    anim: null,
  };

  // ----------------------------------------------------------- elementos
  const elTab = $('#tabuleiro');
  const celulas = [];
  const elMsg = $('#mensagem');

  function montarTabuleiro() {
    for (let v = 0; v < N; v++) {
      const d = document.createElement('div');
      d.className = 'celula';
      d.dataset.idx = v;
      d.dataset.v = '0';
      d.tabIndex = -1;
      d.setAttribute('role', 'gridcell');
      if (coluna(v) === 2 || coluna(v) === 5) d.classList.add('borda-col');
      if (linha(v) === 2 || linha(v) === 5) d.classList.add('borda-lin');
      if (linha(v) === 8) d.classList.add('ultima-lin');
      d.addEventListener('click', () => selecionar(v === est.selecionado ? -1 : v));
      elTab.appendChild(d);
      celulas.push(d);
    }
    elTab.tabIndex = 0;
  }

  // ----------------------------------------------------------- grafo visual
  const visual = window.VisualGrafo.criar($('#canvasGrafo'), {
    aoSelecionar: (v) => selecionar(v),
  });

  // ----------------------------------------------------------- utilidades
  function fmtTempo(ms) {
    if (ms < 1) return ms.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' ms';
    if (ms < 1000) return ms.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' ms';
    return (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' s';
  }
  const fmtNum = (n) => n.toLocaleString('pt-BR');

  function mensagem(texto, tipo = '') {
    elMsg.textContent = texto;
    elMsg.className = 'mensagem' + (tipo ? ' ' + tipo : '');
  }

  function chip(c) {
    return `<span class="cores-chip" style="background:var(--c${c})" title="cor ${c}"></span>`;
  }

  // ----------------------------------------------------------- renderização
  function render(novos) {
    const conflitos = verticesEmConflito(est.valores);
    const viz = est.selecionado >= 0 ? new Set(adj[est.selecionado]) : null;
    for (let v = 0; v < N; v++) {
      const d = celulas[v];
      const val = est.valores[v];
      d.textContent = val ? String(val) : '';
      d.dataset.v = String(val);
      d.classList.toggle('pista', est.origem[v] === 'pista');
      d.classList.toggle('algoritmo', est.origem[v] === 'algoritmo');
      d.classList.toggle('manual', est.origem[v] === 'manual');
      d.classList.toggle('conflito', conflitos.has(v));
      d.classList.toggle('falha', est.falhas.has(v));
      d.classList.toggle('selecionada', v === est.selecionado);
      d.classList.toggle('vizinho', !!viz && viz.has(v));
      if (novos && novos.has(v)) {
        d.classList.remove('novo');
        void d.offsetWidth; // reinicia a animação CSS
        d.classList.add('novo');
      }
      d.setAttribute('aria-label', `Linha ${linha(v) + 1}, coluna ${coluna(v) + 1}: ${val || 'vazia'}`);
    }
    visual.definirEstado(est.valores, est.pistas);
    atualizarInfoVertice();
  }

  function atualizarInfoVertice() {
    const el = $('#infoVertice');
    const v = est.selecionado;
    if (v < 0) {
      el.innerHTML = 'Toque em uma célula ou em um vértice para ver seus <strong>20 vizinhos</strong>.';
      return;
    }
    const usadas = new Set();
    for (const w of adj[v]) if (est.valores[w]) usadas.add(est.valores[w]);
    const proprias = [...usadas].sort();
    const livres = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((c) => !usadas.has(c));
    const cor = est.valores[v];
    el.innerHTML =
      `<strong>Vértice v<sub>${v}</sub></strong> — linha ${linha(v) + 1}, coluna ${coluna(v) + 1}, bloco ${bloco(v) + 1} · ` +
      `grau <strong>20</strong> · cor: <strong>${cor ? chip(cor) + ' ' + cor : 'nenhuma'}</strong>` +
      (est.pistas[v] ? ' (pista)' : '') + '<br>' +
      `Saturação: <strong>${proprias.length}</strong> ${proprias.map(chip).join('')} · ` +
      `cores disponíveis: <strong>${livres.length ? livres.join(', ') : 'nenhuma'}</strong>`;
  }

  function selecionar(v) {
    est.selecionado = v;
    visual.definirSelecionado(v);
    render();
    if (v >= 0) celulas[v].focus({ preventScroll: true });
  }

  // ----------------------------------------------------------- métricas
  function limparMetricas() {
    $('#mTempo').textContent = '—';
    $('#mTentativas').textContent = '—';
    $('#mRetrocessos').textContent = '—';
    $('#mArestas').textContent = '—';
    $('#validacao').innerHTML = '';
  }

  function mostrarResultado(r) {
    $('#mTempo').textContent = fmtTempo(r.tempoMs);
    $('#mTentativas').textContent = fmtNum(r.tentativas);
    $('#mRetrocessos').textContent = fmtNum(r.retrocessos);
    mostrarValidacao(r);
  }

  function mostrarValidacao(r) {
    const val = validar(est.valores, est.pistas);
    $('#mArestas').textContent = `${val.arestasOk}/${val.totalArestas}`;
    const el = $('#validacao');
    if (val.valido) {
      el.innerHTML =
        `<span class="selo ok">✓ Coloração própria válida</span>` +
        `<ul><li>${val.totalArestas} arestas verificadas: extremidades com cores diferentes</li>` +
        `<li>81 vértices coloridos com cores de 1 a 9</li>` +
        `<li>Todas as ${est.pistas.filter(Boolean).length} pistas preservadas</li></ul>`;
    } else {
      const itens = [];
      if (r && r.abortado) itens.push(`Limite de ${fmtNum(LIMITE_TENTATIVAS)} tentativas atingido — o algoritmo foi interrompido`);
      if (r && r.falhas) itens.push(`${r.falhas} vértice(s) ficaram sem cor disponível (marcados no tabuleiro)`);
      if (val.conflitos.length) itens.push(`${val.conflitos.length} aresta(s) com a mesma cor nas duas pontas`);
      if (val.vazios) itens.push(`${val.vazios} vértice(s) sem cor`);
      el.innerHTML = `<span class="selo erro">✗ Coloração incompleta ou inválida</span><ul>${itens.map((t) => `<li>${t}</li>`).join('')}</ul>`;
    }
    return val;
  }

  // ----------------------------------------------------------- ações
  function carregarPistas(tab) {
    est.pistas = tab.slice();
    est.valores = tab.slice();
    est.origem = tab.map((c) => (c ? 'pista' : ''));
    est.falhas = new Set();
  }

  function gerar() {
    pararAnimacao();
    const n = Number($('#pistasNum').value) || 30;
    const unica = $('#unica').checked;
    if (unica) mensagem('Gerando tabuleiro com solução única…');
    setTimeout(() => {
      const g = window.Gerador.gerar(n, { unica });
      carregarPistas(g.tabuleiro);
      limparMetricas();
      $('#comparacao').innerHTML = '';
      mostrarUnicidade('');
      render(new Set(g.tabuleiro.map((c, i) => (c ? i : -1)).filter((i) => i >= 0)));
      if (unica && !g.alvoAtingido) {
        mensagem(`Com solução única só foi possível chegar a ${g.pistas} pistas (pedido: ${g.pedido}). ` +
          `Tabuleiros únicos com tão poucas pistas são raríssimos!`, 'erro');
      } else {
        mensagem(`Tabuleiro gerado com ${g.pistas} pistas${unica ? ' e solução única' : ''} em ${fmtTempo(g.tempoMs)}.`);
      }
    }, unica ? 30 : 0);
  }

  function executar(alg, registrar) {
    if (alg === 'guloso') return guloso(est.pistas, { registrar });
    return resolver(est.pistas, { estrategia: alg, registrar, limiteTentativas: LIMITE_TENTATIVAS });
  }

  function aplicarResultado(r) {
    const novos = new Set();
    est.falhas = new Set();
    for (let v = 0; v < N; v++) {
      if (est.pistas[v]) continue;
      const c = r.cores ? r.cores[v] : 0;
      est.valores[v] = c;
      est.origem[v] = c ? 'algoritmo' : '';
      if (c) novos.add(v);
      else if (r.estrategia === 'guloso') est.falhas.add(v);
    }
    return novos;
  }

  function resolverAgora() {
    pararAnimacao();
    const alg = $('#algoritmo').value;
    if (alg === 'sequencial') mensagem('Resolvendo…');
    setTimeout(() => {
      const r = executar(alg, false);
      const novos = aplicarResultado(r);
      render(novos);
      mostrarResultado(r);
      if (r.sucesso) {
        mensagem(`Resolvido com ${NOMES[alg]} em ${fmtTempo(r.tempoMs)}.`, 'ok');
      } else if (alg === 'guloso') {
        mensagem(`O guloso travou: ${r.falhas} vértice(s) ficaram sem cor. Sem retrocesso não dá — tente o DSatur + backtracking.`, 'erro');
      } else if (r.abortado) {
        mensagem('Limite de tentativas atingido. O backtracking sequencial é lento em tabuleiros difíceis — tente o DSatur.', 'erro');
      } else {
        mensagem('Este tabuleiro não tem solução.', 'erro');
      }
    }, alg === 'sequencial' ? 30 : 0);
  }

  function limpar() {
    pararAnimacao();
    carregarPistas(est.pistas);
    limparMetricas();
    render();
    mensagem('Solução apagada. As pistas foram mantidas.');
  }

  // ----------------------------------------------------------- animação
  const VELOCIDADES = [2, 4, 8, 15, 30, 60, 150, 400, 1200, 4000]; // passos por segundo

  function animar() {
    pararAnimacao();
    const alg = $('#algoritmo').value;
    const medido = executar(alg, false);         // execução "limpa" para medir o tempo
    const r = executar(alg, true);               // execução com registro dos passos
    const total = r.passos.length / 2;
    carregarPistas(est.pistas);
    limparMetricas();
    render();

    est.anim = { r, medido, total, passo: 0, acumulado: 0, ultimo: performance.now(), pausado: false, raf: 0 };
    $('#painelAnimacao').hidden = false;
    $('#animTotal').textContent = fmtNum(total);
    $('#animProgresso').max = total;
    $('#animPausar').textContent = '⏸ Pausar';
    mensagem(`Animando ${NOMES[alg]}: ${fmtNum(total)} passos` + (r.passosTruncados ? ' (mostrando os primeiros 300 mil)' : '') + '.');
    est.anim.raf = requestAnimationFrame(quadro);
  }

  function aplicarPasso(i) {
    const p = est.anim.r.passos;
    const v = p[2 * i], c = p[2 * i + 1];
    est.valores[v] = c;
    est.origem[v] = c ? 'algoritmo' : '';
    return [v, c];
  }

  function irPara(k) {
    // reconstrói o estado a partir das pistas, aplicando os k primeiros passos
    const a = est.anim;
    est.valores = est.pistas.slice();
    est.origem = est.pistas.map((c) => (c ? 'pista' : ''));
    let ult = [-1, 0];
    for (let i = 0; i < k; i++) ult = aplicarPasso(i);
    a.passo = k;
    visual.definirAtual(ult[0], ult[1] ? 'atribui' : 'remove');
    marcarAtual(ult[0], ult[1]);
    atualizarPainelAnim();
    render();
  }

  function marcarAtual(v, c) {
    celulas.forEach((d) => d.classList.remove('atual', 'retrocesso'));
    if (v >= 0) celulas[v].classList.add(c ? 'atual' : 'retrocesso');
  }

  function atualizarPainelAnim() {
    const a = est.anim;
    $('#animPasso').textContent = fmtNum(a.passo);
    $('#animProgresso').value = a.passo;
  }

  function quadro(t) {
    const a = est.anim;
    if (!a) return;
    const dt = Math.min(100, t - a.ultimo);
    a.ultimo = t;
    if (!a.pausado && a.passo < a.total) {
      const vel = VELOCIDADES[Number($('#animVelocidade').value) - 1];
      a.acumulado += (dt / 1000) * vel;
      const n = Math.floor(a.acumulado);
      if (n > 0) {
        a.acumulado -= n;
        let ult = [-1, 0];
        const novos = new Set();
        for (let i = 0; i < n && a.passo < a.total; i++) {
          ult = aplicarPasso(a.passo++);
          if (ult[1]) novos.add(ult[0]); else novos.delete(ult[0]);
        }
        marcarAtual(ult[0], ult[1]);
        visual.definirAtual(ult[0], ult[1] ? 'atribui' : 'remove');
        render(vel <= 60 ? novos : null);
        atualizarPainelAnim();
      }
    }
    if (a.passo >= a.total) { finalizarAnimacao(); return; }
    a.raf = requestAnimationFrame(quadro);
  }

  function finalizarAnimacao() {
    const a = est.anim;
    if (!a) return;
    cancelAnimationFrame(a.raf);
    if (a.passo < a.total) irPara(a.total);
    // mostra o resultado final completo (inclusive se os passos foram truncados)
    aplicarResultado(a.r);
    marcarAtual(-1, 0);
    visual.definirAtual(-1);
    render();
    mostrarResultado(a.medido);
    const alg = a.r.estrategia;
    mensagem(a.r.sucesso
      ? `Animação concluída: ${NOMES[alg]} — ${fmtNum(a.medido.tentativas)} tentativas, ${fmtNum(a.medido.retrocessos)} retrocessos.`
      : `Animação concluída: ${NOMES[alg]} não encontrou solução completa.`, a.r.sucesso ? 'ok' : 'erro');
    $('#animPausar').textContent = '⏸ Pausar';
    est.anim = null;
    $('#painelAnimacao').hidden = true;
  }

  function pararAnimacao() {
    if (!est.anim) return;
    cancelAnimationFrame(est.anim.raf);
    est.anim = null;
    marcarAtual(-1, 0);
    visual.definirAtual(-1);
    $('#painelAnimacao').hidden = true;
  }

  // ----------------------------------------------------------- unicidade e comparação
  function mostrarUnicidade(texto, tipo = '') {
    const el = $('#unicidade');
    el.textContent = texto;
    el.className = 'unicidade' + (tipo ? ' ' + tipo : '');
  }

  function checarUnicidade() {
    const u = verificarUnicidade(est.pistas, LIMITE_TENTATIVAS);
    const tempo = fmtTempo(u.tempoMs);
    if (u.abortado) mostrarUnicidade('Não foi possível concluir a verificação (limite de tentativas).', 'erro');
    else if (u.solucoes === 1) mostrarUnicidade(`✓ Solução única: não existe uma segunda coloração. Verificado em ${tempo}.`, 'ok');
    else if (u.solucoes >= 2) mostrarUnicidade(`Mais de uma solução: foram encontradas 2 colorações diferentes em ${tempo}.`, 'varias');
    else mostrarUnicidade('Este tabuleiro não tem solução.', 'erro');
  }

  function medir(alg) {
    // repete execuções rápidas para obter um tempo médio estável
    let r = executar(alg, false);
    if (r.tempoMs < 5) {
      const reps = 20;
      let soma = r.tempoMs;
      for (let i = 1; i < reps; i++) soma += executar(alg, false).tempoMs;
      r = { ...r, tempoMs: soma / reps, reps };
    }
    return r;
  }

  function comparar() {
    pararAnimacao();
    const el = $('#comparacao');
    el.innerHTML = '<p class="obs">Comparando…</p>';
    setTimeout(() => {
      const res = ['dsatur', 'sequencial', 'guloso'].map((a) => ({ alg: a, r: medir(a) }));
      const maxT = Math.max(...res.map((x) => x.r.tempoMs)) || 1;
      const linhas = res.map(({ alg, r }) => {
        const status = r.sucesso
          ? '<span class="ok">✓ resolveu</span>'
          : `<span class="falhou">✗ ${r.abortado ? 'limite' : r.falhas ? r.falhas + ' sem cor' : 'falhou'}</span>`;
        const larg = Math.max(2, Math.round((r.tempoMs / maxT) * 60));
        return `<tr><td>${NOMES[alg]}</td>` +
          `<td>${fmtTempo(r.tempoMs)}<span class="barra" style="width:${larg}px"></span></td>` +
          `<td>${fmtNum(r.tentativas)}</td><td>${fmtNum(r.retrocessos)}</td><td>${status}</td></tr>`;
      }).join('');
      const d = res[0].r, s = res[1].r;
      let obs = 'Tempos médios de 20 execuções quando a execução leva menos de 5 ms. ';
      if (d.sucesso && s.tentativas > d.tentativas) {
        obs += `Neste tabuleiro o DSatur fez ${fmtNum(Math.round(s.tentativas / Math.max(1, d.tentativas)))}× menos tentativas que a ordem fixa: escolher o vértice mais saturado poda a árvore de busca.`;
      }
      el.innerHTML = `<table><thead><tr><th>Algoritmo</th><th>Tempo</th><th>Tentativas</th><th>Retroc.</th><th>Resultado</th></tr></thead>` +
        `<tbody>${linhas}</tbody></table><p class="obs">${obs}</p>`;
    }, 30);
  }

  // ----------------------------------------------------------- modo manual
  function digitar(n) {
    const v = est.selecionado;
    if (v < 0) { mensagem('Selecione uma célula vazia para preencher.'); return; }
    if (est.pistas[v]) { mensagem('Essa célula é uma pista: a cor dela não pode mudar.', 'erro'); return; }
    pararAnimacao();
    est.valores[v] = n;
    est.origem[v] = n ? 'manual' : '';
    est.falhas.delete(v);
    render(n ? new Set([v]) : null);
    const conf = verticesEmConflito(est.valores);
    if (n && conf.has(v)) {
      mensagem(`Conflito: a cor ${n} já é usada por um vizinho de v${v}.`, 'erro');
    } else if (!est.valores.includes(0)) {
      const val = mostrarValidacao();
      if (val.valido) mensagem('🎉 Você resolveu! Coloração própria conferida nas 810 arestas.', 'ok');
    } else {
      mensagem('');
    }
  }

  function mover(dl, dc) {
    let v = est.selecionado;
    if (v < 0) v = 0;
    else v = ((linha(v) + dl + 9) % 9) * 9 + ((coluna(v) + dc + 9) % 9);
    selecionar(v);
  }

  // ----------------------------------------------------------- eventos
  function ligarEventos() {
    const range = $('#pistasRange'), num = $('#pistasNum'), out = $('#pistasValor');
    const sync = (val) => {
      const n = Math.max(17, Math.min(81, Math.round(Number(val) || 17)));
      range.value = n; num.value = n; out.textContent = n;
    };
    range.addEventListener('input', () => sync(range.value));
    num.addEventListener('change', () => sync(num.value));

    $('#btnGerar').addEventListener('click', gerar);
    $('#btnResolver').addEventListener('click', resolverAgora);
    $('#btnAnimar').addEventListener('click', animar);
    $('#btnLimpar').addEventListener('click', limpar);
    $('#btnUnicidade').addEventListener('click', checarUnicidade);
    $('#btnComparar').addEventListener('click', comparar);

    $('#animPausar').addEventListener('click', () => {
      if (!est.anim) return;
      est.anim.pausado = !est.anim.pausado;
      $('#animPausar').textContent = est.anim.pausado ? '▶ Continuar' : '⏸ Pausar';
    });
    $('#animPular').addEventListener('click', finalizarAnimacao);
    $('#animProgresso').addEventListener('input', (e) => {
      if (!est.anim) return;
      est.anim.pausado = true;
      $('#animPausar').textContent = '▶ Continuar';
      irPara(Number(e.target.value));
    });

    $('#modoCores').addEventListener('change', (e) => elTab.classList.toggle('cores', e.target.checked));

    $$('.segmentado button').forEach((b) => b.addEventListener('click', () => {
      $$('.segmentado button').forEach((x) => x.classList.toggle('ativo', x === b));
      visual.definirLayout(b.dataset.layout);
    }));
    $$('.filtros-arestas input').forEach((i) =>
      i.addEventListener('change', () => visual.definirFiltro(i.dataset.tipo, i.checked)));

    $$('#teclado button').forEach((b) => b.addEventListener('click', () => digitar(Number(b.dataset.n))));

    document.addEventListener('keydown', (e) => {
      const alvo = e.target;
      if (alvo instanceof Element && alvo.matches('input, select, textarea')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key >= '1' && e.key <= '9') { digitar(Number(e.key)); e.preventDefault(); }
      else if (e.key === '0' || e.key === 'Backspace' || e.key === 'Delete') { digitar(0); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { mover(-1, 0); e.preventDefault(); }
      else if (e.key === 'ArrowDown') { mover(1, 0); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { mover(0, -1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { mover(0, 1); e.preventDefault(); }
      else if (e.key === 'Escape') selecionar(-1);
    });

    // paleta de cores
    $('#paleta').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((c) => `<span style="background:var(--c${c})" title="cor ${c}">${c}</span>`).join('');
  }

  // ----------------------------------------------------------- início
  montarTabuleiro();
  ligarEventos();
  gerar();
})();
