# Relatório — Atividade 4: Sudoku como Coloração de Grafos

**Disciplina:** Matemática Discreta — UTFPR
**Alunos:** Eduardo Lima Marchiori, Arthur Maldonado Silvestre e Eiji Hirahata Felix de Sa
**Data:** 15/12/2026
**Produto:** https://marchiori-eduardo.github.io/sudoku-grafos/ · **Código-fonte:** https://github.com/marchiori-eduardo/sudoku-grafos

---

## 1. Representação do Sudoku por meio da Teoria dos Grafos

O tabuleiro 9×9 foi modelado como um grafo simples não direcionado **G = (V, E)**:

| Elemento do Sudoku | Elemento do grafo |
|---|---|
| Célula (linha *i*, coluna *j*) | Vértice v = 9·i + j  (v ∈ {0, …, 80}) |
| Duas células na mesma linha, coluna ou bloco 3×3 | Aresta {u, v} |
| Números 1 a 9 | Cores 1 a 9 |
| Pistas iniciais | Vértices pré-coloridos (cor fixa) |
| Célula vazia | Vértice sem cor (valor 0 na matriz) |
| Sudoku resolvido | Coloração própria com 9 cores |

**Propriedades do grafo** (verificadas no código, em `js/grafo.js`):

- **|V| = 81** vértices.
- Cada vértice é adjacente a 8 vértices da sua linha, 8 da sua coluna e 4 do seu bloco que ainda não foram contados. Isso dá **grau 20** para todos os vértices, ou seja, o grafo é **20-regular**.
- Pelo Lema do Aperto de Mãos: |E| = (81 · 20) / 2 = **810 arestas**. São 324 de linha, 324 de coluna e 162 só de bloco.
- Cada linha, coluna e bloco forma um **clique K₉**, então qualquer coloração própria precisa de pelo menos 9 cores. Como um Sudoku resolvido é uma coloração com 9 cores, o **número cromático é χ(G) = 9**.

Resolver o Sudoku é exatamente **estender uma coloração parcial** (as pistas) até uma **coloração própria completa** com 9 cores. Coloração própria quer dizer que, para toda aresta {u, v} ∈ E, cor(u) ≠ cor(v).

No código, o grafo é guardado como **lista de adjacência** (`adj[v]` é a lista dos 20 vizinhos de v) e também como **lista de arestas** (as 810 arestas, usadas na validação e no desenho).

## 2. Algoritmo de coloração utilizado: DSatur com backtracking

### 2.1 Ideia

O **DSatur** (*Degree of Saturation*, Brélaz, 1979) é uma heurística clássica de coloração. O **grau de saturação** de um vértice é o número de **cores distintas** que já aparecem entre os seus vizinhos. A heurística colore sempre primeiro o vértice **mais saturado**, isto é, o mais restrito, o que tem menos opções. Em caso de empate, escolhe o vértice com mais vizinhos ainda sem cor.

Sozinho, o DSatur é guloso: escolhe uma cor e nunca volta atrás. Para garantir que sempre encontramos uma solução quando ela existe, ele foi combinado com **backtracking**. Quando um vértice fica sem nenhuma cor disponível (saturação 9), o algoritmo desfaz a última escolha e tenta a próxima cor.

### 2.2 Pseudocódigo

```
COLORIR(G, pistas):
    para cada vértice v com pista: cor[v] ← pista[v]
    retorne BUSCA()

BUSCA():
    v ← vértice sem cor de MAIOR saturação
        (empate: maior número de vizinhos sem cor)
    se não existe v: retorne VERDADEIRO          ▷ todos coloridos
    disponíveis ← {1..9} − {cor[w] : w vizinho de v}
    para cada c em disponíveis:
        cor[v] ← c                               ▷ tentativa
        se BUSCA(): retorne VERDADEIRO
        cor[v] ← 0                               ▷ retrocesso
    retorne FALSO                                ▷ nenhuma cor serve
```

### 2.3 Detalhes de implementação (`js/algoritmos.js`)

Para que cada passo seja rápido, o algoritmo mantém três estruturas que são atualizadas a cada vez que um vértice recebe ou perde uma cor:

- `cont[v][c]`: quantos vizinhos de v têm a cor c;
- `proibidas[v]`: uma **máscara de bits** com as cores usadas pelos vizinhos de v. A saturação é o número de bits ligados e as cores disponíveis são `~proibidas[v]`;
- `grauLivre[v]`: quantos vizinhos de v ainda estão sem cor (usado no desempate).

Colorir ou descolorir um vértice custa O(20), porque só os 20 vizinhos são atualizados. Escolher o próximo vértice custa O(81).

### 2.4 Algoritmos usados na comparação

O produto também implementa duas variações, para mostrar o efeito da heurística:

1. **Backtracking sequencial:** colore os vértices em ordem fixa (0, 1, …, 80), sem heurística.
2. **DSatur guloso (sem retrocesso):** escolhe sempre a menor cor disponível e nunca volta atrás. É rápido, mas pode travar.

**Resultados.** Foram usados 100 tabuleiros aleatórios por quantidade de pistas, com o código do próprio projeto rodando em Node.js:

| Pistas | DSatur + backtracking: tempo médio | DSatur: tentativas | Sequencial: tempo médio | Sequencial: tentativas | Sequencial interrompido (limite de 3 milhões) | Guloso resolveu |
|---|---|---|---|---|---|---|
| 17 | 0,18 ms | 186 | 97,9 ms | 255 165 | 5% | 38% |
| 20 | 0,54 ms | 598 | 70,2 ms | 181 065 | 3% | 28% |
| 25 | 0,12 ms | 124 | 8,7 ms | 23 895 | 0% | 32% |
| 30 | 0,07 ms | 69 | 1,8 ms | 4 646 | 0% | 38% |
| 40 | 0,04 ms | 41 | 0,1 ms | 154 | 0% | 92% |
| 50 | 0,04 ms | 31 | 0,0 ms | 41 | 0% | 100% |

O que os números mostram:
- O **DSatur com backtracking resolveu 100% dos tabuleiros**, sempre em menos de 1 ms em média.
- Com poucas pistas, a ordem fixa chega a fazer **mais de 1000 vezes mais tentativas**. Escolher o vértice mais restrito corta ramos inteiros da árvore de busca logo no começo.
- O guloso falha em boa parte dos tabuleiros com poucas pistas. Isso mostra que o **retrocesso é necessário**: colorir um grafo com exatamente χ(G) cores é um problema NP-completo no caso geral.

## 3. Geração dos tabuleiros (`js/gerador.js`)

1. Gera-se uma **coloração completa aleatória** do grafo, rodando o DSatur com as cores em ordem aleatória a partir do grafo vazio.
2. As células são apagadas (recebem 0) em **ordem aleatória** até sobrar a quantidade de pistas escolhida pelo usuário (de 17 a 81).

Como as pistas restantes são parte de uma coloração própria completa, o tabuleiro **sempre tem pelo menos uma solução**, como o enunciado exige.

**Opção "Exigir solução única".** Uma célula só é apagada se, depois disso, o tabuleiro continuar com **exatamente uma** solução. Para verificar, o mesmo algoritmo de coloração é executado até encontrar uma 2ª coloração; se ela não existir, a solução é única. O gerador faz várias rodadas em cerca de 1,5 s e guarda a melhor. Na prática chegamos a cerca de **21–22 pistas**, o que está de acordo com o resultado de 2012: tabuleiros únicos com 17 pistas existem, mas são raríssimos.

## 4. Validação da solução

Toda solução exibida passa pela função `validar` (`js/grafo.js`), que confere:

1. **As 810 arestas**: para cada aresta {u, v}, cor(u) ≠ cor(v). Esta é a definição de coloração própria.
2. **Completude**: os 81 vértices têm cor no intervalo 1..9.
3. **Preservação das pistas**: nenhum vértice pré-colorido mudou de cor.

A interface mostra o resultado como "**810/810 arestas válidas**" e um selo ✓ ou ✗. No modo manual, a mesma verificação marca em vermelho, no tabuleiro e no grafo, as arestas cujas duas pontas têm a mesma cor.

Os testes automáticos rodados durante o desenvolvimento geraram 700 tabuleiros (de 17 a 81 pistas) e conferiram que todas as soluções do DSatur passaram na validação e tinham exatamente a quantidade de pistas pedida.

## 5. O produto

Uma página web (HTML, CSS e JavaScript puro, sem dependências), publicada no GitHub Pages e responsiva para computador e celular. Funcionalidades:

**Obrigatórias**
- Escolha de 17 a 81 pistas (controle deslizante ou campo numérico);
- Botão **Gerar tabuleiro** (pistas aleatórias, sempre com solução);
- Botão **Resolver** usando coloração de grafos;
- Pistas (negrito, fundo cinza) e números encontrados pelo algoritmo (azul) com visual diferente;
- **Tempo de execução** do algoritmo, além do número de tentativas e de retrocessos;
- Gerar novos tabuleiros e repetir quantas vezes quiser.

**Adicionais**
- **Animação passo a passo** da coloração, com controle de velocidade, pausa e barra de progresso. Os retrocessos aparecem em vermelho;
- **Visualização do grafo** (81 vértices e 810 arestas) em dois layouts, *circular* e *tabuleiro*, com filtro por tipo de aresta (linha, coluna, bloco);
- Ao tocar em uma célula ou vértice: os **20 vizinhos** ficam destacados e aparecem a saturação e as cores disponíveis;
- **Modo cores**: cada número vira uma cor de verdade no tabuleiro;
- **Verificação de unicidade** da solução;
- **Comparação** entre os três algoritmos no tabuleiro atual;
- **Modo manual**: o usuário resolve sozinho (mouse, toque ou teclado), com detecção de conflitos;
- Tema claro e escuro automáticos.
