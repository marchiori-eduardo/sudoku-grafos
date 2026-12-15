# Sudoku como Coloração de Grafos

Atividade 4 de Matemática Discreta (UTFPR). O Sudoku 9×9 é modelado como um grafo com **81 vértices e 810 arestas**, e a resolução é feita por **coloração de grafos com DSatur + backtracking**.

🔗 **Acesse:** https://marchiori-eduardo.github.io/sudoku-grafos/
📄 **Relatório:** [RELATORIO.md](RELATORIO.md)
👥 **Alunos:** Eduardo Lima Marchiori, Arthur Maldonado Silvestre e Eiji Hirahata Felix de Sa

## Funcionalidades

- Escolha de 17 a 81 pistas e geração aleatória de tabuleiros (sempre com solução; opcionalmente com solução única)
- Resolução por coloração de grafos, mostrando o tempo de execução, as tentativas e os retrocessos
- Pistas e números encontrados com visual diferente; "modo cores"
- Animação passo a passo da coloração, incluindo os retrocessos
- Visualização do grafo (layouts circular e tabuleiro) com destaque dos 20 vizinhos de cada vértice
- Comparação entre DSatur + backtracking, backtracking sequencial e DSatur guloso
- Verificação de unicidade e validação nas 810 arestas
- Modo manual com detecção de conflitos
- Responsivo (computador e celular), tema claro e escuro

## Estrutura

```
index.html          página
css/estilo.css      estilos
js/grafo.js         modelo do grafo (vértices, arestas, validação)
js/algoritmos.js    DSatur + backtracking, sequencial, guloso, unicidade
js/gerador.js       geração de tabuleiros
js/visualGrafo.js   desenho do grafo em <canvas>
js/app.js           interface
```

## Rodar localmente

Não tem dependências. Basta abrir o `index.html` no navegador ou servir a pasta:

```powershell
python -m http.server 8000
```
