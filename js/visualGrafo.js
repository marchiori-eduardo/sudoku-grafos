/*
 * visualGrafo.js — Desenho do grafo do Sudoku em <canvas>
 *
 * Duas disposições:
 *  - 'circular':  os 81 vértices em um círculo, agrupados por bloco 3x3.
 *                 Arestas de linha e coluna viram cordas; as de bloco, arcos
 *                 voltados para o centro.
 *  - 'tabuleiro': cada vértice na posição da sua célula. Arestas de linha e
 *                 coluna são desenhadas como arcos (para não se sobreporem)
 *                 e arestas de bloco como segmentos retos.
 */
(function (global) {
  'use strict';

  const { N, adj, arestas, linha, coluna, bloco, tipoAresta } = global.Grafo;
  const COR_TIPO = { linha: '#3b82f6', coluna: '#f97316', bloco: '#22c55e' };
  const tipos = arestas.map(([u, v]) => tipoAresta(u, v));

  function cssVar(nome) {
    return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  }

  function criar(canvas, op = {}) {
    const ctx = canvas.getContext('2d');
    let layout = 'circular';
    let filtros = { linha: true, coluna: true, bloco: true };
    let cores = new Array(N).fill(0);
    let pistas = new Array(N).fill(0);
    let conflitos = new Set();
    let selecionado = -1;
    let atual = -1, atualTipo = 'atribui';
    let pos = [];           // posições dos vértices em pixels CSS
    let raio = 6;
    let largura = 0;
    let pendente = false;

    function calcularPosicoes() {
      const L = largura;
      pos = new Array(N);
      if (layout === 'circular') {
        const R = L * 0.43, cx = L / 2, cy = L / 2;
        const lacuna = 1.6;                       // espaço entre blocos
        const total = N + 9 * lacuna;
        let k = 0;
        for (let b = 0; b < 9; b++) {
          const br = Math.floor(b / 3) * 3, bc = (b % 3) * 3;
          for (let i = 0; i < 9; i++) {
            const v = (br + Math.floor(i / 3)) * 9 + bc + (i % 3);
            const ang = (2 * Math.PI * (k + b * lacuna)) / total - Math.PI / 2;
            pos[v] = [cx + R * Math.cos(ang), cy + R * Math.sin(ang)];
            k++;
          }
        }
        raio = Math.max(4, L * 0.016);
      } else {
        const m = L * 0.06, passo = (L - 2 * m) / 8;
        for (let v = 0; v < N; v++) pos[v] = [m + coluna(v) * passo, m + linha(v) * passo];
        raio = Math.max(5, passo * 0.26);
      }
    }

    function tracarAresta(u, v, t) {
      const [x1, y1] = pos[u], [x2, y2] = pos[v];
      ctx.moveTo(x1, y1);
      if (layout === 'tabuleiro' && t !== 'bloco') {
        // arco: deslocamento perpendicular proporcional à distância
        const d = Math.hypot(x2 - x1, y2 - y1);
        const off = d * 0.28;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const cx = t === 'linha' ? mx : mx - off;
        const cy = t === 'linha' ? my - off : my;
        ctx.quadraticCurveTo(cx, cy, x2, y2);
      } else if (layout === 'circular' && t === 'bloco') {
        // vértices do mesmo bloco são vizinhos no círculo: a corda reta ficaria
        // escondida atrás deles, então a aresta é um arco puxado para o centro
        const c = largura / 2;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const r = Math.hypot(mx - c, my - c) || 1;
        const puxa = raio * 3 + Math.hypot(x2 - x1, y2 - y1) * 0.9;
        ctx.quadraticCurveTo(mx + ((c - mx) / r) * puxa, my + ((c - my) / r) * puxa, x2, y2);
      } else {
        ctx.lineTo(x2, y2);
      }
    }

    function desenhar() {
      pendente = false;
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largura, largura);
      if (!pos.length) return;

      const temSel = selecionado >= 0;
      const alfaBase = temSel ? 0.05 : (layout === 'circular' ? 0.13 : 0.16);

      // 1) arestas de fundo, agrupadas por tipo (um path por tipo = rápido)
      ctx.lineWidth = 1;
      for (const t of ['linha', 'coluna', 'bloco']) {
        if (!filtros[t]) continue;
        ctx.beginPath();
        for (let i = 0; i < arestas.length; i++) {
          if (tipos[i] !== t) continue;
          tracarAresta(arestas[i][0], arestas[i][1], t);
        }
        ctx.strokeStyle = COR_TIPO[t];
        // os arcos de bloco são curtos: precisam de mais opacidade para aparecer
        const realce = layout === 'circular' && t === 'bloco' ? 4 : 1;
        ctx.globalAlpha = alfaBase * realce;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 2) arestas do vértice selecionado, em destaque
      if (temSel) {
        ctx.lineWidth = 2;
        for (const w of adj[selecionado]) {
          const t = tipoAresta(selecionado, w);
          if (!filtros[t]) continue;
          ctx.beginPath();
          tracarAresta(selecionado, w, t);
          ctx.strokeStyle = COR_TIPO[t];
          ctx.globalAlpha = 0.9;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 3) arestas em conflito (mesma cor nas duas pontas)
      if (conflitos.size) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#dc2626';
        ctx.beginPath();
        for (let i = 0; i < arestas.length; i++) {
          const [u, v] = arestas[i];
          if (cores[u] && cores[u] === cores[v]) tracarAresta(u, v, tipos[i]);
        }
        ctx.stroke();
      }

      // 4) vértices
      const corCartao = cssVar('--cartao') || '#fff';
      const corBorda = cssVar('--borda-forte') || '#1e293b';
      const corTexto2 = cssVar('--texto-2') || '#64748b';
      const vizinhos = temSel ? new Set(adj[selecionado]) : null;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(raio * 1.1)}px system-ui, sans-serif`;

      for (let v = 0; v < N; v++) {
        const [x, y] = pos[v];
        const c = cores[v];
        const apagado = temSel && v !== selecionado && !vizinhos.has(v);
        ctx.globalAlpha = apagado ? 0.35 : 1;
        ctx.beginPath();
        ctx.arc(x, y, raio, 0, Math.PI * 2);
        ctx.fillStyle = c ? cssVar('--c' + c) : corCartao;
        ctx.fill();
        ctx.lineWidth = pistas[v] ? 2.2 : 1;
        ctx.strokeStyle = pistas[v] ? corBorda : (c ? 'rgba(0,0,0,.25)' : corTexto2);
        ctx.stroke();
        if (c && raio >= 7) {
          ctx.fillStyle = '#fff';
          ctx.fillText(String(c), x, y + 0.5);
        }
      }
      ctx.globalAlpha = 1;

      // 5) anéis: selecionado e vértice atual da animação
      function anel(v, cor, larg) {
        const [x, y] = pos[v];
        ctx.beginPath();
        ctx.arc(x, y, raio + 4, 0, Math.PI * 2);
        ctx.lineWidth = larg;
        ctx.strokeStyle = cor;
        ctx.stroke();
      }
      if (temSel) anel(selecionado, '#f59e0b', 3);
      if (atual >= 0) anel(atual, atualTipo === 'remove' ? '#dc2626' : '#2563eb', 3);
    }

    function agendar() {
      if (pendente) return;
      pendente = true;
      requestAnimationFrame(desenhar);
    }

    function redimensionar() {
      const dpr = window.devicePixelRatio || 1;
      largura = canvas.clientWidth;
      if (!largura) return;
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(largura * dpr);
      calcularPosicoes();
      desenhar();
    }

    new ResizeObserver(redimensionar).observe(canvas);

    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      let melhor = -1, dist = Infinity;
      for (let v = 0; v < N; v++) {
        const d = Math.hypot(pos[v][0] - x, pos[v][1] - y);
        if (d < dist) { dist = d; melhor = v; }
      }
      const alvo = dist <= Math.max(raio * 2, 14) ? melhor : -1;
      if (op.aoSelecionar) op.aoSelecionar(alvo);
    });

    return {
      definirEstado(novasCores, novasPistas) {
        cores = novasCores.slice();
        pistas = novasPistas.slice();
        conflitos = global.Grafo.verticesEmConflito(cores);
        agendar();
      },
      definirSelecionado(v) { selecionado = v; agendar(); },
      definirAtual(v, tipo) { atual = v; atualTipo = tipo || 'atribui'; agendar(); },
      definirLayout(nome) { layout = nome; calcularPosicoes(); agendar(); },
      definirFiltro(tipo, ligado) { filtros[tipo] = ligado; agendar(); },
      redesenhar: agendar,
    };
  }

  global.VisualGrafo = { criar, COR_TIPO };
})(window);
