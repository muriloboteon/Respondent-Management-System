# Avaliação heurística: tela Respondents

Data: 30/12/2026. Base: 10 heurísticas de Nielsen e WCAG 2.2 AA. Nada foi corrigido.

## Resumo

- A base é boa: os filtros ativos ficam visíveis, a contagem é atualizada na hora e o cabeçalho e o nome ficam fixos.
- **O maior risco está nas ações:** é possível remover ou realocar pessoas que não aparecem na tela, sem desfazer.
- **A maior dificuldade de leitura está nos status:** a coluna Tech check mostra a mesma célula vazia para três situações diferentes.
- Foram 23 problemas: 1 de severidade 4, 5 de severidade 3, 9 de severidade 2 e 8 de severidade 1.

**Severidade:** 0 = não é problema · 1 = cosmético · 2 = menor · 3 = maior · 4 = grave, corrigir antes de lançar.

### Como foi avaliado

- Uma pessoa avaliadora (Claude), no navegador, em 1440 × 900, com os 30 respondentes de exemplo. O ideal são de 3 a 5 avaliadores.
- **V1** é a versão padrão. Seleção, ações em massa e painel de detalhes só existem na **V2** e foram avaliados nela.
- Os filtros foram vistos nas duas versões: painel lateral e popover.
- O zoom foi simulado pelo tamanho da janela: 720 × 450 (200%) e 320 × 256 (400%). O contraste e os alvos foram medidos na página.

## Os 5 problemas prioritários

Ordem: primeiro a severidade; em caso de empate, o impacto nos dados e a frequência.

### 1. Ações em massa atingem pessoas que não aparecem na tela

**Severidade 4** · V2 · Prevenção de erros (5), Visibilidade do estado (1)

- **O que acontece:** selecionei 3 pessoas e busquei "omar". A tela mostra só Omar, que não está selecionado, mas a barra continua com "3 selected". Assign e Remove agem sobre as 3 pessoas escondidas. A confirmação não traz nomes e avisa que não dá para desfazer.
- **Sinal extra:** o checkbox do cabeçalho aparece como parcialmente marcado, sem nenhuma linha visível selecionada.
- **Sugestão:** mostrar "3 selected · 3 hidden by search", com um atalho para vê-las. Na confirmação, listar os nomes e dizer quantos estão escondidos.

![Três selecionados e nenhum visível](table-usability-evidence/08-selecao-invisivel.jpg)
![Confirmação sem nomes](table-usability-evidence/10-remover-sem-nomes.jpg)

### 2. Editar com um filtro ativo faz a pessoa sumir, sem aviso e sem desfazer

**Severidade 3** · V1 e V2 · Visibilidade do estado (1), Controle e liberdade (3)

- **O que acontece:** com o filtro "Qualification is Qualified", mudei Jessica Moore para Disqualified. A linha sumiu na hora, e James Owens ocupou o lugar dela. Não houve aviso, e Ctrl+Z não teve efeito. A única pista foi a contagem, que passou de 26 para 25.
- **Risco:** um clique na opção errada pode não ser percebido.
- **Sugestão:** manter a linha até a próxima mudança de filtro ou mostrar "Jessica Moore is now Disqualified and hidden by the filter · Undo".

![Antes: Jessica Moore na linha 3](table-usability-evidence/06-antes-de-editar.jpg)
![Depois: a linha sumiu](table-usability-evidence/07-linha-sumiu.jpg)

### 3. As colunas de status não mostram o status

**Severidade 3** · V1 e V2 · Reconhecer em vez de lembrar (6), Visibilidade do estado (1)

- **O que acontece:** filtrei por "Tech check is Attempted". Apareceram 5 pessoas, **todas com a célula Tech check vazia**. "Attempted", "Not sent" e "Not set" têm a mesma aparência: nada. Só "Completed" tem ícone.
- **Agravante:** cinco colunas (Async activities, Tech check, Consent form, Repeat Respondent e Favorite) têm só um ícone no cabeçalho. O nome depende do mouse parado em cima.
- **Sugestão:** mostrar uma etiqueta curta para cada status que exige ação, como "Attempted", e deixar vazio só o que não se aplica. Pôr texto no cabeçalho ou testar os ícones antes.

![Filtro Attempted com a coluna vazia](table-usability-evidence/04-tech-check-attempted-vazio.jpg)

### 4. Com zoom, as colunas ficam fora de alcance

**Severidade 3** · V1 e V2 · WCAG 1.4.10 e 1.4.4

- **A 400%:** com o menu do projeto aberto, a tabela não aparece: sua largura é 0. Com o menu fechado, o número e o nome ocupam toda a largura. Rolar para o lado não revela **nenhuma outra coluna**.
- **A 200%:** o cabeçalho deixa de ser fixo e some ao rolar. Com o menu aberto, sobram 90 px para todas as outras colunas. O painel Filters cobre a tabela.
- **Sugestão:** em telas estreitas, recolher o menu do projeto, soltar a coluna Respondent e manter o cabeçalho fixo.

![400%, menu aberto: a tabela não aparece](table-usability-evidence/24-zoom-400-menu-aberto.jpg)
![400%, rolado para o lado: só o nome aparece](table-usability-evidence/25-zoom-400-rolado.jpg)
![200%: sem cabeçalho ao rolar](table-usability-evidence/22-zoom-200-sem-cabecalho.jpg)
![200%: o painel Filters cobre a tabela](table-usability-evidence/23-zoom-200-filtros.jpg)

### 5. A área mais nobre da tabela tem pouca informação útil

**Severidade 3** · V1 e V2 · Estética e minimalismo (8), Eficiência (7)

- **O que acontece:** em 1440 px cabem 6 colunas, e o conteúdo ocupa 3,3 telas de largura. Entre elas está Screener, que mostra o mesmo texto cortado, "Respondent.io scre…", nas 30 linhas. Os status, o e-mail e os segmentos ficam fora da vista.
- **Detalhe:** no modo View only, o mesmo nome aparece inteiro na mesma largura. O corte só ocorre no modo de edição.
- **Sugestão:** definir uma ordem padrão pela tarefa principal, por exemplo: nome, qualificação, entrevista, papel e status. Mover ID e Screener para depois e corrigir o corte.

![Tabela ao abrir](table-usability-evidence/01-tabela-padrao.jpg)

## Lista completa

Todos os itens são **fatos observados**. O que depende de usuário está na seção de hipóteses.

### Filtros

| # | Sev. | O que acontece | Critério | Sugestão | Evidência |
|---|---|---|---|---|---|
| 6 | 2 | **Dois "limpar" com alcances diferentes.** "Clear", ao lado dos filtros, mantém a busca. "Clear filters", na tela sem resultados, limpa também a busca. | Consistência (4) | Chamar o segundo de "Clear search and filters" | [14](table-usability-evidence/14-clear-mantem-busca.jpg) |
| 7 | 2 | **"Not sent" e "Not set"** aparecem juntos no filtro Tech check, sem explicação. | Linguagem do usuário (2) | Trocar "Not set" por "No information" ou unir os dois | [05](table-usability-evidence/05-filtro-popover.jpg) |
| 8 | 1 | **A mesma regra tem dois nomes.** Com 3 países, o painel diz "is", e o filtro acima da tabela diz "is any of". | Consistência (4) | Usar "is any of" nos dois | [15](table-usability-evidence/15-is-e-is-any-of.jpg) |
| 9 | 1 | **Nada diz como os filtros se somam.** Entre campos diferentes vale "e"; entre valores do mesmo campo, "ou". | Visibilidade (1) | Texto curto no painel: "Matches all filters" | [16](table-usability-evidence/16-nove-filtros.jpg) |
| 10 | 1 | **A ordem se inverte.** O filtro mais novo fica no topo do painel, mas no fim da lista acima da tabela. | Consistência (4) | Usar a mesma ordem | [15](table-usability-evidence/15-is-e-is-any-of.jpg) |

### Busca e ordenação

| # | Sev. | O que acontece | Critério | Sugestão | Evidência |
|---|---|---|---|---|---|
| 11 | 2 | **Ordem decrescente começa pelos vazios.** Em Interviews, as 23 primeiras linhas ficam vazias, e as 7 com sessão vão para o fim. | Correspondência com o esperado (2) | Deixar os vazios sempre no fim | [12](table-usability-evidence/12-ordem-decrescente-vazios.jpg) |
| 12 | 2 | **Buscar um ID não encontra ninguém.** "1024" é o ID de Amelia, visível na tabela, mas a resposta é "No respondents found". O campo avisa que busca só nome e e-mail. | Prevenção de erros (5) | Incluir o ID na busca ou dizer onde ela procurou | [14](table-usability-evidence/14-clear-mantem-busca.jpg) |
| 13 | 2 | **A busca se perde ao trocar de página.** Fui a Upcoming Interviews e voltei: filtros e ordenação foram mantidos. Busca, seleção (V2) e posição da rolagem se perderam. | Consistência (4) | Manter ao menos busca e rolagem | [antes](table-usability-evidence/13a-antes-de-sair-da-pagina.jpg), [depois](table-usability-evidence/13b-depois-de-voltar.jpg) |
| 14 | 1 | **A seta do hover parece ordenação ativa.** Com Respondent ordenado, passar o mouse em Screener mostra a mesma seta, só mais clara. | Visibilidade (1) | Usar um ícone neutro (↕) no hover | [14](table-usability-evidence/14-clear-mantem-busca.jpg) |

### Leitura

| # | Sev. | O que acontece | Critério | Sugestão | Evidência |
|---|---|---|---|---|---|
| 15 | 2 | **Muito texto cortado:** 16 de 30 e-mails e 25 respostas em "Main reason…". O texto completo depende do mouse. | Reconhecer (6) | Alargar o e-mail e revisar o espaço reservado ao botão de editar | [26](table-usability-evidence/26-emails-cortados.jpg) |
| 16 | 1 | **Restos de etiquetas** aparecem à esquerda dos números quando a tabela rola para o lado. | Estética (8) | Cobrir a borda da coluna fixa | [04](table-usability-evidence/04-tech-check-attempted-vazio.jpg) |

### Seleção e ações

| # | Sev. | O que acontece | Critério | Sugestão | Evidência |
|---|---|---|---|---|---|
| 17 | 3 | **Assign troca a sessão de quem já tinha uma (V2).** Ana Costa saiu da Session 2 para a Session 1, e o aviso disse só "3 respondents added". Chloe Dubois, desqualificada, também foi alocada. Não há Undo. | Prevenção de erros (5) | Avisar "1 will be moved from Session 2; 1 is disqualified" e oferecer Undo | [09](table-usability-evidence/09-atribuicao-invisivel.jpg) |
| 18 | 2 | **Remover não tem volta** e não informa se a pessoa tem entrevista marcada. O texto é o mesmo para todos (visto no código). | Controle e liberdade (3) | Citar a entrevista na confirmação e oferecer Undo | [20](table-usability-evidence/20-remover-um.jpg) |

### Estados

| # | Sev. | O que acontece | Critério | Sugestão | Evidência |
|---|---|---|---|---|---|
| 19 | 2 | **Projeto vazio sem orientação.** Aparece só uma linha com "+". Nada diz que dá para digitar, colar de uma planilha ou enviar um arquivo. | Ajuda (10) | Título, uma frase e as três formas de adicionar | [17](table-usability-evidence/17-projeto-vazio.jpg) |

### Acessibilidade

| # | Sev. | O que acontece | Critério | Sugestão | Evidência |
|---|---|---|---|---|---|
| 20 | 2 | **O carregamento não é anunciado.** "Loading respondents…" está escondido do leitor de tela, e a região de status fica vazia. | WCAG 4.1.3 | Anunciar o início e o fim | [18](table-usability-evidence/18-carregando.jpg) |
| 21 | 1 | **Borda do campo de busca fraca:** 1,90:1; o mínimo é 3:1. | WCAG 1.4.11 | Escurecer a borda | [01](table-usability-evidence/01-tabela-padrao.jpg) |
| 22 | 1 | **"PII" no cabeçalho** tem 4,27:1 em 11 px; o mínimo é 4,5:1. | WCAG 1.4.3 | Escurecer o texto | [26](table-usability-evidence/26-emails-cortados.jpg) |
| 23 | 1 | **A alça de largura das colunas** tem 10 px; o mínimo é 24 px. | WCAG 2.5.8 | Ampliar a área ou dar outra forma de ajustar | [21](table-usability-evidence/21-zoom-200.jpg) (a medida é a 100%) |

Os problemas de teclado e foco estão em [keyboard-a11y-report.md](keyboard-a11y-report.md) e não foram repetidos aqui.

## O que já funciona bem

- **Filtros:** o botão fica ao lado da busca, cada opção mostra a contagem, e dá para limpar um ou todos. A coluna filtrada ganha um ícone, e os filtros continuam depois de recarregar a página.
- **Leitura:** o cabeçalho e o nome ficam fixos em 100% de zoom. O alinhamento à esquerda é adequado: os únicos números são identificadores, não quantidades.
- **Ordenação:** a coluna e a direção ficam visíveis, com uma só ordenação por vez.
- **Seleção (V2):** a quantidade é clara e também é anunciada. "Selecionar todos" com busca ativa marca só as pessoas visíveis (9 de 30).
- **Detalhes (V2):** abrir e fechar mantém busca, ordenação e seleção. A rolagem continua igual ao abrir.
- **Edição:** um clique só seleciona a célula, o que evita mudanças acidentais.
- **Sem resultados e View only:** mensagem clara com botão de saída, e etiqueta "View only" no título.
- **Acessibilidade:** a cor nunca é a única informação, os cabeçalhos estão associados às células pelos papéis de `grid`, e a contagem dos filtros é anunciada. Para ordenar, o clique vale em todo o cabeçalho, não só no texto de 16 px.

## Resultado por heurística

| Heurística | Situação | Problemas |
|---|---|---|
| 1. Visibilidade do estado | Precisa de atenção | 1, 2, 3, 9, 14 |
| 2. Linguagem do usuário | Boa, com ajustes | 7, 11 |
| 3. Controle e liberdade | **Fraca** | 2, 18 |
| 4. Consistência | Boa, com ajustes | 6, 8, 10, 13 |
| 5. Prevenção de erros | **Fraca** | 1, 12, 17 |
| 6. Reconhecer em vez de lembrar | Precisa de atenção | 3, 15 |
| 7. Eficiência | Boa, com ajustes | 5 |
| 8. Estética e minimalismo | Boa, com ajustes | 5, 16 |
| 9. Recuperação de erros | Boa no que existe | Falta o estado de erro (fora do escopo) |
| 10. Ajuda | Precisa de atenção | 19 |

## Hipóteses para validar com usuários

Nenhuma destas é um problema confirmado.

| # | Hipótese | Como testar | Sinal de que é verdade |
|---|---|---|---|
| H1 | As pessoas não reconhecem os ícones de Tech check, Async activities e Repeat Respondent. | Mostrar o cabeçalho e perguntar o que cada um significa | Menos de 4 em 5 acertam |
| H2 | Célula vazia é lida como "não fez", mesmo quando houve tentativa. | "Quem precisa de ajuda com o tech check?" | Ignoram quem tem "Attempted" |
| H3 | A contagem no rodapé não é notada ao filtrar. | "Quantas pessoas qualificadas há no Canadá?" | Contam as linhas ou demoram a achar |
| H4 | As pessoas não sabem se dois filtros se somam ou se alternam. | Aplicar dois filtros e pedir que expliquem o resultado | Explicações diferentes |
| H5 | O popover é mais rápido que o painel para um filtro; o painel é melhor para vários. | A mesma tarefa nas duas versões, em ordem alternada | Diferença de tempo e de erros |
| H6 | O número da linha é confundido com o ID. | "Diga o ID de Ana Costa" | Respondem com o número da linha |
| H7 | As primeiras colunas deveriam ser qualificação, entrevista e status. | Pedir que ordenem as colunas pela rotina delas | Screener e ID vão para o fim |
| H8 | As pessoas não percebem que podem digitar ou colar na linha "+". | "Adicione estas 5 pessoas", com uma planilha aberta | Procuram só o botão Upload |
| H9 | As pessoas esperam que a seleção seja limpa ao filtrar. | Selecionar, filtrar e perguntar quem será removido | Citam só quem está visível |

## Fora do escopo e não testado

- **Fora do escopo:** paginação, estado de erro ao carregar ou salvar, Upload e More actions sem ação, conteúdo de Pre-work e Consent form na V2. O estado de erro ainda precisa ser desenhado.
- **Não testado:** leitor de tela real, zoom do próprio navegador, listas com milhares de pessoas, views salvas e abrir o painel de detalhes com um filtro ativo (testado só com busca).
