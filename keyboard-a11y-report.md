# Auditoria de teclado: tela Respondents

Data: 30/12/2026. Referência: WCAG 2.2 AA e ARIA APG. Nada foi corrigido.

## Nota: 65 / 100

- Todas as tarefas principais podem ser feitas só com teclado, e não há armadilha de foco.
- A tabela usa o modelo certo (`role="grid"`), e navegar, ordenar e editar nela funciona bem.
- **O maior problema é a perda do foco:** ao fechar 4 dos 5 diálogos testados, e depois de outras 5 ações, o foco some. Na maioria dos casos, o próximo Tab recomeça no topo da página.
- **O foco é quase invisível** nos menus da tabela (contraste de 1,07:1) e fraco na navegação lateral (1,33:1).
- Esta é uma nota interna, não uma certificação WCAG.

### Conta

| Item | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Pontos | 5 | 10 | 5 | 5 | 10 | 5 | 5 | 5 | 5 | 10 |

- Itens testados: **10 de 10**. Partes fora do escopo ou não testadas ficaram fora da avaliação de cada item.
- Soma: 3 itens que passam × 10 + 7 parciais × 5 = 30 + 35 = **65**. Sobre 100 possíveis = **65**.
- O teto de 39 não se aplica: nenhuma tarefa é impossível e não há armadilha.

### Como foi testado

- Navegador embutido, `localhost:5173`, janela de 1440 × 900, release V1 (a padrão), com as 20 colunas visíveis.
- Os filtros foram testados nas duas versões: painel lateral (padrão) e popover (`?filter=popover`).
- As teclas foram enviadas pelo navegador, e um registro na página anotou cada mudança de foco. Em alguns testes, o foco inicial foi posicionado por script, em locais que já tinham sido alcançados por teclado.

## Os 10 itens

| # | Item | Resultado | Evidência (teclas, esperado x obtido) |
|---|---|---|---|
| 1 | Alcance (2.1.1) | **Parcial** | Os botões que só aparecem no hover têm caminho por teclado: ⋮ da linha (Enter ou Shift+F10) e ⋮ da coluna (Alt+↓). **Falha:** as dicas que só abrem no hover. Na célula Consent form, Enter, Espaço e foco deveriam mostrar o nome do arquivo; nada aparece. |
| 2 | Sem armadilha (2.1.2) | **Passa** | Tab, Shift+Tab e Esc saem da tabela, dos campos, dos menus, dos popovers, dos painéis e dos diálogos. Com e-mail inválido, Tab mantém o foco no campo, mas Esc sai. |
| 3 | Ordem do foco (2.4.3) | **Parcial** | A ordem da página é lógica, e Shift+Tab a inverte corretamente. **Falhas:** (a) Tab em um menu ou popover aberto vai para "Projects", no topo, e o menu continua aberto; (b) o painel Filters abre com Enter, mas o foco fica no botão, a 5 Tabs do primeiro campo (6 com linhas na tabela). |
| 4 | Foco visível e não encoberto (2.4.7, 2.4.11) | **Parcial** | Tabela (5,3:1) e barra de ferramentas (3,8:1): bom. Nenhuma célula fica totalmente coberta pelo cabeçalho ou pela coluna fixa. **Falhas:** (a) o item focado nos menus da tabela só muda o fundo, com 1,07:1; (b) o anel da navegação lateral tem 1,33:1; (c) no painel Columns, Tab leva o foco a "Move Respondent Age" e ao checkbox dela, **totalmente escondidos** pelo rodapé. |
| 5 | Sem mudança inesperada (3.2.1, 3.2.2) | **Passa** | Digitar na busca e marcar filtros atualiza a tabela sem mover o foco. A contagem é anunciada ("26 of 30 respondents match"). |
| 6 | Nome, role e estado (4.1.2) | **Parcial** | Botões, checkboxes, `aria-sort`, `aria-expanded` e erros (`aria-invalid` + alerta) estão corretos. **Faltam:** indicar quais células são editáveis ou somente leitura e corrigir os menus de célula com busca, que são `dialog` com um `menu` dentro. |
| 7 | Alternativa ao arrastar (2.5.7) | **Parcial** | Por teclado há alternativa para tudo: ↑/↓ na alça de Columns, Move left/right no menu e Alt+←/→ para a largura. **Falta** uma alternativa com clique simples para **redimensionar** colunas e painéis, exigida pelo 2.5.7: com mouse, só arrastando (visto no código). |
| 8 | Modais e menus | **Parcial** | O foco entra, fica contido nos modais, e Esc fecha todos. Menus e popovers fechados com Esc devolvem o foco. **Falha:** Async activities, Tech check, Remove from project e problemas da colagem deixam o foco em `BODY`. Só o diálogo Delete column o devolve. |
| 9 | Tabela | **Parcial** | Detalhes na próxima seção. |
| 10 | Tarefas principais | **Passa** | Todas concluídas só com teclado. Lista na seção "Tarefas principais". |

### Item 9: a tabela

- **Tipo:** `role="grid"` puro, feito com `div`. Não é `<table>` nativa nem híbrida.
- **É o modelo certo?** Sim. São cerca de 20 colunas, com edição na célula e linha de entrada como em planilha. Uma `<table>` nativa criaria centenas de paradas de Tab.

| Ação | Teclas | Para onde vai o foco | Resultado |
|---|---|---|---|
| Navegar | setas, Home/End, Ctrl+Home/End | célula de destino, visível | Passa |
| Ordenar | Enter no cabeçalho | fica no cabeçalho; `aria-sort` atualiza | Passa, mas a ordem nova não é anunciada em uma região de status |
| Editar | Enter, F2 ou digitar | Enter: célula abaixo. Tab: próxima. Esc: mesma célula | Passa |
| Mover ou fixar coluna | Alt+↓ → item | volta ao cabeçalho | Passa |
| Excluir coluna | Alt+↓ → Delete column → confirmar | botão "+"; exclusão anunciada | Passa |
| **Ocultar coluna** | Alt+↓ → Hide column | **perdido (`BODY`)**, sem anúncio. O próximo Tab cai na primeira célula | **Falha** |
| Menu da linha: Rename, Interviews | Enter ou Shift+F10 | volta à célula | Passa |
| **Remover da linha** | Remove from project | **perdido**, tanto ao cancelar quanto ao confirmar | **Falha** |
| Seleção de linhas | n/a | só existe na V2 | Fora do escopo |
| Paginação | n/a | não existe: todas as linhas aparecem | Fora do escopo |

### Tarefas principais

| Tarefa | Concluída por teclado? | Observação |
|---|---|---|
| Buscar e limpar a busca | Sim | |
| Filtrar pelo painel | Sim | Foco inicial longe |
| Filtrar pelo popover, com lista e calendário | Sim | Tab sai com o popover aberto |
| Editar, trocar operador, remover e limpar pelos chips | Sim | O foco vai para um destino válido em todos os casos |
| Ordenar, mover, fixar e redimensionar colunas | Sim | |
| Ocultar coluna pelo menu | Sim | Perde o foco |
| Mostrar, ocultar, reordenar e buscar no painel Columns | Sim | Foco encoberto; "Hide" perde o foco |
| Criar, editar e excluir coluna | Sim | |
| Editar células, inclusive com erro de validação | Sim | |
| Adicionar respondente na linha de entrada | Sim | A inclusão não é anunciada |
| Colar várias linhas, desfazer e revisar problemas | Sim | Perde o foco ao desfazer e ao fechar a revisão |
| Renomear, atribuir a entrevista e favoritar | Sim | |
| Remover do projeto | Sim | Perde o foco |
| Ver Async activities e Tech check | Sim | Perde o foco ao fechar |

### Fora do escopo e não testado

- **Fora do escopo:** Prototype states, recursos que só existem na V2 (seleção, ações em massa, painel de detalhes, views salvas, CSV), paginação, e os botões Upload e More actions, que ainda não têm ação. O menu More actions abre, navega e fecha corretamente.
- **Não testado:** leitor de tela real, zoom de 200% e 400%, outros navegadores, reprodução de mídia dentro dos diálogos, e Backspace/Delete para limpar uma célula.
- **Teste parcial:** a colagem foi feita com um evento simulado, não com a área de transferência do sistema.

## Problemas de DESIGN (precisam da sua decisão)

| # | Prioridade | Problema | Opções | Minha recomendação |
|---|---|---|---|---|
| D1 | Alta | **Destino do foco** quando o elemento de origem some: ocultar coluna, remover respondente, "Hide" das colunas vazias, Undo e Dismiss. | Vizinho mais próximo, ou um ponto fixo | Coluna oculta → cabeçalho vizinho. Linha removida → mesma coluna na linha seguinte. "Hide" → busca do painel. Undo e Dismiss → célula de onde a pessoa veio |
| D2 | Alta | **Estilo do foco nos menus:** só um fundo lilás quase igual ao branco (1,07:1). | Fundo mais forte, anel interno, ou os dois | Manter o fundo e somar o anel interno roxo já usado na tabela |
| D3 | Alta | **Estilo do foco na navegação lateral:** anel lilás claro (1,33:1; o mínimo do critério 1.4.11 é 3:1). | Escurecer o token ou trocar pelo contorno padrão | Usar o contorno roxo padrão (3,8:1), para ter um só estilo de foco |
| D4 | Média | **Painéis Filters e Columns:** ao abrir, o foco fica no botão, e Esc não fecha o painel. | Mover o foco para o painel, ou manter | Mover para o primeiro campo e fechar com Esc, voltando ao botão |
| D5 | Média | **Filtro aberto por uma coluna:** ao fechar o painel, o foco vai para o botão Filters, não para a coluna. | Botão ou coluna de origem | Coluna de origem |
| D6 | Média | **Informação escondida no hover:** arquivo do Consent form, nome dos ícones do cabeçalho, textos cortados. | Mostrar a dica no foco da célula, ou deixar o texto visível | Mostrar no foco, com Esc para fechar |
| D7 | Média | **Muitas paradas antes da tabela:** cerca de 18 Tabs do topo até ela, sem atalho. | Link "Skip to table", ou manter | Adicionar o link. Também reduz o custo de qualquer perda de foco |
| D8 | Média | **Redimensionar sem arrastar:** com mouse, só há arrasto. | Item de menu, ou campo de largura | Itens "Wider" e "Narrower" no menu da coluna; para os painéis, um botão de largura |
| D9 | Baixa | **Linha de entrada:** as células de segmento recebem foco, mas Enter não faz nada. | Permitir editar, ou explicar | Permitir editar depois que houver nome |

**Modelo da tabela:** não precisa de decisão. Recomendo manter o `grid`.

## Problemas de IMPLEMENTAÇÃO

| # | Prioridade | Problema | Onde | Correção |
|---|---|---|---|---|
| I1 | Alta | Os diálogos não devolvem o foco. `dialog.close()` roda depois que o React já tirou o diálogo da página, então a devolução nativa não acontece. | [TechCheckDialog.tsx:75](src/components/TechCheckDialog.tsx:75), [SelfCaptureHistoryDialog.tsx:15](src/components/SelfCaptureHistoryDialog.tsx:15), [ConfirmDialog.tsx:25](src/components/ConfirmDialog.tsx:25), [PasteIssuesDialog.tsx:43](src/components/PasteIssuesDialog.tsx:43) | Um hook comum que guarda quem abriu e devolve o foco ao fechar |
| I2 | Alta | Depois de remover, o foco procura "Select all shown respondents", que não existe na V1. | [App.tsx:1075](src/App.tsx:1075); cancelar em [App.tsx:1069](src/App.tsx:1069) | Usar o destino de D1 e, ao cancelar, voltar à célula |
| I3 | Alta | Hide column: o foco vai para o cabeçalho, que é removido em seguida. | [App.tsx:716](src/App.tsx:716), [FloatingMenu.tsx:108](src/components/FloatingMenu.tsx:108) | Focar o cabeçalho vizinho e anunciar "Column hidden" |
| I4 | Alta | Tab sai do menu ou popover, que continua aberto. | [FloatingMenu.tsx:143](src/components/FloatingMenu.tsx:143), [EditableCell.tsx:388](src/components/EditableCell.tsx:388), [NewColumnPopover.tsx:45](src/components/NewColumnPopover.tsx:45), [FilterPopover.tsx:66](src/components/FilterPopover.tsx:66) | Menus: Tab fecha e devolve o foco. Popovers com campos: Tab circula dentro |
| I5 | Alta | O rodapé fixo do painel Columns encobre o item focado (2.4.11). | [app.css:1635](src/styles/app.css:1635), [ColumnsPanel.tsx:216](src/components/ColumnsPanel.tsx:216) | `scroll-padding-bottom` na área de rolagem, com a altura do rodapé |
| I6 | Alta | Indicador de foco fraco (aplica D2 e D3). | Menus: [app.css:375](src/styles/app.css:375). Anel: [tokens.css:71](src/styles/tokens.css:71), usado em [app.css:454](src/styles/app.css:454), [:468](src/styles/app.css:468) e [:527](src/styles/app.css:527) | Conforme sua decisão |
| I7 | Média | Undo e Dismiss somem com o foco neles. | [App.tsx:915](src/App.tsx:915), [App.tsx:916](src/App.tsx:916), [Toast.tsx:69](src/components/Toast.tsx:69) | Aplicar D1 |
| I8 | Média | O "Hide" das colunas vazias some com o foco nele. | [ColumnsPanel.tsx:219](src/components/ColumnsPanel.tsx:219) | Aplicar D1 |
| I9 | Média | As dicas só reagem ao mouse. | [Tooltip.tsx:105](src/components/Tooltip.tsx:105), [:151](src/components/Tooltip.tsx:151), [:187](src/components/Tooltip.tsx:187) | Abrir também quando a célula recebe o foco (D6) |
| I10 | Média | As células não dizem se são editáveis. | [RespondentsTable.tsx:673](src/components/RespondentsTable.tsx:673), [EntryRow.tsx:188](src/components/EntryRow.tsx:188) | `aria-readonly="true"` nas não editáveis e `aria-haspopup` nas que abrem opções |
| I11 | Baixa | Home, End e busca por letra não funcionam nos menus próprios. | [FloatingMenu.tsx:143](src/components/FloatingMenu.tsx:143), [:296](src/components/FloatingMenu.tsx:296), [EditableCell.tsx:388](src/components/EditableCell.tsx:388) | Adicionar as teclas, ou usar o menu do design system, que já as traz |
| I12 | Baixa | O menu de célula com busca é um `dialog` com um `menu` dentro. | [EditableCell.tsx:440](src/components/EditableCell.tsx:440), [:488](src/components/EditableCell.tsx:488) | Usar `combobox` + `listbox`, como já faz o popover de filtros |
| I13 | Baixa | Adicionar um respondente e ordenar não são anunciados em uma região de status. | [EntryRow.tsx](src/components/EntryRow.tsx), [RespondentsTable.tsx:247](src/components/RespondentsTable.tsx:247) | Mensagem curta em uma região `role="status"` |

## Especificação de teclado para o handoff

**Status:** ✅ funciona hoje · 🔧 a corrigir · 🎨 depende da sua decisão. As linhas 🎨 mostram o que recomendo.

| Componente | Tecla | Resultado | Status |
|---|---|---|---|
| Página | Tab / Shift+Tab | Navegação → cabeçalho → busca → Filters → chips → Columns → tabela → painel aberto | ✅ |
| Página | Tab (primeiro) | Mostra o link "Skip to table" | 🎨 D7 |
| Busca | digitar | Filtra sem mover o foco e anuncia a contagem | ✅ |
| Clear search | Enter | Limpa e volta ao campo | ✅ |
| Botões Filters e Columns | Enter / Espaço | Abre o painel, com o foco no primeiro campo | 🎨 D4 |
| Painel lateral | Esc | Fecha e volta ao elemento que o abriu | 🎨 D4, D5 |
| Divisor do painel | ← / → | Muda a largura em 16 px (Shift: 64 px) | ✅ (Shift não testado) |
| Painel Columns, alça | ↑ / ↓ | Move a coluna e anuncia a posição | ✅ |
| Painel Columns, checkbox | Espaço | Mostra ou oculta a coluna e anuncia | ✅ |
| Popover de filtro | ↑ / ↓, Enter | Percorre e escolhe; o foco fica na busca | ✅ |
| Popover de filtro | Esc | Fecha e volta ao botão ou chip | ✅ |
| Popover de filtro | Tab | Circula dentro do popover | 🔧 I4 |
| Calendário do filtro | ← / →, Enter | Muda o dia e seleciona | ✅ |
| Chip de filtro | Tab | Operador → valor → remover | ✅ |
| Chip de filtro, × | Enter | Remove, e o foco vai para Filters | ✅ |
| Tabela | Tab | Entra na última célula ativa: uma só parada, mais o ⋮ na coluna Respondent | ✅ |
| Tabela | setas | Célula vizinha, inclusive os cabeçalhos | ✅ |
| Tabela | Home / End | Início ou fim da linha | ✅ |
| Tabela | Ctrl+Home / Ctrl+End | Início ou fim da tabela | ✅ |
| Cabeçalho | Enter | Crescente → decrescente → sem ordem | ✅ |
| Cabeçalho | Alt+↓ | Abre o menu da coluna | ✅ |
| Cabeçalho | Alt+← / Alt+→ | Muda a largura em 10 px (Shift: 50 px) | ✅ (Shift não testado) |
| Cabeçalho "+" | Enter | Abre "New column", com o foco no nome | ✅ |
| Menu da coluna, Hide column | Enter | Oculta, foca o cabeçalho vizinho e anuncia | 🔧 I3 |
| Célula editável | Enter / F2 / digitar | Começa a editar | ✅ |
| Célula em edição | Enter | Salva e desce uma célula | ✅ |
| Célula em edição | Tab | Salva e vai para a próxima | ✅ |
| Célula em edição | Esc | Cancela e fica na célula | ✅ |
| Célula com valor inválido | Enter / Tab | Mantém a edição e anuncia o erro | ✅ |
| Célula com opções | Enter, ↑ / ↓, Enter | Abre, percorre, escolhe e volta à célula | ✅ |
| Célula com tags cortadas | Espaço / Esc | Mostra todas / fecha | ✅ |
| Célula com informação no hover | foco / Esc | Mostra a dica / esconde | 🎨 D6 |
| Favorite | Espaço | Liga ou desliga | ✅ |
| Célula Respondent | Enter / Shift+F10 | Abre o menu da linha | ✅ |
| Linha de entrada | Enter | Adiciona e continua na linha de entrada | ✅ |
| Linha de entrada | Tab | Adiciona e vai para a próxima célula do novo respondente | ✅ |
| Linha de entrada | Ctrl+V | Adiciona as linhas; se houver problemas, abre a revisão | ✅ (evento simulado) |
| Menu | ↑ / ↓, Enter | Percorre e aciona | ✅ |
| Menu | → / ← | Entra no submenu / volta | ✅ |
| Menu | Esc | Fecha e volta a quem abriu | ✅ |
| Menu | Tab | Fecha e devolve o foco | 🔧 I4 |
| Menu | Home / End / letra | Primeiro item / último / item com a letra | 🔧 I11 |
| Diálogo | ao abrir | Foco em Close ou Cancel | ✅ |
| Diálogo | Tab / Shift+Tab | Circula dentro do diálogo | ✅ |
| Diálogo | Esc, Close ou Cancel | Fecha e volta a quem abriu | 🔧 I1 |
| Remover respondente | Confirmar | Foco na mesma coluna da linha seguinte | 🔧 I2 |
| Aviso com ação | Tab | Alcança a ação; a contagem de tempo pausa durante o foco | ✅ (pausa vista no código) |
| Aviso, Undo ou Dismiss | Enter | Age e volta à célula de origem | 🔧 I7 |
