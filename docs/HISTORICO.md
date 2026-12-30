# Histórico de mudanças

Diário das mudanças do app, versão por versão (até o build 295 estava no README). As versões novas ficam no topo da seção "Builds".

## Builds 296 a 365 (dez/2026)

- **Build 365:** em "Quem estoura até", na Conferência de ponto, uma lista nova: quem fica com menos de 11h de descanso até a entrada de amanhã se sair na hora escolhida (até que horas pode ficar, quanto descansaria, a que horas entra amanhã e a partir de que horas poderia entrar). Vale para quem ainda não bateu a saída, inclusive quem está no almoço ou ainda não tem batida porque não deu o horário; sai também na folha impressa por setor, e quem não tem escala lançada para amanhã é contado à parte. O alerta "Descanso até amanhã" passa a olhar também quem está no almoço. Só leitura da escala. Teste `ponto-descanso-amanha-365.js`.
- **Build 364:** "(férias)" ao lado do nome de quem está de férias em algum dia da semana aberta (pedido do Luiz em 30/12/2026): na prévia da escala, em "Quem pode trocar de turno" e na Análise de folgas (nos dias de férias). Só na tela: a ordem dos nomes, os horários, os dados da escala e a folha impressa não mudam. Teste `ferias-no-nome-364.js`.
- **Build 363:** nível novo "RH, só visualização" no Painel ADM (pedido do Luiz em 29/12/2026). Quem tem esse nível escolhe a loja numa lista no alto da tela e vê a escala, o Hoje, a conferência do ponto e o relatório do mês de todas as lojas, e pode imprimir. Não altera nada: os botões de mudar somem, o app não envia nada para a nuvem e o banco recusa qualquer gravação (arquivo `supabase/rh-so-ver-363.sql`). Abrir uma loja como RH também não cria setores que faltam nem deixa marca de impressão. Quando a cidade tem mais de uma conta, a mexida por último é a principal e as outras ficam separadas na lista. Arquivo novo `js/so-ver.js`, teste `rh-so-ver-363.js`.
- **Build 362:** a hora extra conta desde o primeiro minuto (pedido do Luiz: a empresa paga cada minuto). Antes, extra de até 10 min no dia ficava fora do resumo do mês, do banco de horas, do Relatório do mês, da conferência do dia e do PDF. Os meses já guardados também são recontados, porque o saldo do dia já estava salvo em minutos. Atraso e horas a menos continuam com os 10 min de tolerância. A escala não muda. Teste `extra-desde-1-min-362.js`.
- **Build 361:** na Conferência de ponto, os alertas de hoje param na hora em que o arquivo saiu do relógio (ou na última batida, quando o arquivo não diz a hora). Antes contavam até a hora do computador: com um arquivo das 15:24 aberto às 15:55, quem saiu para o almoço às 13:30 aparecia como atrasado sem o app ter como saber se já tinha voltado. O quadro "Alertas agora" diz até que hora foi contado. "Conferir como se fossem" continua aceitando qualquer hora. Teste `ponto-hora-do-arquivo-361.js`.
- **Build 360:** nível novo "Admin da loja" no Painel ADM. Quem tem esse nível vê só as contas da própria cidade, abre e edita as escalas delas (e o "Todos os turnos" só da cidade), mas não cria, muda, bloqueia nem apaga contas. O administrador geral continua vendo todas as lojas. Ninguém passa para o nível novo sozinho: o administrador escolhe no Painel ADM. No banco: função `admin_loja_de` e as regras de escalas, links, histórico e perfis (arquivo `supabase/admin-da-loja-360.sql`). A escala não muda. Teste `admin-da-loja-360.js`.
- **Build 359:** os pontos de atenção saíram do fim da tela e ficam entre a Configuração da semana e a Prévia da escala (pedido do Luiz). É uma linha só, com a contagem das 4 semanas, que abre ao tocar; a lista grande rola por dentro. Sem ponto de atenção, a linha some. Não sai na impressão. Erros de lei e informações de feriado continuam no quadro da CLT.
- **Build 358:** o arquivo do relógio gerado só do dia (ou de um período curto) vem sem os nomes. Agora, depois de abrir uma vez o arquivo completo, o app reconhece as pessoas nos próximos pelo código do relógio: guarda no setor (`pontoNomes`) o nome que veio do relógio junto do código embaralhado, nunca o PIS/CPF. Também usa o código que já estava na ficha. O aviso "veio sem os nomes" só aparece quando o app ainda não conhece as pessoas. Junto: no arquivo da Portaria 671, há relógio que grava o CPF com 11 números e um espaço; o app não reconhecia como número e guardava o CPF aberto em "fora da escala". Agora vira código, e o que já estava guardado assim é trocado ao abrir o arquivo. A escala não muda. Teste `ponto-so-do-dia-358.js`.
- **Build 357:** quem bateu ponto sem nome numa versão antiga ficou guardado em "fora da escala" com o rótulo "PIS" e o número. O ponto por código trocava a chave, mas o rótulo continuava com o número. Agora, ao abrir o arquivo do relógio, esse rótulo vira "SEM NOME" com o fim do código, e o número não fica mais guardado em lugar nenhum. A escala não muda.
- **Build 356:** no celular e no tablet, "Esta semana" e "As 4 semanas" abrem a impressão direto, como as outras folhas (aviso do Luiz: no iPhone o arquivo só baixava, e o iPhone não imprime esse arquivo). No computador continua baixando o arquivo. Junto, a tela Hoje espera a folha ficar pronta no celular antes de voltar ao normal, e as folhas do feriado e de todos os setores são montadas em tamanho de página. Teste `imprimir-celular-356.js`.
- **Build 355:** as folhas "Folgas da semana" e "Cobertura por horário" crescem até encher a página, para ler de longe na parede (antes a letra ficava pequena e meia folha sobrava). A coluna de férias/atestado só aparece quando tem alguém. Continua tudo numa página só. **Tablet:** a tabela da escala cabe inteira na tela; as folgas ficavam escondidas à direita (com o tablet em pé, sai a coluna "Saída máx."). Na folha do feriado, a coluna Posto fica alinhada de um setor para o outro. Em "Todos os setores", as férias compridas quebram a linha em vez de sumir na borda. Teste `visual-355.js`.
- **Build 354:** ao abrir um ciclo seguinte que já estava criado, o app avisa se a equipe mudou depois: quem não está nele (com o caminho para incluir) e quem tem domingo marcado mas saiu, está de férias ou de atestado. É só aviso, a escala não muda. Achado clicando em tudo ao acaso: um erro de dias seguidos aparecia como "semanas NaN" quando a sequência já tinha acabado no ciclo anterior (não é erro deste ciclo e saiu), e a pergunta do "Completar as 4 semanas" dizia que ia substituir semana travada, que nunca muda. Teste `equipe-mudou-354.js`.
- **Build 353:** janelas conferidas em telas de iPhone (390 e 320 de largura). Na escala do dia, Fechar e Imprimir ficam sempre à vista, e trocar o PDV do dia não volta a lista para o começo. O menu Imprimir não sai mais da tela estreita. O × da lista de erros ficou maior e o Esc fecha a lista. **Desfazer:** depois de Restaurar as 4 semanas, Gerar ou Importar com outra semana aberta e da falta pela tela Hoje, o botão ficava desligado ou voltava outra coisa, porque a mudança trocava de semana no caminho; agora volta (`marcaMudanca` em js/telas.js).
- **Build 352:** no celular, menos rolagem até os nomes da escala: "Achar pessoa" e o aviso de sincronização dividem uma linha, os três números do topo também, "Travar" fica ao lado das datas e a Configuração fechada ocupa menos altura. A legenda de cores aparece só no Editar, porque o Resumo não usa essas cores, e a semana travada não se repete no título. A divisão da equipe por posto sai do quadro do topo no celular (cada posto já traz o número na lista). No computador nada muda.
- **Build 351:** semana travada, botão por botão. O − e o + de **PDVs disponíveis** mudavam a semana travada (com menos PDVs, quem estava no último trocava de PDV); agora avisam e param. Remover e adicionar no domingo, Sugerir folgas, Ajustar por aqui, Adicionar colaboradora, Completar e Copiar perguntavam e respondiam "Pronto" sem mudar nada; agora dizem na hora que a semana está travada (`SO_TRAVADA` em js/eventos.js). O número do 1º PDV, que vale para todas as semanas, pergunta antes se houver semana travada.
- **Build 350:** simulação da virada de 03/01/2027. O ponto dos últimos dias do ciclo só fica completo depois da virada, e esses dias não entravam no Relatório do mês (faltas, atrasos e horas extras sumiam). Agora são conferidos com a escala do ciclo guardado, também no ponto que já estava salvo; o resultado já guardado só é refeito se o dia foi corrigido à mão. A escala não muda. Teste `ponto-fim-do-ciclo-350.js`. **Domingos do ciclo novo:** a virada dava domingo a quem já saiu, está de férias ou de atestado, e o dia ficava com gente a menos; agora a vez vai para quem está na escala. E a correção automática da Semana 1 olha o último domingo do ciclo guardado, para ninguém pegar dois domingos seguidos na passagem. Vale só para ciclos criados daqui em diante. Teste `virada-ausentes-350.js`.
- **Build 349:** falta e atestado pela tela **Hoje**. Tocar no nome de quem trabalha hoje abre "Faltou hoje", atestado de 1 a 15 dias e "Quem pode cobrir hoje": as pessoas de folga do setor, primeiro as do mesmo posto, com o motivo de quem não pode (dias seguidos, 11h de descanso, restrição de horário). A marcação é a mesma da ficha e não muda folga nem domingo de ninguém. Quem falta e volta na mesma semana fica no próprio turno, sem a pergunta do turno da volta. Junto, conserto do aviso do Luiz: com "Travar cadastro" ligado, a ficha aberta por cima da escala ficava transparente e sem toque, atrás do fundo escuro (a lista de cadastro meio transparente prendia a ficha). Agora ela é sempre inteira, fecha normalmente e, com a semana ou o cadastro travado, diz o que é só para ver e como destravar. No celular, o nome comprido aparece inteiro e o ✕ fica no canto.
- **Build 348:** Configuração da semana mais limpa. Nas abas Equipe, Turnos, Rodízio e Gerar, as explicações longas ficam atrás do "?" ao lado do nome de cada opção (como já era na aba Regras) e continuam abertas depois de mudar algo, até fechar. Avisos e valores calculados seguem sempre à vista, inclusive o que o Gerar substitui. A carga horária deixa de aparecer em vermelho, que é a cor de erro.
- **Build 346:** app mais rápido e acertos da visão geral. Durante um desenho da tela, a conta de erros, da CLT e dos dias fechados é feita uma vez só (`naTela` em js/base.js; a memória nasce e morre dentro do `render`): trocar de semana ou marcar uma folga leva cerca de metade do tempo num aparelho lento, com o mesmo resultado na tela. "Todos os setores": Esc fecha, os erros aparecem como "erros de lei" e, no celular, cada pessoa vem em linhas, com as folgas à vista.
- **Build 345:** terceira passada por todas as telas, só acertos. "Muito alto" aparecia cortado no Movimento esperado e o nível da conta aparecia cortado no topo (agora fica no menu da conta, que tem uma linha por item). No celular: Mês e Setor do relatório, filtros do Painel ADM, almoço e retorno dos turnos, turno e posto no Editar e as semanas ficam na mesma linha; os botões de levar para outras semanas têm a mesma largura; saiu a moldura dupla em volta das fichas do resumo; "?", "Corrigir" e os botões da tela Hoje têm área de toque maior. "0h00" com contraste legível e plural certo em avisos, ausentes e usuários.
- **Build 345, segunda parte** (prévias aprovadas pelo Luiz em 27/12/2026): no Rodízio, os postos sem ninguém na semana ficam numa linha que abre ao tocar; na aba Turnos, a borda de cada turno tem a cor que ele já tem na escala. No celular, as folgas do resumo aparecem sem o ano (na impressão nada muda), férias de vários dias viram "de … a …", as partes de baixo têm a seta à direita, e o relatório do mês tem uma lista "Ordenar por" no lugar dos dez botões.
- **Build 344:** segunda parte da varredura do funcionamento (impressões, servidor, internet, arquivos com problema). (1) **Internet que cai:** as últimas mudanças se perdiam (a tela travava e mandava carregar a versão da nuvem); agora ficam na tela, com aviso, e o app tenta salvar de novo sozinho. (2) Ao voltar a internet, ou ao voltar para o app depois de um tempo, chega o que outra pessoa salvou nesse período. (3) **Sair** logo depois de mudar algo salva antes; sem internet, pergunta. A saída por inatividade e a troca de conta também esperam salvar. (4) A folha de todos os setores não traz mais o setor que a loja não usa ("Colaboradora 1"). (5) Planilha com mais de 50 pessoas no setor: o aviso diz quem não entra. Teste `internet-cai-344.js`.
- **Build 343:** fim da varredura do funcionamento, quatro consertos. (1) **Trocar o nome de alguém** leva junto o que era guardado pelo nome: turno do domingo (inclusive o da semana travada, que mudava de horário na impressão), batidas, correções, justificativas e Relatório do mês, também nos ciclos guardados. Nome completado ou com uma letra corrigida passa direto; se o nome mudou muito e havia ponto, o app pergunta "É a mesma pessoa" ou "É outra pessoa" (nesse caso o ponto fica no nome antigo e a ligação com o relógio sai da ficha). (2) **Trocar folga:** se outra pessoa salvou a escala com o balão aberto, a troca caía na versão antiga e o app dizia que tinha trocado; agora avisa e não troca. (3) **Link da equipe:** ao abrir o app, o link que ficou velho é refeito (antes só depois de salvar). (4) Ao abrir um ciclo guardado que algum setor em uso não tem, o app avisa qual é. Teste `nomes-troca-link-343.js`.
- **Build 342:** segunda rodada de uso. (1) **Achar pessoa:** procura pelo nome em todos os setores da conta e mostra turno, posto e folgas (as 4 semanas quando acha até 3 pessoas); o toque abre a ficha. (2) No celular, as partes de baixo da página começam fechadas, só com o título; o toque no título, o atalho da faixa ou o botão de erros abre, e o aparelho lembra. (3) No celular, a escala de domingo aparece em linhas, sem arrastar para o lado. Também: trocar de semana ou de setor não mostra mais "Alterações pendentes…", e o relatório do mês vazio não mostra os botões de ordenar no celular.
- **Build 341:** três mudanças de visual aprovadas pelo Luiz em 27/12/2026. O link da equipe abre no dia de hoje (os dias que já passaram ficam numa linha que abre ao tocar) e a escala do dia mostra nome de um lado e posto do outro. No balão do feriado, Salvar e Cancelar ficam sempre à vista, com o aviso de erro junto. Folha de folgas sem repetir o posto quando o setor só tem um; folha de cobertura com cor só no maior e no menor número, como na tela.
- **Build 341, segunda parte** (prévias aprovadas pelo Luiz em 27/12/2026): conferência do ponto mais curta, com os mesmos alertas na mesma ordem de perigo; os quadros de baixo abrem e fecham no título (no celular começam fechados), os vazios viram uma linha só e, no celular, as batidas do dia aparecem inteiras, sem arrastar para o lado. Balão do feriado com as explicações atrás do "?". No Painel ADM, o aviso sobre os níveis fica só na aba Usuários.
- **Build 340:** segunda rodada da varredura visual, telas com dados. Painel ADM: conteúdo alinhado com o título da coluna, letra legível e, no celular, tabela inteira na tela (o botão Restaurar ficava fora). Conferência do ponto: pesquisa do mês no padrão das outras, título da primeira coluna com o mesmo fundo, "1 pessoa" e "1 folga" no singular, saldo zero sem "+", zero sem vermelho. Folha do dia: colunas dos turnos na mesma linha e espaço do visto marcado. Folha da semana: feriado com a loja aberta em horário especial não aparece mais na legenda como "loja fechada".
- **Build 339:** três funções novas, com prévia aprovada pelo Luiz em 27/12/2026. (1) **Mudou depois de impressa:** ao baixar ou imprimir a semana, as 4 semanas ou a escala individual da equipe, o app guarda um resumo do que foi para o papel (`impressoes` do setor). Se a semana mudar depois, um quadro amarelo em cima da escala diz quem mudou (folga, turno, domingo, posto, PDV, entrada e saída de gente) e oferece "Imprimir de novo" ou "Já avisei a equipe". Férias e atestado não contam, e semana que já acabou não avisa. O registro fica fora do Desfazer. (2) **Virada do ciclo:** na Semana 1, aviso de domingo seguido e de menos de 11h de descanso contra a última semana do ciclo anterior. É só aviso: não trava a impressão. (3) **Como está cada loja**, no Resumo do Painel ADM: ciclo de hoje fechado ou aberto, próximo ciclo montado ou quantos dias faltam, e quantos erros há nas semanas que ainda não acabaram. Só leitura. Arquivo novo: `js/avisos.js`; teste: `avisos-e-lojas-339.js`. Nada muda na escala.
- **Build 338:** três mudanças de uso aprovadas pelo Luiz em 27/12/2026. Tocar no nome da pessoa (na escala ou na escala do dia) abre a ficha por cima da tela, sem descer até o Cadastro, com "Trocar folga com outra pessoa" já preenchido. Tudo o que se imprime fica num botão só, **Imprimir ▾**: esta semana, as 4 semanas, ficha por pessoa, folha por dia, folgas e cobertura. Na primeira abertura do dia o app vai para a semana de hoje; no mesmo dia, volta para a semana em que a pessoa estava. A escala não muda.
- **Build 337:** varredura do funcionamento, primeiro grupo de erros. (1) Excluir alguém na Semana 1 de um ciclo novo apagava a linha dela também nos ciclos guardados, e ao voltar os nomes ficavam trocados com as folgas das outras; agora ela sai só do ciclo aberto. (2) Mudar posto, restrição, folga fixa ou turno fixo num ciclo não muda mais a semana travada nem os ciclos guardados (`fichaDoCiclo`). (3) O Desfazer (Ctrl+Z) não passa mais pelo cadeado: não destrava nem muda semana travada, avisa. (4) "Desfazer em lote" não traz mais as semanas do ciclo anterior para o ciclo novo. (5) No Histórico, "Voltar" avisa e não muda nada se a versão for de outro ciclo ou se mudasse semana travada, e não mexe mais no ponto nem nos ciclos guardados. (6) Apagar o campo "Alterar a data" não estraga mais a data do ciclo. (7) Quem entrou depois da Semana 1 passa a ser conferida em dias seguidos e domingos, entra no Corrigir e aparece no Resumo por colaboradora. (8) O Resumo usa o limite de dias seguidos da aba Regras (era 6 fixo) e a média conta só as semanas em que a pessoa esteve na escala. (9) "Restaurar semana" mantém o tamanho da equipe (voltava com 12 pessoas) e respeita "Travar cadastro". (10) Semana travada também não muda por feriado (data, horário ou escala própria), PDV de domingo, exclusão de posto nem ao desmarcar um posto em uso; o app avisa. (11) Trocar o nome de alguém não solta mais a pessoa da escala do feriado. (12) O link da equipe mostra a escala do feriado, separa quem tem o mesmo primeiro nome e, com outro ciclo aberto na tela, continua mostrando o ciclo de hoje; a tela Hoje também. (13) "Todos os setores" não troca mais a semana aberta por trás. (14) "Restaurar" do Painel ADM avisa e não faz nada se a versão for de outro ciclo ou se mudasse semana travada. (15) Abertura e fechamento, os botões do Rodízio de postos ("Só nesta semana", "Nesta e nas próximas", "Em todas"), "Limpar escolha" e os de levar turnos, regras e quantidade para outras semanas agora perguntam antes e entram no "Desfazer em lote"; a mensagem verde só aparece depois do OK. (16) Hora e data digitadas no teclado valem ao sair do campo ou apertar Enter: antes, digitar 08:15 num turno gravava 00:00 na primeira tecla e o campo fechava. A escala guardada não muda com esta versão.
- **Build 336:** varredura de usabilidade. Conta nova: a primeira escala não é mais limpa ao reabrir o app (faltava gravar as configurações junto com o primeiro setor; as contas que já existiam não corriam esse risco). A tela não pula mais ao mudar a quantidade de colaboradoras, os PDVs, os turnos e o domingo. Mandar imprimir uma semana com erro agora diz por que não imprimiu. "Trocar folga" já abre numa troca que dá para fazer, com campos maiores. Na escala do dia, no celular, aparecem o almoço e a saída, que ficavam cortados. Ao avançar o ciclo, o aviso diz quantos acertos faltam em cada setor. Tocar no nome da pessoa no celular mostra a ficha pelo começo. Esc fecha as perguntas. A escala não muda.
- **Build 335:** acertos de alinhamento da varredura visual. No celular, o resumo da escala mostrava código no lugar do aviso de quem divide PDV (agora só "(após 19:30)"); Desfazer, erros, Imprimir e ⋯ cabem numa linha; o nome do posto não invade a coluna do domingo no quadro de folgas. "Sincronizado com a nuvem" fica verde. Títulos com espaço antes da tabela, botões da mesma fila com a mesma altura e PDVs sem quebrar começando com ponto. A impressão não muda. Teste `alinhamento-335.js`.
- **Build 335, tela mais limpa** (prévias aprovadas pelo Luiz em 27/12/2026): a lista de erros do Cadastro e os quadros da CLT viram linhas que abrem ao tocar (a impressão travada por erro abre a lista sozinha); Excluir só aparece com a ficha aberta. No celular, a Configuração da semana começa fechada, o resumo da escala e o Resumo por colaboradora ficam mais baixos, e a "Saída máx." fica só no modo Editar. No computador, a Cobertura por horário só tem cor no maior e no menor número; saem o "5x2" e os postos com zero pessoas; Mês e Hoje numa linha. Teste `tela-limpa-335.js`.
- **Build 334:** a tela não pula mais ao ajustar a escala pelas tabelas: na Cobertura por horário e na Análise de folgas, o + e o −, o Aplicar e o Descartar deixam o lugar tocado parado na tela (antes a barra do rascunho aparecia ou mudava de tamanho e jogava a tela para cima, para baixo e para o lado, no celular e no computador). As colunas da cobertura têm largura fixa, para o "era 3" não alargar a coluna. Pedido do Luiz em 27/12/2026. Não mexe na escala.
- **Build 333:** aba Regras mais limpa (pedido do Luiz em 27/12/2026). Cada regra é uma linha com o valor atual e abre ao tocar, como no cadastro. Dois grupos, "Só da Semana N" e "Vale sempre", no lugar das etiquetas coloridas. As explicações ficam no "?", os avisos em vermelho aparecem mesmo com a linha fechada, e os botões de copiar ficam juntos em "Levar para outras semanas". Nenhuma regra mudou e a escala não é tocada.
- **Build 332:** botão **"Fechar ciclo"** no topo, ao lado das datas do ciclo: com um "Tem certeza?", trava as 4 semanas de todos os setores de uma vez, sem mudar nada na escala. Fechado, o botão vira "🔒 Ciclo fechado" e serve para reabrir; a semana que já estava travada antes de fechar continua travada. No celular fica só o cadeado. "Alterar a data" saiu do topo e foi para a aba Gerar, no bloco "Ciclo de 4 semanas", só para o administrador (pedidos do Luiz em 27/12/2026).
- **Build 331:** os botões que puxam do ciclo anterior só aparecem quando têm o que mudar (pedido do Luiz em 27/12/2026): "Continuar os turnos", "Continuar o rodízio", "Copiar as regras" e "Puxar quem falta". Se horários, turno de cada pessoa, regras ou equipe ficarem diferentes, o botão volta. Quando só restam pessoas ignoradas, "Puxar quem falta" vira um link para revê-las. Com a Semana 1 travada ou já passada, os de turnos e rodízio também não aparecem, porque não mudariam nada. A escala não muda.
- **Build 329:** na conferência do ponto, o ✏️ corrigir da pessoa tem "Saiu da empresa": da data marcada em diante ela não gera mais alerta (falta, não chegou) e não conta falta no Relatório do mês. Se bater ponto de novo nessa data ou depois, volta a aparecer sozinha. No topo da conferência fica a lista de quem saiu, com "voltar a acompanhar". Antes "Dispensa" valia só para um dia (pedido do Luiz em 26/12/2026). Fica guardado em `pontoSaiu` do setor; a escala não muda.
- **Build 328:** a conferência de ponto liga a pessoa do relógio pelo **código do relógio**, e não só pelo nome. Ao abrir o arquivo AFD, o banco troca o PIS/CPF de cada pessoa por um código embaralhado (feito com uma chave guardada no cofre do Supabase, função `codigos_ponto`), e o número de verdade não é salvo em lugar nenhum. Quando o nome é igual ou já foi confirmado ("É a mesma pessoa?"), a ficha da pessoa guarda o código (`afdCod`), e a partir daí ela é reconhecida mesmo que o nome na escala ou no relógio mude. Quem já está ligado a outro código não entra nas aproximações de nome. Quem bate ponto e não está na escala passa a ser guardado pelo código (o que estava guardado com o número é trocado ao abrir o próximo arquivo, com as correções junto). Sem resposta do banco, a pessoa fica pelo nome do relógio, nunca pelo número. Nada muda turno, folga, domingo ou posto.
- **Build 327:** "Puxar quem falta" mostra só quem esteve numa escala anterior do próprio setor. Antes também listava quem bate ponto e não está em nenhuma escala, e esses nomes apareciam em qualquer setor (na Frente de Caixa vinham pessoas de outros setores ou que já saíram, pedido do Luiz em 26/12/2026). O relógio não diz o setor da pessoa. Não mexe na escala.
- **Build 326:** "puxar do ciclo anterior" completo. Na aba Equipe, Semana 1, botão **"Puxar quem falta"**: mostra quem estava em alguma semana das escalas anteriores deste setor, ou bate ponto e não está em nenhuma escala, e não está em nenhum setor agora; ninguém vem marcado e só entra quem o gerente marcar (com o posto), das semanas que ainda não passaram em diante, com folgas sugeridas só para essa pessoa e domingo como "não trabalha" (as folgas das outras não mudam; um Desfazer volta tudo). Na aba Rodízio, Semana 1, "Continuar o rodízio do ciclo anterior" (o mesmo de Turnos). Na aba Gerar, aviso de que as opções dela já valem para todos os ciclos. Nos setores sem PDV, o botão de levar para outras semanas fala só em "Quantidade de colaboradoras".
- **Build 325:** abrir o arquivo do ponto com outro ciclo na tela (ex.: o de janeiro) punha em "fora da escala" quem só está no ciclo de hoje. A pessoa aparecia duas vezes na conferência, com batidas diferentes e alerta falso de 6h. Agora o app reconhece pelos ciclos guardados, pelo nome e pelas batidas já guardadas, soma tudo numa linha só e arruma sozinho o que ficou em dobro. A escala não muda.
- **Build 324:** na aba Turnos, Semana 1, botão "Continuar os turnos do ciclo anterior": traz os horários da última semana do ciclo anterior e continua o rodízio dela nas 4 semanas do setor aberto. Serve para quando o ciclo novo foi criado antes de mudar os turnos no ciclo antigo. Mostra os horários e a entrada de cada pessoa antes de aplicar. Quem estava no fim do ciclo anterior e falta no novo só entra se marcar a opção na janela (vem desmarcada; quem saiu da escala não é oferecido). Folgas e domingos de quem já estava, semanas travadas e do ponto não mudam; dá para desfazer. Na aba Regras, Semana 1, "Copiar as regras do ciclo anterior" faz o mesmo com as regras dos postos que são de cada semana (mínimo no domingo, pode ficar sem ninguém, evitar folga), sem mexer na escala montada.
- **Build 323:** quando o arquivo do ponto vem sem os nomes (acontece ao gerar só um período curto), o app avisa antes de abrir, diz quantas pessoas estão sem nome e orienta a gerar de novo com data inicial 01/01/2014 e final de hoje. Se a pessoa abrir assim mesmo, quem o relógio não identificou não conta como falta no Relatório do mês, inclusive nos dias que já estavam guardados. A Conferência e o Relatório mostram o aviso enquanto o arquivo completo não entra. Não mexe na escala nem apaga ponto guardado.
- **Build 322:** cinco avisos novos na conferência do ponto. "Descanso até amanhã" (11h até a entrada de amanhã: a partir de que horas pode entrar, ou até que horas tinha que sair), "Amanhã precisa folgar" (5º dia seguido e a escala manda trabalhar amanhã), "Horário de outro turno" (entrou no horário de outro turno do posto; na tela do dia sai do atraso, no resumo do mês continua contando), "Folga sem compensar" (trabalhou na folga e não tem outra até sábado) e o cartão "Quem repete muito no mês" (3+ atrasos, faltas ou batidas esquecidas, do dia 1 até ontem; dias em que 1 em cada 5 aparece atrasado ficam de fora, porque a escala lançada não é a que valeu). Só leitura da escala.
- **Build 321:** quem bate o ponto num dia que é de folga, férias, atestado ou loja fechada na escala do app agora aparece também em "Alertas agora" ("Bateu ponto na folga"), com filtro próprio nos alertas e nas batidas.
- **Build 320:** na conferência de ponto, os alertas, a tabela de batidas e a lista "quem estoura até" têm botões de ordem (mais ou menos perigoso primeiro) e de tipo (6h sem pausa, hora extra, almoço, falta, perda de horas, CLT). Os alertas já abrem do mais perigoso para o menos. A folha impressa de quem estoura sai sempre completa.
- **Build 319:** na conferência de ponto, quem tinha o nome escrito de outro jeito em dias antigos ("GENILDA DOS SANTOS", "Da" em vez de "da", espaço a mais) aparecia como "Não chegou" mesmo tendo batido; agora as batidas da mesma pessoa são somadas. Também: o aviso "volta de férias" não aparece mais para quem saiu da escala, para quem ainda vai entrar, para ausência de um dia só nem em semana travada; e diz "afastamento" ou "falta" quando não são férias.
- **Build 318:** os alertas do Metas da Loja voltam à conferência de ponto, agora num pop-up por cima da escala: 6h sem pausa, almoço, hora extra, quem estoura até a hora escolhida, quem sai a que horas, faltas, CLT, resumo do mês e correção de batida. Quem entrou depois da Semana 1 é reconhecido; nome parecido sem par gera a pergunta "É a mesma pessoa?". A conferência só lê a escala: nenhuma ação dela muda pessoa, turno, folga, domingo ou posto (`semTocarNaEscala`).
- **Build 317:** a conferência de ponto volta a ser a de antes do build 314 (pedido do Luiz em 24/12/2026: a tela nova não reconhecia quem entrou depois da Semana 1, e "Ligar nomes" recalculava folgas). A escala individual do build 315 continua. Junto, três proteções: adicionar pessoa pelo arquivo do ponto não muda a folga de quem já está; os nomes são procurados nas 4 semanas, para não repetir gente; e "Excluir" funciona para quem não está na Semana 1.
- **Build 316:** a conferência do ponto do build 314 saiu e no lugar entrou uma cópia da tela de ponto do Metas da Loja, com o mesmo visual, os mesmos textos e as mesmas contas: Dia a dia, Resumo do mês, Banco de horas (20 a 19), "Quem estoura até", folha por setor com Avisado e Visto, PDF para o RH, corrigir batida e justificar o dia. A escala vem direto do app (no Metas é preciso lançar o PDF). Quem bate no relógio e não está em nenhuma escala também aparece. Pessoa da escala que o relógio não conhece não vira falta: a tela pede para ligar os nomes. Arquivo de outra empresa pergunta antes de abrir. O limite de hora extra nesta tela é de 2h, como no Metas; o Relatório do mês (📊 Mês) continua com 1h30. Saíram da tela: copiar alertas para o encarregado, resumo da semana e lançar falta na escala. Correções ficam em `pontoAj` e `pontoJust`; quem está fora da escala, em `pontoFora`. Não mexe na escala.
- **Build 315:** botão "🖨 Individual" ao lado de "4 semanas": imprime a **escala individual** do ciclo (uma ficha por pessoa com as 4 semanas, 4 por folha A4 para recortar, com entrada, saída, almoço, folgas, domingos e feriados) e a **lista de ciência** (nomes do setor com data e assinatura). Dá para imprimir as duas, só uma, ou só de uma pessoa. Atestado, falta e afastamento saem só como "Ausente". Com erro na escala não imprime, igual ao "4 semanas". Não mexe na escala.
- **Build 314:** conferência do ponto no mesmo formato da tela de ponto do Metas da Loja, para todas as contas. Abre pelo botão "🕒 Conferir ponto" (topo ou tela Hoje) com as batidas já guardadas; o arquivo novo do relógio se abre lá dentro. **Alertas agora** avisam antes de dar problema: 30 min antes de completar 6h sem pausa, 15 min antes de completar 2h de almoço, pausa de 15 min, quem não chegou, quem passou da saída e risco de extra acima de 1h30. O que venceu depois da última coleta do relógio sai em amarelo ("confira se já bateu"), e não como erro. Tem também quem sai a que horas, horas extras, perdas, 11h de descanso, dias seguidos, 2 folgas na semana, turno da noite, "Quem estoura até tal hora" (com impressão), pesquisa por nome e "Conferir como se fossem tal hora". Dá para corrigir batida esquecida ou errada e marcar aprendiz de 4h (não muda o arquivo do relógio nem a escala). Feriado com horário especial usa a escala do feriado, e domingo com vários turnos usa o turno de cada pessoa. Se quase ninguém do setor for reconhecido no arquivo (relógio de outra loja ou nomes diferentes), a tela avisa e oferece "Ligar nomes"; setor em que ninguém foi reconhecido não entra mais no Relatório do mês como "todo mundo faltou". Arquivo novo: `ponto.js`; teste: `ponto-painel-314.js`.
- **Build 312:** Painel ADM com a aba "Todos os turnos": os turnos de todas as lojas numa tela só, separados por setor, com entrada, almoço, saída, quem está em cada turno, o horário do domingo e quem está ausente a semana toda. Um quadro no topo mostra quantos turnos e pessoas cada setor tem. Dá para escolher a semana, o setor, as contas e esconder os nomes, e imprimir ou salvar em PDF (A4 em pé, cada loja começa numa página). Em cidade com mais de uma conta entra a que foi mexida por último, até o administrador marcar outra; conta parada há mais de 14 dias aparece com aviso. Só consulta: não mexe na escala.
- **Build 311:** tela Hoje com botão "🖨️ Imprimir": imprime só a lista do dia (todos os setores, quem trabalha em cada turno, folgas, ausentes e avisos) numa folha A4 em pé, sem os botões e sem o resto do app. Cada setor fica inteiro na mesma página. No Relatório do mês, ao clicar no nome de um funcionário, aparece o botão "📋 Copiar alertas de (nome)", que copia só os dias com alerta dele (escala, batidas, saldo do dia e cada alerta) para colar no WhatsApp. Não mexe na escala.
- **Build 310:** Cobertura por hora no mesmo formato da Análise de folgas: com "Ajustar escala por aqui" ligado, o + e o − só anotam num rascunho (ex.: −1 na segunda e +1 na sexta), o quadro mostra como vai ficar ("era N" e contorno azul) e uma barra lista de quem a folga muda de dia. Nada muda na escala até clicar em "Aplicar alterações" (ou "Descartar"). A conta de cada faixa tem que fechar (quem sai de um dia entra em outro). Antes cada clique já mudava a escala e o app escolhia sozinho o outro dia. Semana travada continua sem mudar; "Quem pode trocar de turno" continua igual, mas agora começa recolhido e não abre sozinho depois de mudar folga ou cobertura (só abre quando o gerente clica).
- **Build 309:** aba Turnos mais compacta, sem espaço sobrando: na primeira linha ficam a carga horária (primeiro), a quantidade de turnos e o "Domingo com vários turnos" (texto longo resumido, com "Saiba mais"); na segunda, os cálculos automáticos ao lado do cartão Domingo, que agora tem tipo, entrada e saída na mesma linha. No celular continua um cartão embaixo do outro, com as explicações dos cálculos embaixo de cada opção. Corrigida a dica do domingo "Dia todo", que mostrava texto de código no lugar da carga (8h24). Não mexe na escala.
- **Build 308:** períodos críticos da Frente de Caixa (Manhã, Almoço, Tarde e Fechamento) agora são de cada conta: na aba Regras dá para mudar o início, o fim e o mínimo de operadoras de cada faixa (mínimo 0 desliga o alerta da faixa). Sem mudança, continua o padrão de antes (3, 4, 6 e 6). O quadro "Períodos críticos" ganhou o botão "Ajustar períodos", que abre a aba Regras. Não mexe na escala.
- **Build 307:** a parte de CLT agora diz "erros de lei" e avisa quantos erros de montagem ainda existem, com botão para ver (antes o topo mostrava "1 erro" e a CLT "Sem erros"); os três botões de desfazer viraram um só ("↶ Desfazer" com ▾ que lista as últimas mudanças com horário, refazer e voltar o setor antes do último Gerar/Completar/Copiar/Importar); textos explicativos longos ficam atrás de um "?" no título; cabeçalho "Limite c/ extras" virou "Saída máx." (explicação ao passar o mouse); domingo vazio mostra uma linha em vez de tabela; login com fundo próprio, sem o app aparecendo atrás; nome de posto novo na conferência do ponto é pedido numa janela do app; saíram "Configuração individual" e "Painel gerencial".
- **Build 306:** botões de folga com data da prévia voltam ao tamanho de letra de antes do build 302 (Luiz preferiu como era).
- **Build 305:** tela adaptável a qualquer monitor: o topo fica numa linha só (nome da conta encolhe em vez de descer para uma linha nova), o conteúdo cresce em monitor largo (até 1.880px), os números do topo viram uma faixa baixa, e em tela baixa (notebook ou Windows com zoom) títulos e espaços encolhem. No celular os números do topo ocupam metade do espaço. Na barra fixa dá para trocar o setor sem subir a página.
- **Banco (sem build):** histórico de versões mais enxuto. A limpeza diária guarda todas as versões dos últimos 3 dias, só a última de cada dia até 30 dias e apaga o resto (antes: até 60 por setor e 90 dias, o que nos setores mais editados cobria só uma semana). Tabela escalas_historico de ~20 MB para ~7 MB de dados. A escala atual e as semanas travadas não mudam.
- **Build 304:** celular: o Relatório do mês mostra uma ficha por pessoa (com o nome de cada coluna e sem os "—"), e o cabeçalho vira botões de ordenar; a cobertura por horário e as tabelas de folgas avisam "arraste a tabela para o lado" e têm uma sombra na borda até chegar ao fim.
- **Build 303:** página bem mais curta. No cadastro cada pessoa virou uma linha (nome, turno, PDV e folgas) que abre a ficha completa ao clicar (ou ao clicar no nome na tabela); a ficha fica aberta até clicar de novo. A barra fixa que aparece ao rolar mostra o erro da semana e atalhos para Prévia, Domingo, Cadastro, Cobertura, Folgas, Resumo e CLT (marca onde você está). No celular o topo ficou mais baixo: Mês e Hoje ao lado do setor.
- **Build 302:** letra mais legível (nada abaixo de 8px; folgas, PDVs da cobertura e dicas dos cartões maiores); abas Equipe/Turnos/Rodízio/Gerar/Regras maiores e mais escuras; "Restaurar semana" e "Entendi" maiores para o dedo; balão de "backup baixado" verde e, no computador, no canto direito; Esc fecha as telas Hoje e Relatório do mês; caixas de Mês e Setor do relatório com o estilo do app; textos de "Dados na nuvem" e "Períodos críticos" atualizados; "Sáb.." virou "Sáb.".
- **Build 301:** conferência do ponto mais rápida com o AFD real (anos de histórico): leitura do arquivo linha por linha, datas do ciclo calculadas uma vez e histórico do ponto só processa os últimos 90 dias. Com o AFD da loja (9,8 MB, 2014–2026) num PC lento simulado: de ~2,4 s para ~1,2 s. Mostra "Lendo o arquivo do ponto…" assim que o arquivo é escolhido.
- **Build 300:** relatório do mês mais fácil de ler: clicar no nome abre os dias da pessoa (faltas, atrasos, horas a menos, hora extra, férias e atestado, com a escala e as batidas do dia); clicar no título da coluna ordena; saldo logo depois do nome; total por setor e geral (também na impressão); legenda da barrinha colorida; atraso de 2h ou mais num dia marcado com ⚠ (provável ponto esquecido); cabeçalho fixo ao rolar e "—" mais apagado.
- **Build 299:** tela Hoje mais fácil de ler: uma pessoa por linha (duas colunas no computador), nome em negrito e função em cinza; na Frente de Caixa só o PDV; bolinha verde (na loja), amarela (no almoço) ou cinza (fora do horário); turnos em ordem de entrada; dentro do turno, operadoras por PDV, depois fiscal, recepção e pacote.
- **Build 298:** conferência do ponto lê o arquivo do relógio muito mais rápido (AFD de 1 ano com 200 pessoas: de ~7 s para ~0,3 s). O mesmo nome do ponto era procurado na equipe de novo a cada dia do arquivo; agora a resposta fica guardada durante a leitura.
- **Build 297:** o 6x1 saiu do app; fica só o 5x2. Semana gravada em 6x1 vira 5x2 sem recalcular folgas nem domingos (os alertas mostram quem ficou com folga faltando).
- **Build 296:** abre sem internet, só para consulta (cópia da última versão da nuvem no aparelho, apagada ao sair da conta); arquivos guardados no aparelho (`sw.js`) para abrir mais rápido; ícone da aba menor; feriado comum com cor própria na impressão.

---

## Bom Dia – Gestão de Escalas (v9)

Protótipo web local para organizar a escala semanal da frente de caixa.

## Como abrir

Abra o arquivo `index.html` em um navegador moderno. Para publicar, envie o conteúdo desta pasta (ou o ZIP entregue) para o Netlify Drop.

## Novidades da v9 (conformidade CLT / EC 141/2026 / CCT de Campo Mourão)

- Painel "Conformidade trabalhista" com erros, atenções e informações para as quatro semanas do setor; erros da semana aberta bloqueiam a impressão.
- Jornada e saída calculadas pela data da semana: 44h até 15/12/2026, 42h a partir de 16/12/2026 e 40h a partir de 16/12/2027 (EC 141/2026); aviso para 6x1 após 16/12/2026.
- Verificações: trabalho contínuo acima de 6h sem almoço (art. 71), mais de 6 dias seguidos sem descanso (art. 67), jornada após 22h ou antes das 5h (adicional noturno).
- CCT dos mercados: mínimo de 2 domingos de folga por mês, domingos alternados, restrição de escala após as 18h para estudante/mãe, feriados (100%) e lojas fechadas em Natal, Ano-Novo, Páscoa e 1º de maio, horários máximos (22h / domingo 18h).
- Feriados nacionais, Paraná, Sexta-feira Santa e Páscoa calculados automaticamente; feriados municipais cadastráveis na aba Regras.
- Botão "Sugerir domingos alternados (4 semanas)". Ninguém pode trabalhar dois domingos seguidos: o app recusa a marcação com alerta e aponta o erro se vier de cópia de semana.
- "Sugerir folgas" usa os domingos: quem não está escalado no domingo fica com o domingo de folga; se nenhum domingo estiver definido, aplica antes o revezamento.
- Correção: o domingo sem trabalho agora conta como folga (antes uma colaboradora podia ficar com 3 folgas sem aviso).
- Horários de fechamento configuráveis (antes fixos em 19h30 / 12h).
- Copiar semana (equipe ou preenchimento completo) revezando automaticamente os domingos: as semanas seguintes recebem quem não trabalhou, sem domingos seguidos.
- Feriado com loja fechada (Natal, Ano-Novo, Páscoa, 1º de maio) vira folga automática para todas, sem descontar das folgas obrigatórias.
- Nova coluna "Carga semanal" com as horas reais de cada colaboradora (domingo é turno curto) e erro se passar do limite legal.
- Domingo: intervalo de 15 min para turnos de 4h a 6h e nenhum intervalo até 4h (em vez do almoço de 2h cortado).
- Botão "Sugerir folgas em todas as semanas".
- 6x1: a sugestão de folgas agora evita mais de 6 dias seguidos (semana com domingo = 1 folga; semana sem domingo = domingo + 1 folga extra no meio da semana). A 6x1 aceita de 1 a 2 folgas por semana.

Aviso: validação auxiliar. O texto integral da CCT não foi consultado (pontos vindos de reportagens); confirme com o sindicato ou jurídico.

## Incluído nas versões anteriores

- Quantidade configurável de operadoras ativas.
- Indicador de operadoras ativas no painel.
- De 1 a 5 turnos configuráveis por semana, ordenados da entrada mais cedo à mais tarde.
- Alternância semanal entre os modelos 5x2 e 6x1, com jornada e retorno do almoço calculados automaticamente.
- Prévia da escala no painel principal.
- Posto semanal por operadora na Frente de Caixa: PDV, Pacote ou Fiscal.
- Rodízio opcional por turno: defina a quantidade em cada horário e aplique a distribuição automática, por número de colaboradora, nas quatro semanas.
- Cópia opcional da semana aberta para as outras três: equipe, nomes, modelo, turnos e postos juntos, ou cada grupo de configuração separadamente.
- Sugestão de folgas distribuídas, equilibrando os dias sempre que a quantidade de colaboradoras permitir.
- Quadro de cobertura em faixas de uma hora (com o último intervalo de 19h a 19h30).
- Folgas exibidas com as respectivas datas no formato DD/MM/AA.
- Seleção de trabalho no domingo por operadora, com a data do próximo domingo.
- Impressões separadas: escala semanal e escala de domingo.
- Configurações organizadas nas abas Equipe, Turnos e PDVs.
- Escalas independentes por setor: Frente de Caixa, Açougue e Frios, Loja e Depósito, Padaria e Horti Fruit.
- Seleção de até dois dias de folga por colaboradora, entre todos os dias da semana.
- A impressão reúne a escala semanal e a escala de domingo em folhas separadas.
- A referência da escala é sempre ajustada para um domingo: a semana vai de domingo a sábado.
- PDVs são usados apenas na Frente de Caixa; os demais setores não exibem esse campo.
- Quatro abas semanais independentes, com datas sequenciais calculadas a partir do domingo de referência.
- Quadro de disposição de horários por dia, com cores para menor e maior cobertura.
- A impressão é bloqueada até que todas as colaboradoras tenham as folgas obrigatórias: duas no 5x2 e uma no 6x1.
- Mínimos de escala de domingo por setor e alertas de cobertura da Frente de Caixa.
- Salvamento local no navegador.

## Ainda não incluído

Login, banco de dados na nuvem, acesso simultâneo por gerentes, sincronização entre dispositivos, geração de PDF como arquivo e validação trabalhista/jurídica automatizada.

## Ajustes finais da v9

- Domingo cumpre a carga horária completa do modelo (5x2: 8h20; 6x1: 7h20); intervalo só quando a jornada passa de 6h. Fechamento de domingo padrão: 18h (limite da CCT). Aviso se o turno de quem trabalha no domingo termina depois do fechamento.
- Ao digitar entrada ou almoço, o app corrige o horário para nunca ter mais de 6h seguidas sem intervalo e nunca ficar abaixo da carga horária; a aba Turnos mostra a carga de cada modelo.
- "Sugerir domingos" e "Sugerir folgas" exigem que a Semana 1 tenha as colaboradoras de domingo escolhidas; as demais semanas são preenchidas por revezamento a partir dela, sem substituir semanas que você já preencheu.
- Coluna "Carga semanal" trocada por "Limite c/ extras (máx. 1h30)" (saída + 1h30), na tela e na impressão, nos dois modelos.
- Botão discreto "Restaurar todas as semanas…" (restaura as 4 semanas do setor aberto).
- Rodízio de turnos por posto (Pacote, Fiscal e Recepção): veja a seção abaixo.

## Backup e cadastro (v9)

- **Backup** (Painel ADM → Backup): baixa o backup completo (todas as contas) ou só a conta aberta, em arquivo `.json`; ao restaurar, o app reconhece sozinho o tipo do arquivo e pede confirmação antes de substituir.
- **Ciclo de 4 semanas** (aba Gerar): "Avançar para o próximo ciclo" move as datas 28 dias, mantém equipe/turnos/postos, continua a sequência dos domingos e guarda o ciclo anterior (até 6 por setor).
- **Ajuste direto nas tabelas** (Análise de folgas e Cobertura por hora): "Ajustar escala por aqui" liga os botões + e −, que movem folgas entre dias ou pessoas entre turnos sem quebrar as regras.
- **Nome e restrição de estudante/mãe** são editados na ficha de "Colaboradoras ativas" e valem para as 4 semanas do setor; não são apagados ao restaurar semanas.

## Geração automática (opcional)

Aba **Gerar**: o botão "Gerar escala do setor" só age quando clicado. Exige os domingos da Semana 1 escolhidos. Preenche domingos das semanas vazias (revezamento), gira e equilibra os turnos (opcional) trocando quem trabalha no domingo para um turno que termina antes do fechamento, respeita a restrição de estudante/mãe (turno que termina até 18h), refaz as folgas (sem mais de 6 dias seguidos), rodízio de Pacote/Fiscal e distribui os PDVs sem repetir no mesmo dia e horário. Mostra um resumo da conformidade e permite **Desfazer última geração** por setor. O backup não inclui a cópia de desfazer.

- Novo posto **Recepção** na Frente de Caixa, ao lado de PDV, Pacote e Fiscal, com rodízio entre as semanas como os demais.

## Rodízio de turnos por posto (cedo/tarde)

Na aba **Rodízio** (Frente de Caixa), defina para cada posto (**Pacote**, **Fiscal**, **Recepção**) quantas colaboradoras ficam no turno **cedo** e quantas no **tarde** (cedo = entrada antes de 09:00, ajustável). O **posto de cada colaboradora é o da ficha e não muda**: o rodízio é de turnos. A cada semana cada uma avança uma vaga e alterna entre cedo e tarde; cada posto é contado separadamente. Estudante/mãe com restrição ficam nas vagas cedo. Se o número de colaboradoras do posto for diferente do de vagas, o app avisa. A geração automática usa essa configuração.

## Turno de domingo (novo)

A aba **Turnos** tem um cartão **Domingo** por semana, com dois tipos: **Até o meio-dia** (padrão: entrada 07:40, saída 12:00, direto e sem intervalo; acima de 6h seguidas o app dá erro) e **Dia todo** (entrada, saída para almoço de 2h, retorno e saída calculada pela carga do modelo, como nos dias normais). Na Frente de Caixa, o domingo exige pelo menos 1 colaboradora no posto **Fiscal** e 1 na **Recepção**: a Semana 1 só libera o revezamento quando isso é atendido, e a conformidade acusa erro nas demais semanas.


## Postos por setor (novo)

O mesmo modelo da Frente de Caixa vale para os outros setores. O posto é fixo da colaboradora (escolhido na ficha, vale nas 4 semanas) e o rodízio é de turnos cedo/tarde por posto, na aba **Rodízio**:

| Setor | Postos | Obrigatórios no domingo |
|---|---|---|
| Frente de Caixa | PDV, Pacote, Fiscal, Recepção | Fiscal e Recepção |
| Açougue e Frios | Açougue, Frios, Repositor de Frios, Limpeza | Açougue e Frios |
| Loja e Depósito | Depósito, Reposição, Troca de Etiqueta, Cartaz, Limpeza | Depósito e Reposição |
| Padaria | Produção, Atendimento, Limpeza | Produção e Atendimento |

Horti Fruit segue sem postos. A Semana 1 só libera o revezamento de domingos quando cada posto obrigatório tem alguém marcada; nas demais semanas a conformidade acusa erro se faltar. As exigências de domingo ficam na constante `SUNDAY_POSTS` do `app.js`, se quiser ajustar (por exemplo, incluir Limpeza).


## Excluir colaboradora, folgas sem sábado e importação de planilha

- **Excluir:** botão vermelho "Excluir" ao lado do número de cada colaboradora na ficha. Ela sai das 4 semanas, a numeração é refeita, o rodízio é reajustado e folgas e PDVs são recalculados (domingos e turnos das demais ficam como estão). Dá para desfazer na aba Gerar.
- **Folgas sem sábado:** a sugestão de folgas, no 5x2 e no 6x1, não usa mais o sábado (só segunda a sexta). Escolhas manuais continuam livres.
- **Importar planilha:** no topo, "Importar planilha…" aceita .xlsx ou .csv com as colunas Nome, Setor e Posto (opcional: Estudante/Mãe). O app reconhece o setor e o posto de cada colaboradora, ajusta a quantidade nas 4 semanas e aplica nomes, postos e restrições. Se o arquivo tiver uma aba por setor, o nome da aba vale como setor; sem coluna Setor, vale o setor aberto. "Baixar modelo" gera um exemplo. Antes de aplicar, o app mostra um resumo e avisos de nomes de setor/posto não reconhecidos; dá para desfazer na aba Gerar.


## Logo

A logo do Supermercados Bom Dia · São Luiz fica em `logo.png` (mantenha o arquivo na mesma pasta do `index.html`). Para trocar, substitua esse arquivo.


## Rodízio único + Operadora Caixa (novo)

- A aba **Rodízio** agora tem somente o **rodízio de turnos dos postos** (cedo/tarde), em todos os setores. O rodízio antigo por quantidade de turnos foi removido. Sem ajuste manual, as vagas são metade cedo e metade tarde das colaboradoras do posto; edite os números quando quiser.
- **Frente de Caixa:** postos Operadora Caixa, Pacote, Fiscal e Recepção. O PDV deixou de ser posto: quando a colaboradora é "Operadora Caixa", aparece na ficha a caixa **PDV da semana** para escolher o número (cada semana pode ter um PDV diferente). A geração automática distribui PDVs sem repetir no mesmo dia e horário.
- **Horti Fruit** usa o posto único "Equipe" para poder ter rodízio de turnos cedo/tarde. Os demais setores seguem com seus postos (Açougue/Frios/Limpeza, Depósito/Reposição/Limpeza, Produção/Atendimento/Limpeza).
- Posto exigido no domingo com só 1 colaboradora: como ninguém pode trabalhar dois domingos seguidos, o app acusa erro nas semanas alternadas; para evitar, tenha pelo menos 2 colaboradoras nesse posto.

- **Planilha de funcionários da folha:** o importador acha o cabeçalho mesmo com linhas acima (ex.: "Empresa: ..."), usa só Nome e Departamento (ignora PIS, CPF etc.) e converte o departamento em setor + posto: FRENTE DE CAIXA → Frente de Caixa/Operadora Caixa; PACOTE, RECEPÇÃO → Frente de Caixa; AÇOUGUE, FRIOS → Açougue e Frios; REPOSIÇÃO, DEPÓSITO, LIMPEZA, ADMINISTRATIVO, GERAL → Loja e Depósito; PADARIA → Padaria; FLV → Horti Fruit. Nomes em MAIÚSCULAS viram "Nome Sobrenome".

- **PDV só na Frente de Caixa:** nos demais setores some o cartão "PDVs em uso", a aba PDVs, a escolha de PDV na ficha e o painel de alertas de atendimento.


## Tela responsiva e análise de folgas (novo)

- A tabela da escala se adapta à largura da tela e, no celular, vira um cartão por colaboradora (nada mais fica cortado).
- No fim da página, a seção **Análise de folgas** mostra, para a semana aberta: pontos de atenção (dias mais vazios, folgas desiguais, sábado, domingo abaixo do mínimo, posto com 1 só pessoa); quadro por turno e por posto com quantas trabalham em cada dia e o que sobra se mais 1 folgar (vermelho/amarelo); e quem está de folga em cada dia.
- A sugestão de folgas do 5x2 agora espalha melhor as folgas de segunda a sexta.

- **Recepção e Fiscal sem folga no mesmo dia:** a sugestão e a geração de folgas distribuem as folgas das colaboradoras de cada um desses postos em dias diferentes (segunda a sábado; o domingo segue a regra de domingo alternado). Na ficha, o app bloqueia marcar uma folga que outra do mesmo posto já tem, e a conformidade acusa erro se houver coincidência. Com mais de 3 colaboradoras no posto a coincidência pode ser inevitável e vira só um aviso.

- **Folgas equilibradas por turno:** "Sugerir folgas" e "Gerar" escolhem os dias de folga olhando o turno de cada colaboradora, para que cedo, meio e tarde fiquem com quantidades parecidas em todos os dias (nos testes a diferença entre dois dias do mesmo turno ficou em no máximo 1 pessoa). Mantém: sem sábado, Recepção/Fiscal em dias diferentes, domingo alternado e no máximo 6 dias seguidos. Na geração automática, os turnos do rodízio dos postos são definidos antes das folgas.

- **Domingo "Dia todo":** a saída agora é um campo editável (a sugestão inicial vem da carga do modelo, mas nada é recalculado depois). Se mudar a entrada, a saída acompanha o mesmo deslocamento. A conformidade avisa se a jornada ficar abaixo da carga do modelo e dá erro acima de 10h por dia.

- **Conferência de folgas:** a Análise de folgas mostra "N colaboradoras × 2 folgas = X" contra a soma real da semana (5x2) e aponta quem está fora do padrão. O domingo não trabalhado conta como uma das 2 folgas; no 6x1 quem trabalha no domingo tem 1 folga e quem não trabalha tem o domingo mais 1 extra.

- **Folgas pensadas pelo atendimento:** na aba Gerar, "Movimento esperado por dia" (Baixo/Médio/Alto/Muito alto, com padrão de supermercado: segunda e terça fracas, sexta alta, sábado muito alto). A sugestão e a geração de folgas concentram as folgas nos dias fracos e poupam os de pico, por turno; mantêm ao menos metade de cada turno presente e nunca deixam um posto (Fiscal, Recepção, Pacote…) sem ninguém. A Análise de folgas mostra o movimento de cada dia.

- Corrigido: aviso antigo "o turno termina depois do fechamento de domingo" não aparece mais; o domingo usa apenas o horário do cartão Domingo.

- **Rodízio de turnos corrigido:** todas as colaboradoras do posto entram no rodízio (antes quem estava nas primeiras posições ficava sempre cedo nas 4 semanas). A cada semana o grupo avança o número de vagas "cedo", então quem estava cedo vai para a tarde e vice-versa. Se o número de vagas não bate com o de colaboradoras, o app mantém a proporção cedo/tarde e avisa. Posto com 1 colaboradora só alterna se você configurar 1 cedo e 1 tarde.

## Impressão resumida
"Imprimir escala" gera exatamente 2 folhas A4 paisagem: 1 folha com a escala da semana (colaboradora, posto, entrada, almoço, saída e folgas) e 1 folha com a escala de domingo. A densidade da letra se ajusta ao número de colaboradoras.

## PDV ao gerar as semanas
Ao gerar as escalas, quem trabalha no 1º turno (entrada mais cedo) recebe os PDVs mais baixos (1 a 4 primeiro); os turnos seguintes pegam os números livres seguintes. Ninguém divide o mesmo PDV no mesmo dia e horário.

## PDVs de cada turno (selecionável)
Na aba **Regras** (Frente de Caixa) há o bloco "PDVs de cada turno": marque quais PDVs cada turno usa (ex.: 1º turno = PDV 1 a 4). Mostra quantas operadoras há em cada horário e avisa se faltarem PDVs marcados. Vale ao aplicar o rodízio, ao gerar a escala e no botão "Aplicar PDVs nas 4 semanas". Sem marcação, o sistema escolhe automático. Quem passar da quantidade marcada usa outro PDV livre.

### Troca de operadora no mesmo PDV
Se há mais operadoras do que PDVs, o mesmo PDV pode ser marcado em mais de um turno. Sem PDV livre, a operadora do turno seguinte assume o PDV de quem sai antes, e o painel lista "Trocas de operadora nesta semana" (quem sai, horário da troca e quem assume).

### Limite de PDVs por turno
Cada turno só deixa marcar tantos PDVs quanto operadoras tem naquele horário (ex.: 4 operadoras cedo = até 4 PDVs; 8 à tarde = até 8). Os demais ficam bloqueados até desmarcar algum.

### Baixar para imprimir
O botão **Baixar para imprimir** gera um arquivo .html com a folha da semana e a folha de domingo. Abra o arquivo baixado: a janela de impressão abre sozinha (A4 paisagem, 2 folhas). Útil quando o botão "Imprimir escala" não funciona na prévia do navegador.

### Troca de PDV na impressão
Quando um PDV é dividido entre turnos, a escala impressa (e o arquivo "Baixar para imprimir") mostra, só na operadora que assume o PDV, a partir de que horas ela entra no lugar da outra ("após 17:20").

### Domingo na impressão
A folha de domingo não mostra mais a coluna "Turno".

### PDVs no domingo (aba Regras)
Bloco próprio para o domingo: marque quais PDVs funcionam no domingo (no máximo um por operadora de caixa escalada no domingo). Cada operadora de caixa escalada assume um deles, na ordem da numeração, na escala de domingo e na impressão. Sem marcação, usa o PDV da semana.

### Aba Equipe com PDVs
A quantidade de PDVs disponíveis agora fica na própria aba **Equipe** (Frente de Caixa); a aba "PDVs" deixou de existir.

### Ajustes de leitura na impressão
Título e datas da semana centralizados; colunas mais juntas (sem o espaço grande entre posto e entrada); folgas no formato "Seg. 09/11 e Ter. 10/11" (dia da semana, dia e mês na mesma célula).

### Data no cabeçalho do domingo
O cabeçalho da folha de domingo (impressão e arquivo "Baixar para imprimir") traz "Escala de domingo · data".

### Impressão adaptável
A letra e a altura das linhas se ajustam ao número de colaboradoras (poucas = letra grande; muitas = letra menor) para ocupar a folha inteira, com as colunas distribuídas na largura toda. Continua sendo 1 folha da semana + 1 folha de domingo.

### Mesmo layout nos dois botões
"Baixar para imprimir" agora gera o arquivo a partir da própria página e do mesmo CSS de impressão do botão "Imprimir escala", então o layout é idêntico (cabeçalho, título centralizado, colunas, trocas de PDV e escala de domingo).

### Impressão: um único documento
"Imprimir escala" e "Baixar para imprimir" geram exatamente o mesmo documento (mesma função `buildPrintHtml`): o que aparece na tela ao abrir o arquivo é o que sai no papel. Qualquer ajuste de layout é feito nesse documento e vale para os dois botões.

### Troca de PDV também na prévia
A prévia da escala (tela) mostra, ao lado do PDV da operadora que assume, o horário da troca em vermelho, por exemplo "(após 17:20)", igual ao documento impresso.

### Mínimo por posto no domingo (aba Regras)
Em vez de um mínimo geral, cada posto do setor tem o seu mínimo de colaboradoras no domingo (− / + ou digitando). Já vem preenchido com o que estava definido: Frente de Caixa = Operadora Caixa 2, Fiscal 1, Recepção 1 (total 4); Açougue e Frios = Açougue 2, Frios 2 (total 4); Loja e Depósito = Depósito 1, Reposição 1 (total 2); Padaria = Produção 1, Atendimento 2 (total 3); Horti Fruit = Equipe 1. O total do setor é a soma dos postos. A conformidade avisa quando um posto fica abaixo (erro se ficar sem ninguém) e a sugestão de domingos tenta cumprir cada posto. "Voltar ao padrão do setor" restaura.

### Adicionar colaboradora e escalar no domingo (na prévia)
- **Semana:** abaixo da tabela, "+ Adicionar colaboradora" (com escolha do posto) cria a colaboradora nas 4 semanas e já recalcula turno, folgas e PDV. O domingo dela começa como "não trabalha".
- **Domingo:** abaixo da escala de domingo, "+ Adicionar ao domingo" escolhe uma colaboradora já cadastrada e marca que ela trabalha naquele domingo (não cria colaboradora nova), recalculando as folgas da semana. Respeita as regras: não trabalhou o domingo anterior nem trabalha o próximo, no máximo 2 domingos no mês, restrita não passa das 18h e domingo fechado por feriado. Quem não pode aparece desabilitada, com o motivo.
- Ambos podem ser desfeitos em "Gerar".

O botão "+ Adicionar colaboradora" tem um campo **Nome**: o nome digitado vale nas 4 semanas e é convertido para MAIÚSCULAS (ex.: "maria das graças" vira "MARIA DAS GRAÇAS"). Sem nome, usa "Colaboradora N". Enter no campo também adiciona.

### Edição direto na prévia da escala
A tabela da prévia é editável: **Turno** (lista), **Posto** (lista; na Operadora Caixa também o **PDV**) e **Folgas** (botões Seg a Sáb; o Dom aparece marcado quando a pessoa não trabalha no domingo). Usa as mesmas regras das fichas: limite de folgas (2 no 5x2, 1 no 6x1), Recepção e Fiscal sem folgar no mesmo dia, domingo sem dois seguidos. Turno, PDV e folgas valem para a semana aberta; posto e nome valem nas 4 semanas. A impressão não mostra os controles, só o texto.

### Configuração da semana no topo
O painel "Configuração da semana" (abas Equipe, Turnos, Rodízio, Regras e Gerar) agora fica acima da prévia, em largura total, e a prévia ocupa a largura toda da tela. O botão **Recolher configuração** esconde o painel para dar ainda mais espaço à prévia (o app lembra a escolha neste dispositivo).

### Botões agrupados e alinhados
Na aba **Equipe** os botões ficam em dois grupos alinhados ("Copiar para as outras semanas" e "Sugestões automáticas"), com o mesmo tamanho; restaurar e backup ficam numa linha de rodapé. Os botões do topo (importar, modelo, imprimir, baixar) ficam em grade, e nas demais abas os botões alinham à esquerda com tamanho padrão.

### Botões de folga com data
Na tabela da prévia, cada botão de folga mostra o dia e a data (ex.: "Seg 09/11"). O botão **Dom** fica ao lado, ocupando a altura das duas linhas (entre Qua e Sáb), indicando "folga" ou "trabalha" no domingo. A altura da linha não aumenta.

- Coluna "Limite c/ extras" da prévia com metade da largura (89px).
- Cadastro da semana: botão Recolher/Expandir configuração.
- Disposição de horários: botão Recolher/Expandir.
- Análise de folgas: botão Recolher/Expandir; Conformidade trabalhista movida para o final da página.
- Botões Recolher/Expandir configuração com tamanho único (220px).
- Login e banco de dados no Supabase (sync.js, supabase-config.js, supabase/schema.sql e supabase/LEIA-ME.md). Sem configuração, o app funciona só no aparelho.
- Corrige sincronização quando o navegador bloqueia armazenamento (iPhone); botão Atualizar da nuvem.
- Faixa de diagnóstico da sincronização (parte de baixo da tela) para conferir o que veio da nuvem.
- Botão Sair (vermelho) e Atualizar da nuvem visíveis na barra do usuário.
- Removido o botão Imprimir escala; fica só Baixar para imprimir.
- Corrige sincronização dos nomes: a lista de nomes (roster) agora vai junto com cada setor na nuvem; dados antigos recuperam os nomes da semana 1.
- Dados 100% na nuvem: o app só abre com login e conexão; nenhuma escala, nome ou folga é lida/gravada no aparelho (só preferências visuais e o login). Antes de salvar confere a versão do setor: se outra pessoa alterou, recarrega a versão nova e avisa. Perda de conexão bloqueia o app até recarregar da nuvem.
- Painel de administração (admin.js + função admin-usuarios): contas, senha, nível (administrador/usuário), bloquear, excluir, atividade e histórico. Cada conta tem os próprios dados; o administrador pode abrir e editar os de qualquer conta. Botão Sair refeito; removido Atualizar da nuvem.

- Backup completo (baixar/restaurar) no painel; recuperar senha por e-mail e trocar a própria senha; conta nova abre em branco; ajustes de desempenho das regras de acesso (RLS) e índices.

- Build 76: desfazer/refazer (Ctrl+Z / Ctrl+Y), histórico de versões para a própria conta, erros do app registrados na aba Atividade, modo Resumo/Editar no celular, instalar como aplicativo (manifest + ícones), enviar a escala por WhatsApp, regras configuráveis (sábado, postos do setor, quem não folga junto), ordem das linhas mantida ao editar na tabela, teto da fonte do domingo na impressão. Código: app.js formatado, ganchos `afterRender`, restos removidos, faixa de diagnóstico removida.

## Estrutura do código
- `index.html` – página; carrega `app.js` e depois, em ordem, a biblioteca do Supabase (`vendor/supabase.js`, com reserva no jsDelivr), `supabase-config.js`, `admin.js` e `sync.js`.
- `app.js` – regras da escala e desenho da tela. Depois de cada `render()` rodam os ganchos de `afterRender`.
- `sync.js` – login, dados na nuvem, desfazer/refazer, histórico da conta, troca de senha, registro de erros.
- `admin.js` – painel de administração.
- `supabase/` – banco (`schema.sql`), função `admin-usuarios` e instruções.
- `tests/` – testes automáticos. Rodar: `npm install --no-save playwright && npx playwright install chromium && node tests/run.js`. No GitHub rodam sozinhos a cada envio (aba Actions).

- **Semana de domingo a sábado:** o domingo abre a semana em todo o app. No 6x1 cada semana tem 1 folga (sem folga extra); contas antigas recomeçam a escala (nomes e postos ficam) na primeira abertura.

## Completar as 4 semanas (build 92)
A aba **Equipe** tem 3 botões de preenchimento: **Completar as 4 semanas** (equipe, modelo, PDVs, turnos, domingos e folgas, sempre a partir da Semana 1),
**Copiar preenchimento completo** (semana aberta idêntica nas outras) e **Sugerir folgas só desta semana**.
Se a Semana 1 não tem domingos marcados, o app escolhe (respeitando o mínimo por posto, sem domingos seguidos e com ao menos 2 domingos de folga por mês); se já tem, mantém os seus.

## Férias/atestados, resumo do ciclo e confirmações (build 95)
- **Férias / atestado**: na ficha de cada colaboradora (Colaboradoras ativas) registre o tipo e o período. Vale pelas datas, em qualquer semana: nesses dias ela sai da escala, da cobertura e do domingo; as folgas da semana são recalculadas e o app tenta colocar uma substituta do mesmo posto no domingo.
- **Resumo por colaboradora**: no fim da página, domingos trabalhados/de folga, folgas, dias, horas no ciclo, maior sequência e dias de ausência.
- **Completar as 4 semanas** pergunta antes de substituir semanas 2 a 4 alteradas à mão.
- **Aba Regras** avisa quando um posto tem menos pessoas do que o dobro do mínimo de domingo (não dá para alternar).
- Banco: `setor_permitido` não pode mais ser chamada sem login.

## Saída automática por inatividade (build 101)
Sem uso (clique, tecla, rolagem ou toque), o app desconecta sozinho: **15 minutos** para administrador e **30 minutos** para usuário.
Um minuto antes aparece o aviso "Você ainda está aí?" com o botão **Continuar conectado**. As alterações pendentes são salvas antes de sair.
Reabrir o site depois de ficar parado por mais que o limite também pede login de novo. Os tempos ficam em `sync.js` (`inatCfg`).

## Horário limitado ao fechamento, almoços automáticos e turno fixo (build 102)
- **5x2 = 42h semanais** (8h24 por dia; 6x1 = 7h20 por dia). A tela de Conformidade e o botão do modelo mostram a carga correta.
- **Entrada limitada pelo fechamento**: entrada + carga + 2h de almoço não pode passar do fechamento de segunda a sábado (Regras). Com fechamento às 19h30, a entrada máxima é 09h06 no 5x2 e 10h10 no 6x1; entrada mais tarde é recusada com mensagem vermelha. Trocar 6x1 → 5x2 (ou mudar o fechamento) antecipa a entrada sozinho, e continua editável.
- **Almoços em cascata**: com 2 turnos, o 2º almoça quando o 1º volta; com 3 ou mais, 1h de diferença entre os almoços. Mudar o almoço (ou a entrada) de um turno leva os seguintes junto. Qualquer alteração que deixe a loja sem ninguém trabalhando é recusada, e a Conformidade aponta buracos que já existam.
- **Turno fixo**: caixinha na ficha da colaboradora. Trava o turno nas 4 semanas (rodízio, Completar as 4 semanas e plano dos postos respeitam); a escolha do turno só libera ao desmarcar. Fica salva na ficha (roster).
- **Domingo e férias/atestado**: quem está de férias aparece em "Não podem" com o motivo "de férias" (ou atestado/afastamento).

### Ajuste (build 103)
- Trocar de modelo mexe na entrada **nos dois sentidos**: turnos que terminam no fechamento continuam terminando nele (6x1 → 5x2 antecipa, 5x2 → 6x1 atrasa).
- A cobertura do almoço olha os turnos configurados (não depende de quem está escalada em cada um). Com 2 turnos, o almoço do 2º nunca fica antes do retorno do 1º (ajuste automático com aviso); almoços coincidentes de dados antigos são refeitos sozinhos.

### Fiscal e Recepção folgam em dias diferentes (build 104)
Os postos marcados em Regras → "Não folgam no mesmo dia" (padrão: Fiscal e Recepção) agora formam **um grupo só**: nenhuma colaboradora de um posto folga no mesmo dia que a de outro posto do grupo (antes só valia dentro do mesmo posto). Vale nas sugestões de folga, ao marcar à mão e no alerta da Conformidade. Com 5x2 isso reparte as folgas de segunda a sexta (até 3 pessoas no grupo cabem sem repetir dia).

### Botão "Corrigir" nos erros (build 105)
Os avisos vermelhos que o app sabe resolver sozinho ganham um botão **Corrigir** no fim da mensagem (no aviso acima da tabela e na Conformidade): folga obrigatória faltando (agora com os nomes) e folgas juntas de Fiscal/Recepção recalculam as folgas da semana; almoços sem cobertura refazem a cascata; jornada que passa do fechamento antecipa a entrada. Se o app não conseguir, avisa em vermelho. Guarda o estado anterior para desfazer.

### Saída por inatividade e atualização (build 106)
Teste com relógio simulado nos tempos reais (admin 15 min, usuário 30 min: aviso 1 min antes e volta ao login). Aba aberta com versão antiga não tem o recurso; agora uma aba parada há mais de 2 min e sem nada por salvar se atualiza sozinha quando sai versão nova.

### Trocar o e-mail no Painel ADM (build 107)
Em Painel ADM → usuário → Editar há o campo **E-mail (usado para entrar)**. Ao salvar, a função `admin-usuarios` (v7) troca o login no Auth e em `perfis`; a senha continua a mesma e o e-mail antigo fica registrado na aba Atividade. E-mail já usado por outra conta é recusado. Requer reimplantar a função (já feito no projeto; para outro projeto: `supabase functions deploy admin-usuarios`).

### Completar a partir da semana aberta (build 108)
O botão de completar agora usa a **semana que está aberta como base** e só refaz as semanas **seguintes**: na Semana 1 é "Completar as 4 semanas"; na Semana 2 vira "Completar as Semanas 3 e 4" (a Semana 1 não é alterada); na Semana 3, "Completar a Semana 4"; na Semana 4 fica desativado. Se as semanas que serão substituídas foram mexidas à mão, o app pergunta antes (e diz o que não muda). Dá para voltar com Desfazer.

## Build 281 — Imprimir todos os setores com o domingo

- Na impressão de todos os setores, as folgas com data voltam a mostrar o domingo (trabalhado em amarelo, folga em vermelho), igual à Escala semanal de um setor. O período começa no domingo.
- Continua sem folha de domingo separada.

## Build 272 — Conferir ponto com todos os setores

- Quem tem mais de um setor abre a conferência do ponto já em "Todos os setores": os problemas de todos os setores aparecem juntos, com a coluna Setor. Setores sem ninguém batendo ponto no relógio ficam de fora.
- Tem uma caixa "Setor" para conferir um setor só, sem trocar o setor do app.
- Num setor só, quem é de outro setor aparece à parte, com o botão "Conferir <setor> (n)". A lista "não estão em nenhuma escala" fica só com nome diferente ou pessoa nova.

## Build 271 — Excluir colaboradora com semana travada

- Com alguma semana travada, Excluir não fica mais só no aviso: oferece tirar a pessoa só das semanas destravadas.
- Nessas semanas ela fica como "Saiu da escala" (some da escala, do domingo, das folgas e dos PDVs) e as folgas são recalculadas; nas travadas ela continua como estava. Se a última semana está destravada, vale dali em diante.
- Dá para desfazer na aba Gerar.

## Build 270 — Imprimir todos os setores em uma coluna

- Na visão geral (Todos os setores), a impressão agora usa uma coluna só, na largura da folha, com um setor embaixo do outro, no mesmo tamanho de letra da Escala semanal.
- Se não couber, continua na folha seguinte: o cabeçalho da tabela se repete e a faixa do setor não fica sozinha no fim da folha.

## Build 269 — "Imprimir todos numa folha" no padrão da Escala semanal
- A folha de todos os setores agora usa o mesmo visual da impressão da Escala semanal: cabeçalho com a logo e a linha amarela, título "Escala semanal · Todos os setores" com as datas, faixa azul por setor, colunas Colaboradora, Posto, Entrada, Almoço, Saída e as **folgas com data** (mesmas cores e legenda).
- **Sem o domingo** (segunda a sábado). Setores em 2 colunas, com o tamanho da letra ajustado para caber numa folha.

## Build 268 — Imprimir todos os setores numa folha
- Em **★ Todos os setores (visão geral)**, botão **🖨 Imprimir todos numa folha**: a semana escolhida nas abas, com todos os setores numa folha A4 deitada (setores em 2 colunas). Cada pessoa com o turno da semana e os dias (✓ trabalha, F folga, Fér férias/atestado, — loja fechada), e embaixo de cada setor quantos trabalham por dia. Com o tamanho atual da loja (55 pessoas) cabe numa folha.
- Teste `tests/visao-geral-imprimir.js`.

## Build 267 — Adicionar ao domingo mostra o turno da pessoa
- Na lista "Colaboradora" do **Adicionar ao domingo**, cada pessoa mostra o posto e o **turno da semana com horário** (ex.: "Agenor · Pacote · 1º turno 07:00–17:24").
- Ao lado aparece **"No domingo: …"** com o horário que ela faria: o horário único do domingo, ou, com vários turnos, o turno lembrado dela (já escolhido no "Turno"; trocar o turno atualiza o horário).
- Teste `tests/domingo-adicionar-turno.js`.

## Build 266 — Tirar ou pôr alguém no domingo pergunta o que fazer com as folgas
- Ao desmarcar/marcar o domingo de alguém (chip "Dom" na escala ou "Remover" na escala de domingo), aparece um balão: **Ajustar só as folgas dela(e)** (padrão: tira ou põe 1 folga só dessa pessoa, mantendo a folga fixa e escolhendo o dia em que o posto dela tem mais gente; se passar do limite de dias seguidos, mexe só nas folgas dela), **Não mexer: eu ajusto à mão** (os erros mostram o que falta) ou **Recalcular as folgas de todo mundo** (como era antes). Cancelar não muda nada.
- Antes, tirar alguém do domingo recalculava as folgas da semana de todo mundo.
- Teste `tests/domingo-balao-folgas.js`.

## Build 265 — Rodízio de turnos dos postos de cada semana
- Os números do **Rodízio de turnos dos postos** (quantas de cada posto em cada turno) agora são **da semana aberta** (`semana.postShifts`; etiqueta "só da Semana N"). Semana sem os seus segue os do setor, então nada muda sozinho.
- Botões no mesmo padrão: **Só nesta semana**, **↪ Nesta e nas próximas** (novo) e **⇉ Em todas as semanas**. Os dois últimos levam os números da semana aberta junto e refazem o rodízio. **Limpar escolha (automático)** limpa em todas as semanas.
- O **+ / −** do turno na Análise de folgas muda só a semana aberta.
- O aviso "A Semana N está diferente" também compara o rodízio dos postos; **Igualar** copia os números e refaz o rodízio.
- Botões do rodízio numa linha (antes ficavam em caixas altas).
- Teste `tests/rodizio-postos-por-semana.js`.

## Build 264 — Limite de dias seguidos pelo modelo de cada semana
- Antes, bastava **uma** semana do setor em 6x1 para o setor inteiro aceitar 7 dias seguidos e o quadro **Dias seguidos de trabalho** sumir da aba Regras. Por isso 6 dias seguidos numa semana em 5x2 não davam erro (caso Maria Luísa: 15 a 20/12).
- Agora cada semana usa o limite do modelo dela: 5x2 segue a escolha da aba Regras (5, padrão, ou 6); 6x1 fica com 7 (alerta amarelo). A sequência que passa de uma semana para outra usa o maior limite entre as semanas que ela toca (quem sai de uma semana em 6x1 ainda pode chegar a 7). Vale para erros, Corrigir, Recalcular, Completar, feriados e ciclo novo.
- O quadro só some quando **todas** as semanas do setor estão em 6x1.
- Teste `tests/dias-seguidos-por-semana.js`.

## Build 263 — No dia, a dona fica no PDV do turno dela
- Caso real (Segunda 14/12, Frente de Caixa): Anne, do 1º turno e dona do PDV 1, aparecia "hoje no PDV 11" porque a Kelyn, do 2º turno, estava no PDV 1 por revezamento. No acerto do dia, em empate, quem entrava mais cedo era tirada do PDV.
- Agora, quem está num PDV marcado para **outro** turno muda primeiro e, em empate, **quem entra mais tarde é quem muda**. A operadora do 1º turno fica no PDV marcado para ela, e a do 2º vai para um PDV livre.
- Sem PDV marcado livre, abre um PDV livre (de preferência um não marcado para ninguém, que aparece destacado na cobertura) em vez de deixar duas operadoras no mesmo PDV ao mesmo tempo.
- Teste `tests/pdv-dia-dona-fica.js`.

## Build 260 — Regras dos postos por semana, botões iguais e aviso de semana diferente
- **Por semana:** na aba Regras, **Mínimo no domingo**, **Pode ficar sem ninguém** e **Evitar folga em** de cada posto passam a valer só para a semana aberta (`semana.sundayPostMin` e `semana.regrasPosto`). Na 1ª mudança a semana guarda as regras atuais de todos os postos. Semana sem as suas segue a regra do setor, então nada muda sozinho. **Em uso** e **Não folgam no mesmo dia** continuam do setor. Gerar, Sugerir, Corrigir, domingos e conformidade usam as regras de cada semana.
- **Botões iguais em tudo que é de cada semana:** "⇉ Em todas as semanas" e "↪ Nesta e nas próximas" na aba Equipe (quantidade, modelo e PDVs disponíveis, sem copiar folgas nem pessoas), na aba Turnos (turnos e domingo; substitui "Replicar turnos nas outras semanas") e na aba Regras (regras dos postos da semana). Os botões do rodízio, dos PDVs de cada turno e dos turnos por posto passam a usar os mesmos nomes ("Só nesta semana", "Em todas as semanas", "Nesta e nas próximas").
- **Aviso de semana diferente** no topo da configuração: "A Semana N está diferente de: Semana X (turnos, domingo, quantidade/modelo/PDVs, regras dos postos)", com **Igualar as outras semanas a esta** (copia só o que está diferente; semanas com cadeado não mudam) e **Está certo assim** (esconde até mudar de novo). Semanas travadas ou do ponto não entram na comparação.
- Teste `tests/semana-regras-diferencas.js`.

## Build 259 — "Domingo com vários turnos" de cada semana
- A chave **Domingo com vários turnos** (aba Turnos) agora vale **só para a semana aberta** (etiqueta "só da Semana N"). Dá para ter turnos no domingo numa semana e horário único em outra.
- **Replicar turnos nas outras semanas** leva junto a chave e os turnos do domingo (quem fica em cada turno continua sendo escolhido em cada domingo). Replicar de uma semana desligada desliga nas outras; os turnos guardados não se perdem e voltam se ligar de novo.
- "Salvar e replicar nos próximos domingos" (balão dos turnos do domingo) também liga a chave nesses domingos.
- Contas antigas: semana que ainda não tem a sua escolha segue a chave antiga do setor, então nada muda sozinho.
- Teste `tests/domingo-varios-por-semana.js`.

## Build 258 — Salvar sem perder alterações, impressão com escolhas, PDVs na cobertura e "Quem pode trocar de turno"
- **"Outra pessoa alterou… suas alterações pendentes foram substituídas"** (e não salvava): era o eco da própria gravação. O banco devolve o JSON com as chaves em outra ordem e o aviso de tempo real às vezes chega antes da resposta da gravação; o app achava que era de outra pessoa e trocava o que estava na tela pela versão anterior. Agora compara com as chaves em ordem e guarda o que está sendo salvo; se a nuvem tiver a minha própria versão anterior, acerta a versão e salva de novo sem perder nada. Teste `tests/sync-eco.js`.
- **Cobertura por horário:** conferida minuto a minuto com a Escala do dia (bate). Cada célula mostra os **PDVs abertos** na faixa (operadoras de caixa que trabalham pelo menos metade dela; segunda a sábado o PDV do dia, domingo os PDVs do domingo). Teste `tests/cobertura-soma-pdv.js`.
- **Botões de impressão nos quadros** (só o setor selecionado; o "Baixar para imprimir" do topo não mudou): no quadro **Cobertura por horário**, "🖨 Imprimir cobertura" (com os PDVs) e "🖨 Folhas por dia" (uma folha A4 em pé por dia: quem trabalha, horários, PDV, quem está de folga e de férias/atestado); no quadro **Quantidade de folgas por turno e posto**, "🖨 Imprimir folgas" (quem folga em cada dia, 🔒 = fixa). A folha do domingo agora mostra o PDV. Teste `tests/imprimir-quadros.js`.
- **Quem pode trocar de turno** (com "Ajustar escala por aqui" ligado): marca pessoas ou turno inteiro. No **+** da cobertura, sem folga para trazer, uma pessoa marcada passa para um turno que cubra o horário, só na semana aberta e sem quebrar regra. No **+** do rodízio por posto, cede gente de preferência um turno com marcadas. Salvo por setor; "Gerar" refaz os turnos pelo rodízio. Teste `tests/pode-trocar-turno.js`.

## Build 252 — "Turnos por posto" nunca mexe para trás
- Ligar ou desligar **Turnos por posto** agora vale **da semana aberta para frente**. Semanas anteriores à aberta e semanas **travadas** ficam exatamente como estavam (turnos, horários, foto do cadeado) — também depois de destravar.
- Antes (build 250) a semana travada era convertida para turnos por posto; na frente de caixa a Semana 1 tinha ficado com 14 turnos (6 no Caixa).
- Teste `turnos-por-posto-travada.js` atualizado para a regra nova (inclui ligar estando na Semana 3: Semanas 1 e 2 não mudam).

## Build 246 — PDVs seguem sempre os PDVs marcados para cada turno
- **Bug:** a lista "PDVs de cada turno" só era usada no Gerar/Aplicar. Ao refazer folgas ou completar semanas, o app escolhia qualquer PDV livre — e quem não cabia nos PDVs marcados ia para um PDV **não marcado** (ex.: PDV 9), aparecendo assim na Escala do dia.
- **Agora:** em toda redistribuição o app usa primeiro os PDVs marcados do turno (e o revezamento entre eles). Só usa outro PDV quando não tem jeito (mais operadoras trabalhando juntas do que PDVs marcados).
- Nesse caso aparece um **aviso amarelo** (não trava a impressão): "Semana 2: Kelyn (1º turno) está no PDV 9, que não está marcado… O 1º turno tem 5 operadoras e só 4 PDVs marcados… Marque mais um em Turnos → PDVs de cada turno." Se houver PDV do turno sobrando, o **Corrigir** refaz os PDVs da semana.
- Versão dos arquivos do topo (preload) acertada; teste `domingo-distribui-minimo.js` agora acha a chave "Domingo com vários turnos" na aba Turnos.
- Novo teste `pdv-plano-turno.js`.

## Build 245 — Escala do dia ocupa a linha toda
- No computador, os 7 botões da **Escala do dia** agora têm a mesma largura e preenchem a linha inteira (antes ocupavam só metade e sobrava espaço à direita). No celular continua igual.

## Build 244 — Aviso de semana travada só quando ela está aberta
- Ao mexer em outra semana (ex.: turno da Semana 2), aparecia "Semana 1 está travada 🔒: nada foi alterado nela", porque uma rotina automática tentava mexer na semana travada e o app a voltava como estava.
- Agora a semana travada continua protegida do mesmo jeito (volta sozinha), mas o aviso só aparece quando ela é a semana aberta na tela.
- Novo teste `trava-aviso-so-semana-aberta.js`.

## Build 243 — Cartões no mesmo padrão em todas as abas
Mesmo cartão do "Domingo com vários turnos" (borda, faixa azul à esquerda, cantos arredondados, fundo branco; lado a lado com a mesma altura; no celular um embaixo do outro):
- **Equipe:** Quantidade de colaboradoras, Modelo de escala e PDVs disponíveis.
- **Gerar:** Geração automática, Movimento esperado por dia e Ciclo de 4 semanas (sem as linhas soltas).
- **Rodízio:** Modelo do rodízio de turnos.
- **Turnos:** Carga horária obrigatória e o quadro das caixinhas (almoço/saída automáticos, turnos por posto), conteúdo centralizado.
- **Regras:** PDVs de cada turno, PDVs no domingo (sem a caixa dupla), Dias seguidos, Preferências do Gerar, Horário de funcionamento, Domingos e Feriados.
- Cartões dos turnos continuam com a faixa amarela e os cartões dos postos não mudaram. Só CSS.

## Build 241 — Aba Turnos: os dois cartões do topo iguais
- "Quantidade de turnos" virou cartão no mesmo padrão do "Domingo com vários turnos" (borda, faixa azul à esquerda, cantos arredondados) e os dois ficam com a mesma altura, com o conteúdo centralizado na vertical. Antes um era cartão e o outro não, e ficavam desiguais.

## Build 240 — Preferências do Gerar (aba Regras)
Cartão novo **Preferências do Gerar** na aba Regras, por setor. São preferências, não regras: nunca viram erro.
- **Folgas não seguidas** (desligada no padrão): Gerar, Sugerir folgas, Corrigir e o ciclo novo tentam não colocar as folgas da pessoa uma do lado da outra (seg+ter, domingo de folga + segunda, sábado + domingo de folga da semana seguinte). Folga fixa, cobertura dos postos e "não folgam no mesmo dia" vêm antes; se não houver outro jeito, ele junta. Dá para juntar à mão.
- **Corrigir sozinho ao Gerar** (ligada no padrão = como era antes): desligada, o Gerar e o ciclo novo não rodam o "Corrigir todos" no fim; só avisam o que ficou fora da regra (caixinha de erros). Os domingos da CCT e os dias seguidos continuam sendo acertados na montagem. A pergunta do Gerar diz qual dos dois vai acontecer.
- **Domingos divididos por igual** (desligada no padrão): ao escolher quem trabalha no domingo (Gerar e ciclo novo), entra primeiro quem trabalhou menos domingos somando os ciclos guardados do setor (pelo nome). Depois, quem ficou com 2 ou mais domingos a mais que uma colega do mesmo posto troca com ela, sempre sem domingo seguido, sem passar de 2 no mês e sem férias/atestado. A Semana 1, semanas do ponto e travadas não mudam.
- Teste novo `tests/preferencias-gerar.js`.

## Build 239 — "Domingo com vários turnos" na aba Turnos
- A chave **"Domingo com vários turnos"** saiu do fim da aba Regras e foi para a aba **Turnos**, ao lado de **Quantidade de turnos** (no celular, logo abaixo). Funciona igual: vale só para o setor aberto.

## Build 238 — "Saiba mais" em Regras só quando tem texto escondido de verdade
- O "Saiba mais ▾" aparecia em textos que já cabiam inteiros (no computador, clicar não abria nada) ou que escondiam só 1 linha.
- Agora o app mede o texto na largura da tela: se cabe em até 3 linhas, mostra inteiro e **sem botão**; o "Saiba mais" só aparece quando há bastante texto escondido. Recalcula ao girar o celular ou mudar o tamanho da janela.

## Build 109 — Folga fixa
- Caixinha **Folga fixa** junto das folgas de cada colaboradora: os dias de folga marcados ficam travados em todas as semanas (salva no cadastro do setor).
- Com a caixinha marcada, o gerador (Completar, Sugerir, Corrigir, trocar modelo) não muda esses dias; as caixas dos dias travados ficam desabilitadas.
- Sem a caixinha, o gerador pode trocar a folga se precisar.
- Na 5x2, quem não trabalha domingo tem só 1 folga útil (o domingo conta), então só o primeiro dia marcado trava nessa semana.

## Build 110
- A caixinha **Folga fixa** também aparece na tabela da escala, abaixo dos dias de folga de cada colaboradora (não sai na impressão).

## Build 111
- **Turno fixo** também na tabela da escala (abaixo do seletor de turno).
- Folgas travadas por **Folga fixa** (inclusive o domingo de folga) aparecem em azul-escuro, diferente do vermelho das folgas normais e do roxo das férias.

## Build 112
- Painel ADM › Histórico: corrigido o erro "null is not an object" quando se troca de aba enquanto a lista carrega.
- Zoom (pinça e toque duplo) bloqueado no aplicativo (viewport sem escala + bloqueio dos gestos no iOS).

## Build 113 — Almoço e saída automáticos
- Na aba de turnos: caixinhas **Calcular horário de almoço automático** e **Calcular saída automática**, ligadas por padrão (valem para as 4 semanas do setor).
- Almoço manual: os almoços dos outros turnos não se mexem sozinhos; a regra "sempre alguém trabalhando" continua valendo.
- Saída manual: o campo de saída fica editável (até o fechamento).
- Tolerância de 5 minutos na troca de almoços (ex.: 1º volta às 13:00, o 2º pode sair de 12:55 a 13:05).
- Ao aumentar o número de turnos, as entradas são espalhadas (sem empilhar no mesmo horário) e os nomes seguem a ordem.

## Build 114
- **Conferir ponto (AFD)**: botão no topo; lê o AFD (Portaria 1510/671) no navegador e compara com a escala do dia: atraso, falta, batida na folga/férias, almoço fora de 1h50–2h, mais de 6h sem pausa, hora extra e saída antecipada. Lista também quem bateu e não está na escala. Arquivo `afd.js`.
- **Copiar preenchimento completo**: só para as semanas seguintes, com confirmação.
- **Desfazer** (↶) no topo da página: Completar, copiar, trocar modelo/nº de turnos, caixinhas de automático, Corrigir.
- **Corrigir** também em "domingo sem posto / abaixo do mínimo".
- Conflito de folgas (Fiscal/Recepção) com folga fixa: o aviso mostra quem está com 🔒 e diz o que fazer.
- **Cadeado 🔒** ao lado do nome (turno fixo) e nas folgas (folga fixa), na tela, na impressão (folgas) e no WhatsApp (com legenda).

## Build 115
- Aba **Rodízio**: seletor "Modelo do rodízio de turnos" por setor: **semanal** (troca toda semana), **quinzenal** (semanas 1-2 iguais, 3-4 trocam) ou **mensal** (4 semanas iguais; gira ao avançar o ciclo). Vale para o rodízio dos postos e para "Aplicar rodízio"; ao avançar o ciclo no quinzenal/mensal a equipe gira de turno (turno fixo não gira).
- Aba **Regras** passou a ser a última.

## Build 116
- Botão "Enviar por WhatsApp" escondido por enquanto (o código continua no app).
- Impressão: coluna de folgas com os 7 dias da semana (como na tela): folga em vermelho, domingo de folga em vermelho, domingo trabalhado em amarelo, férias/atestado em roxo. A página do domingo também mostra as folgas.
- Atualização automática: verifica a cada 1 min e atualiza sozinha a aba parada há 30 s sem nada por salvar (antes 2 min).

## Build 117 – Cidade/CCT por conta e importação do AFD na escala
- **Painel ADM:** campo **Cidade** por usuário/conta (Araruna, São Pedro do Ivaí, Peabiru, Campo Mourão, Engenheiro Beltrão, Terra Boa). Coluna `perfis.cidade`; edge function `admin-usuarios` v8 valida e grava. A cidade aparece ao lado do nome (📍). Araruna, Peabiru, Campo Mourão e Engenheiro Beltrão: base do Sindiempresarial de Campo Mourão e Região. **Terra Boa e São Pedro do Ivaí: "CCT a confirmar"** (por enquanto valem as regras de Campo Mourão; a CLT do 5x2 continua inalterável).
- **Importar planilha / AFD…:** aceita também o arquivo AFD (.txt/.afd). Para quem já está na equipe do setor aberto: ajusta turno (pela entrada típica; respeita turno fixo), domingo trabalhado e folgas (dia com movimento sem batida, respeitando folga fixa, férias e limite de folgas). Confirma antes, dá para **Desfazer**, e lista quem não é do setor.
- **Histórico do ponto:** botão novo; guarda primeira/última batida por dia (até 90 dias) no próprio setor.
- Testes: `afd-importar-escala.js`, `cidade-cct.js`.

## Build 118
- **Todos os setores (visão geral):** nova opção no seletor de setor. Mostra, por setor, a escala da semana escolhida (turno, horário, folgas com 🔒), pendências (erros/atenção) e a análise individual do ciclo. "Abrir setor" troca o setor ativo.
- **Tolerância de 15 min no fechamento:** a jornada pode terminar até 15 min depois do fechamento (ex.: fechamento 19h30 → entrada até 9h21 e saída até 19h45 sem erro). A geração automática continua mirando o fechamento exato; a carga da CLT não diminui.
- **Equipe:** o card de colaboradores ativos mostra quantas são de cada posto (operadora, pacote, fiscal, recepção) e ficou maior.
- **Turnos:** "Retorno automático (+2h)" e a nota de "+2h de almoço" só aparecem com "Calcular horário de almoço automático" ligado; a nota da saída só com "Calcular saída automática" ligado.
- **Rodízio:** modelo do rodízio em cima e rodízio de turnos dos postos embaixo, em largura total.
- **Impressão:** legenda "🔒 = folga fixa ou turno fixo" quando houver.
- Feriados municipais: pesquisados, aguardando confirmação do usuário antes de aplicar.
- Testes: `tolerancia-fechamento.js`, `visao-geral.js`.

## Build 119
- **Resumo por colaboradora no celular:** em vez da tabela larga, um cartão por colaboradora (rótulo à esquerda, valor à direita; vermelho nos problemas).
- **Corrigir nos alertas de Conformidade:** agora também nos alertas de almoço (fora da jornada / mais de 6h seguidas), de estudante/mãe escalada após 18h (move para o turno mais cedo) e de horário do domingo (ajusta ao limite ou refaz o padrão). Todos com Desfazer.
- Teste: `corrigir-restritas-domingo.js`.

## Build 120 – Semanas realizadas (AFD)
- Ao importar o AFD, o app guarda por data (`sector.realizado`) o que o ponto mostrou de cada pessoa da equipe: turno, domingo trabalhado e folgas reais.
- As semanas cobertas pelo ponto viram **realizadas** (🔒 no título e na aba da semana) e mostram o que aconteceu. O plano anterior fica guardado (`planoAntes`) e volta se a data deixar de ter dado.
- **Domingo de referência:** ao mudar a data, o plano de cada ciclo é guardado (`sector.planos`, até 8) e a escala daquele ciclo volta ao retornar; semanas com ponto mostram o realizado. Sem nenhum dado de ponto, o comportamento é o de antes (só muda as datas).
- Editar semana realizada pede confirmação (e libera só aquela semana).
- Rodízio de domingo: quem trabalhou o domingo anterior (pelo ponto) não repete.
- Testes: `afd-realizado-semanas.js`.

## Build 121
- Corrige: semanas futuras copiadas (Copiar/Gerar) apareciam como "realizadas". A marca agora é calculada pelo ponto guardado daquela data, não herdada.

## Build 122
- **Domingo por posto:** com postos que têm mínimo de domingo (ex.: Padaria, Produção = 1), "Copiar preenchimento" não completa mais até 40% da equipe com gente de qualquer posto. O total de domingo é a soma dos mínimos dos postos, e a vaga roda entre as pessoas do posto ao longo do ciclo (4 pessoas, 1 vaga → uma por semana). Sem mínimo de postos, continua o cálculo antigo.
- **Chip do domingo na coluna de folgas:** agora é clicável. Marcada = folga; desmarcar = trabalha (respeita as regras de domingo e recalcula as folgas); marcar de novo tira do domingo. Folga fixa continua travada.
- Testes: `domingo-vaga-por-posto.js`, `chip-domingo-folga.js`.

## Build 123 – Ordem da impressão
- Impressão e pré-visualização (escala semanal e de domingo): 1º por **posto** (todo mundo do posto junto, com faixa de título "Produção · 4 pessoas"), 2º por **horário de entrada**, depois horário de almoço e nome. Setores sem postos: só por horário.
- Teste: `impressao-ordem-postos.js`.

## Build 124 – Ciclos e semanas passadas
- **Navegação por ciclo no topo:** `◀ Ciclo 22/11 a 19/12 ▶`. ◀ abre o ciclo anterior (guardado ou por data, mostrando o realizado onde houver ponto); ▶ abre um ciclo já visto ou pergunta se quer avançar ao próximo. A data solta ficou em "Alterar a data".
- **Etiquetas nas abas das semanas:** Realizada (🔒, com ponto), Passada · sem ponto, Em andamento, Planejada. Semana futura nunca é realizada.
- **Avançar ciclo:** se alguma semana já passou sem AFD importado (e a conta já usa o ponto), o app avisa antes; cancelar permite importar o AFD.
- **Rodízio de domingo do ciclo novo:** usa o domingo realmente trabalhado (ponto) quando existe; o plano só quando não há ponto.
- Teste: `ciclo-navegacao-estados.js`.

## Build 125 – Correção urgente
- **Corrige:** o seletor de setor não trocava (voltava para Frente de Caixa). Regressão da build 122, que apagou a linha que grava o setor escolhido. Teste novo `trocar-setor-seletor.js` usa o seletor de verdade (os testes antigos trocavam o setor por código e não pegavam isso).

## Build 126 – Regras: dias a evitar folga por posto
- Na aba **Regras**, cada posto em uso ganhou a linha **"Evitar folga em"** (Seg a Sáb), para escolher os dias em que as sugestões de folga devem evitar aquele posto (ex.: Fiscal evita sexta e sábado, Pacote só o sábado).
- É uma preferência, não uma proibição: se a equipe não permitir outra saída, o app ainda pode usar o dia. As travas continuam valendo (metade do turno presente, nunca posto vazio, Fiscal/Recepção separados).
- O checkbox "Evitar folga no sábado" continua como padrão dos postos que não foram personalizados; um posto com lista própria usa só a lista dele.
- Valores salvos em `settings.rules[setor].avoidDays[posto]` (vai para a nuvem junto das configurações). Teste: `tests/regras-evitar-dias-por-posto.js`.

## Build 127 – Aba Regras reorganizada
- **Um cartão por posto**, com o nome grande: "Em uso", "Mínimo no domingo" (número grande com − e +, e quantos estão escalados hoje), "Não folgam no mesmo dia" e "Evitar folga em" (botões Seg a Sáb). O mínimo por posto, que ficava em outro cartão, foi unido aqui.
- **Fechamento juntos**: segunda a sábado e domingo lado a lado em um único cartão "Horário de fechamento".
- O "Evitar folga no sábado" geral e o total mínimo de domingo ficam numa faixa abaixo dos postos. Postos fora de uso aparecem esmaecidos.
- Corrigido: o campo numérico do mínimo no domingo agora salva também ao digitar (antes o painel de regras bloqueava o evento).

## Build 128 – Topo no estilo do Metas da Loja
- Faixa escura com linha vermelha: logo, setor, navegação de ciclo e, no canto direito, o **menu da conta** (clique no seu nome → Painel ADM, Histórico de alterações, Trocar senha, Sair). Fecha com Esc ou clicando fora.
- **Ações em uma fila só**, lado a lado: Desfazer/Refazer, Importar planilha…, Conferir ponto (AFD)…, Histórico ponto e Baixar para imprimir (destaque vermelho). No celular a fila rola para o lado dentro do próprio topo.
- Impressão continua com o cabeçalho claro de sempre. Teste: `tests/topo-menu-conta.js` (os testes que abriam o Painel ADM/Histórico/Sair passaram a abrir o menu primeiro).

## Build 129 – Acabamento dos botões
- "Completar as 4 semanas" e "Copiar preenchimento completo": título em uma linha e explicação pequena embaixo (antes ficavam coladas); os dois lado a lado.
- Aba Gerar: espaçamento entre textos de ajuda e controles (Movimento esperado, Avançar para o próximo ciclo).
- Os "Desfazer" ficaram claros: ↶ ↷ (ícones) = última edição (Ctrl+Z); **"↶ Desfazer em lote"** (topo e aba Gerar) = volta o último Gerar/Completar/Copiar/Importar do setor.
- Selo da Conformidade mostra "Sem erros" em verde (só fica vermelho quando há erro).
- "Recolher configuração ▴" virou "Recolher ▴", menor, nos quatro painéis.
- Rodízio dos postos: botões Aplicar/Limpar com a mesma largura.

## Build 130 – Sábado só por posto
- Removido o quadradinho geral "Evitar folga no sábado" da aba Regras: o sábado agora vem marcado em cada posto ("Evitar folga em" → Sáb) e é ajustado por posto. Quem já tinha desligado o geral continua com os postos sem o Sáb até personalizar.
- Os dias evitados somam-se ao "Movimento esperado por dia" da aba Gerar.

## Build 131 – Prévia igual à impressão
- A prévia da escala (tela) agora usa a mesma ordem da impressão: **por posto**, depois horário de entrada, almoço e nome, com a **faixa azul de cada posto** ("Operadora Caixa · 4 pessoas"). Vale também no celular (Resumo).
- Clicar nos títulos das colunas continua ordenando como antes (lista simples, sem faixas); clicar em **Posto** volta ao agrupamento. Quem já tinha escolhido outra ordenação mantém a dela; a ordem padrão antiga (por Entrada) passa para "por posto" uma única vez.
- Ao trocar turno/posto direto na tabela, as linhas continuam no lugar (aviso "Reordenar agora"), sem faixas até reordenar.
- Teste: `tests/previa-igual-impressao.js`.

## Build 132 – Conferir nomes do ponto (ao importar o AFD)
- Antes de importar o arquivo do ponto, abre o passo **"Conferir nomes do ponto"**:
  - **Da escala, sem par no ponto**: digite o nome como aparece no relógio (ou clique numa sugestão). Quem ainda é "Colaboradora N" ganha o nome do ponto. A ligação fica guardada na ficha (`afdNome`) e vale nas próximas importações.
  - **Bateram ponto e não estão na escala**: busca e marca quem é do setor, escolhe o posto e adiciona na equipe (nas 4 semanas). Quem já está na equipe de outros setores não aparece.
- Reconhecimento automático melhorado: nome do relógio cortado (30 letras), 1–2 letras trocadas (ex.: Siqueira/Sioueira) e nome curto na escala (ex.: "Joana Real" → JOANA REAL DA SILVA) quando só há um candidato. Nomes de pessoas parecidas (ex.: Jeslon/Jeslyn) não são confundidos, e dois "Alan" no ponto pedem escolha.
- Tudo desfaz com "Desfazer em lote" (inclui nomes e pessoas adicionadas). Testes: `tests/afd-conferir-nomes.js` (+ ajuste dos testes de importação).

## Build 133 — Trocar turno não volta para a prévia antiga
- Ao trocar o turno de alguém na tabela, as faixas por posto continuam aparecendo (a linha fica no lugar e aparece "Reordenar agora").
- Ao trocar o posto, a pessoa vai direto para a faixa do novo posto.

## Build 134 — Ignorar inativos há mais de 15 dias na importação do ponto
- Na etapa "Conferir nomes do ponto", a lista "Bateram ponto e não estão na escala" ganhou a caixinha **Ignorar quem não bate ponto há mais de 15 dias** (vem marcada; a escolha fica lembrada).
- Conta a partir da última batida do arquivo; quem você já marcou para adicionar nunca some da lista.

## Build 135 — Completar as 4 semanas garante 2 domingos de folga (CCT)
- "Completar as 4 semanas" (e as sugestões de domingos/folgas) agora revezam os domingos sozinhos: ninguém fica com menos de 2 domingos de folga no mês nem com 2 domingos seguidos.
- Troca primeiro com alguém do mesmo posto, sem baixar o mínimo de cada posto no domingo, e sem mexer na semana base que você marcou.
- Quando a equipe não dá conta (mínimo de domingo alto demais, folga fixa, férias), o aviso na tela diz quem ficou de fora.

## Build 136 — Botão "Corrigir" nos avisos de domingo da CCT
- Os avisos "só tem 1 domingo de folga nas 4 semanas" e "escalada em dois domingos seguidos" no painel de conformidade ganharam o botão **Corrigir**: reveza os domingos (mesmo posto primeiro, respeitando o mínimo de cada posto, folga fixa e férias) e recalcula as folgas. Dá para voltar com Desfazer.

## Build 137 — Prévia sempre por posto (qualquer coluna)
- Com postos (Frente de Caixa, Loja e Depósito…), a prévia fica sempre agrupada por posto com as faixas, igual à impressão. Clicar em Colaboradora, Turno, Entrada etc. só ordena dentro de cada posto.
- Ordenar por Turno agora ordena pelo turno de verdade (1º, 2º, 3º) e depois pela entrada.

## Build 138 — Folgas por dia, posto e turno: alterar livre, conferir e Aplicar
- Com "Ajustar escala por aqui" ligado, o + e − em "Folgas por dia, posto e turno" mudam livremente a quantidade de folgas de cada posto/turno em cada dia (rascunho). A escala não muda até clicar em **Aplicar alterações**.
- Os erros aparecem na hora, em vermelho, acima da tabela: soma de folgas de segunda a sábado diferente do necessário (faltam/sobram), ninguém trabalhando no dia, folga fixa/férias acima do número escolhido, quantidade que não cabe.
- **Aplicar** redistribui as folgas das pessoas para bater exatamente com os números (mantém o que já estava certo, não mexe em folga fixa nem em férias/atestado). **Descartar** volta ao que era. Dá para voltar com Desfazer.
- "Pessoas por posto e turno" continua aplicando na hora.

## Build 139 — Posto sem ninguém no dia é alerta, não erro
- No rascunho de folgas, "ninguém trabalhando" num posto/turno passa a ser alerta amarelo: dá para aplicar (falta gente mesmo). Folga com conta errada continua em vermelho e bloqueia o Aplicar.

## Build 140 — "Pessoas por posto e turno" segue a regra do rodízio (e funciona com férias)
- O + e − mudam a regra do "Rodízio por posto" (ex.: 4 no 1º e 6 no 2º) e refazem as 4 semanas. Antes, nas semanas com alguém de férias, o −1 no 1º turno contava a pessoa de férias e não mudava nada.
- Cada célula mostra a "regra do rodízio" embaixo do número da semana; nas semanas com gente fora, o app reparte a regra entre quem está trabalhando (ex.: regra 4/6 com 9 pessoas = 4/5).

## Build 141 — Férias/atestado não contam em nada
- Os cartões de turno (ex.: "1º turno · 7 colaboradoras") não contam mais quem está de férias/atestado a semana inteira.
- Domingo que cai nas férias/atestado não conta como domingo trabalhado (alertas da CCT, sugestão e correção de domingos).
- Rodízio de postos mostra quantas estão de férias/atestado na semana.
- Quem volta de férias sem folga na semana gera o erro de carga semanal com botão **Corrigir** (calcula as folgas dela).

## Build 142 — Aviso "após HH:MM" do PDV ignora quem está de férias
- O aviso de troca de PDV (ex.: "PDV 7 (após 18:04)") na prévia e na impressão não considera mais a operadora do outro turno que está de férias/atestado na semana.

## Build 143 — Quem volta de férias/atestado já entra no 2º turno
- Ao aplicar o rodízio de turnos dos postos (botão "Aplicar rodízio…", Gerar, ou + e − em "Pessoas por posto e turno"), quem volta de férias/atestado naquela semana vai para o 2º turno, trocando de lugar com alguém do 2º turno. A quantidade por turno da regra não muda.
- Vale só para a semana da volta (a que contém o primeiro dia depois do fim da ausência). Dá para mudar o turno dela depois, na prévia. Quem tem restrição (estudante/mãe) não é movida para o 2º turno.

## Build 144 — Barra das semanas fixa ao rolar
- Ao rolar a página para baixo, quando a faixa "Semana 1, 2, 3, 4" sai da tela, aparece uma barra fixa no topo com o setor e as 4 semanas (a aberta em amarelo). Dá para trocar de semana por ela. Voltando para cima, ela some e a faixa normal aparece. Funciona no celular e não sai na impressão.

## Build 145 — Colunas da prévia com a mesma largura em todas as semanas
- No computador, a tabela da prévia tem largura fixa por coluna (Colaboradora, Turno, Posto, Entrada, Almoço, Saída, Folgas, Limite). Trocar de semana não muda mais os espaços quando uma semana tem nome maior, aviso "(após 18:04)" ou férias. No celular continua em cartões.

## Build 146 — Férias no próprio posto · 6 dias seguidos com Corrigir
- Quem está de férias/atestado a semana inteira aparece no fim do **próprio posto** (com a marca de férias e o nome do posto), na prévia e na impressão. A faixa do posto conta só quem está trabalhando.
- Mais de 6 dias seguidos de trabalho (inclusive na virada de uma semana para a outra) agora é **erro** (art. 67 da CLT) com botão **Corrigir**: leva uma folga da mesma semana para logo depois do domingo trabalhado (ex.: segunda ou terça).
- "Completar as 4 semanas" e "Sugerir folgas nas 4 semanas" já fazem essa correção sozinhos.

## Build 147 — Escala travada com mais de 6 dias seguidos
- Com alguém passando de 6 dias seguidos de trabalho na semana aberta, "Baixar para imprimir" (e o envio por WhatsApp) não sai: aparece a mensagem com o nome da pessoa e o botão **Corrigir** logo acima da prévia. Depois de corrigir, a impressão libera.

## Build 148 — Caixinha de erros ao lado de "Baixar para imprimir"
- Vermelha com a quantidade de erros da semana aberta (e quantos há nas outras semanas); verde "Escala sem erros" quando está tudo certo.
- Clicando, abre a lista dos erros das 4 semanas, separados por semana (um erro que vale para o mês aparece uma vez só), cada um com o seu **Corrigir**, um atalho "abrir" para ir à semana e o botão **Corrigir todos**.
- "Corrigir todos" faz as correções em rodadas (domingos primeiro, depois folgas, por último os dias seguidos), avisa quantos sobraram para ajuste à mão e dá para voltar tudo com um Desfazer.

## Build 149 — Janela do Histórico arrumada
- A coluna "Conteúdo" (nomes) quebra a linha e o botão **Restaurar** fica dentro da janela. Antes a tabela herdava a regra "não quebrar linha" e saía para fora, com os botões em cima da página.

## Build 150 — "Alterar a data" em janelinha suspensa
- O campo do domingo de referência abre numa janelinha embaixo de "Alterar a data", sem aumentar o cabeçalho nem empurrar o nome do usuário. Fecha sozinha ao escolher a data ou clicar fora.

## Build 151 — Folha de domingo igual à da semana
- Na impressão, a folha do domingo usa o mesmo tamanho de letra, de linha e as mesmas larguras de coluna da folha da semana (antes a letra crescia quando havia pouca gente no domingo).
- A coluna "Intervalo" do domingo só aparece se alguém tiver intervalo.

## Build 152 — Feriado com a loja fechada não conta como folga
- Nos feriados em que a loja fecha obrigatoriamente (Natal, Ano-Novo, 1º de Maio, Páscoa), o dia não conta como uma das folgas da semana: o app dá as 2 folgas (5x2) em outros dias. Domingo fechado por feriado também não conta como "domingo de folga".
- Folga marcada à mão nesse dia: a tabela avisa e não deixa marcar; se já estiver marcada, aparece o erro "sem 2 folgas obrigatórias… feriado com a loja fechada não conta" com Corrigir.
- Feriado comum (loja aberta) continua dia normal.

## Build 153 — Feriado em outra cor
- Prévia e impressão: feriado com a loja fechada aparece em **verde** com "feriado" (não é folga); feriado comum (loja aberta) tem **contorno verde** e o nome do feriado ao passar o mouse.

## Build 154 — Legenda das cores
- Acima da prévia: faixa "Cores" explicando folga, folga fixa 🔒, domingo trabalhado, férias/atestado, feriado com a loja fechada, feriado comum e dia de trabalho.
- Na impressão, a mesma legenda (resumida) aparece embaixo da tabela da semana, junto com o aviso do 🔒.

## Build 156 — Volta ao comportamento anterior dos ciclos
- A mudança do build 155 nos ciclos foi desfeita a pedido (avançar/voltar ciclo funcionam como no build 154).

## Build 157 — Ciclo novo continua do anterior, já acertado
- Ao avançar o ciclo: domingos, folgas e turnos continuam do ciclo que termina (como antes) e o app acerta só o necessário:
  - folga que cairia em feriado com a loja fechada (Natal, Ano-Novo…) vai para outro dia da mesma semana (onde menos gente do posto/turno folga);
  - no máximo 6 dias seguidos, contando o fim do ciclo anterior;
  - 2 domingos de folga no ciclo (CCT).
- A mensagem diz "Sem erros" ou quantos erros sobraram em cada setor.
- A regra dos 6 dias seguidos agora enxerga a última semana do ciclo anterior (aviso "contando o fim do ciclo anterior").
- Se já existe uma versão guardada do próximo ciclo, o ▶ pergunta: "Gerar de novo, continuando deste ciclo" ou "Abrir a versão guardada".
- Voltar ao ciclo anterior continua igual ao de antes.

## Build 158 — Nome livre, com primeira letra maiúscula
- O campo de nome ao adicionar colaboradora não força mais MAIÚSCULAS. Ao salvar (adicionar ou editar o nome), o nome fica com a primeira letra de cada palavra maiúscula e "de/da/do/das/dos/e" minúsculos (ex.: "maria DA silva" → "Maria da Silva").

## Build 159 — Escolha do limite de dias seguidos (Regras)
- Em Regras, 2 caixinhas (escolha única, vale para todos os setores): **No máximo 6 dias seguidos** (o 7º é folga — a lei; padrão) ou **No máximo 5 dias seguidos** (o 6º já é folga — regra da loja). Desmarcar as duas volta para a lei.
- O limite escolhido vale para os erros, o Corrigir, "Corrigir todos", "Completar as 4 semanas" e o ciclo novo.
- O Corrigir de dias seguidos agora também empurra uma folga anterior para frente quando não há folga mais adiante para puxar.

## Build 160 — Quadro "Dias seguidos de trabalho" mais simples
- Saiu do topo da aba Regras: agora é um quadro simples depois dos postos, ao lado de "Horário de fechamento", com as duas caixinhas (Até 6 dias · lei / Até 5 dias · regra da loja).

## Builds 161–162 — Abas de configuração mais práticas
- **Turnos:** "Calcular almoço/saída automático" e o **Domingo** lado a lado (meio a meio); os turnos embaixo.
- **Rodízio:** cada posto num quadro (2 por linha), sem barra de rolar para o lado; seletor do modelo com largura normal; "Aplicar" e "Limpar" lado a lado.
- **Regras:** "PDVs no domingo" na largura toda, números numa linha e um selo com quantos estão marcados.
- **Equipe:** "Completar", "Copiar" e "Sugerir folgas" numa linha só (grupo "Preencher e sugerir").
- **Gerar:** opções junto do botão Gerar; "Movimento esperado por dia" compacto (4 por linha); "Ciclo de 4 semanas" na 3ª coluna.

## Build 163 — Folga fixa em vermelho
- A folga fixa aparece em vermelho, igual à folga normal, com um 🔒 no dia para diferenciar (antes era azul-escuro). Legenda atualizada.

## Build 164 — Domingos conforme o ponto (revezamento sim/não)
- **Gerar** agora corrige domingos já definidos que estejam errados (domingos seguidos), em vez de mantê-los; semanas do ponto não são mexidas.
- Em postos com só 2 pessoas (ex.: Fiscal, Recepção), quando a troca simples não é possível, troca as duas semanas juntas (sim/não, não/sim).
- **Corrigir** (domingos) e **Gerar** passam também pela correção de dias seguidos, para não sobrar 7 dias.
- **Importar o ponto**: depois de aplicar o realizado, acerta os domingos e folgas das semanas seguintes conforme quem realmente trabalhou no domingo.
- Testes com data fixa (28/11/2026) para não falharem com a mudança do dia; novo teste `domingos-posto-pequeno.js`.

## Build 165 — Gerar corrige tudo, rodízio a partir da 1ª semana, ponto refaz as próximas semanas
- **Gerar** agora corrige sozinho tudo o que der (domingos seguidos, 2 domingos de folga da CCT, folgas, dias seguidos) e avisa só o que não tem como arrumar (ex.: recepcionista sozinha não tem como folgar domingo). O Desfazer volta ao que era antes de gerar.
- **Aplicar rodízio** (e o Gerar): a 1ª semana — ou a última semana que veio do ponto — não muda; as semanas seguintes giram a partir dela (quem estava no 1º turno vai para o 2º e vice-versa). Na primeira vez, se a 1ª semana ainda não segue a regra, ela recebe a regra.
- **Importar o ponto**: refaz as semanas seguintes conforme o que aconteceu (rodízio, domingos sim/não, folgas, dias seguidos), mostra a lista de mudanças e pergunta se mantém. Cancelar deixa o ponto importado e as próximas semanas como estavam.
- Domingos: se não há com quem trocar mas o domingo tem gente além do mínimo, a pessoa só folga; se as trocas não resolvem, refaz o revezamento do posto a partir da semana-base (só fica se melhorar).
- Correções automáticas nunca mexem nas semanas do ponto e não apagam mais o Desfazer do Gerar/importação.
- Novo teste `rodizio-base-semana1.js`.

## Build 166 — Ciclo novo a partir da última semana; semana em andamento
- **Avançar o ciclo**: as 4 semanas do ciclo novo nascem da última semana do ciclo anterior. Os turnos giram a partir dela (no rodízio mensal, a semana 1 do ciclo novo já vem trocada e as 4 ficam iguais; no quinzenal troca a cada 2; no semanal, toda semana), mantendo as quantidades por posto da aba Rodízio. Domingos continuam do último domingo realmente trabalhado (ponto), folgas conferidas (feriados, dias seguidos na virada, CCT). Depois corrige sozinho o que der e avisa só o que não tem jeito.
- **Semana em andamento (ponto parcial)**: quem trabalhou num dia que estava de folga ganha a folga num dia da semana que ainda não aconteceu. Acabou o erro "sem 2 folgas / 46h20" na semana atual ao avançar e voltar de ciclo.
- Novo teste `ciclo-ultima-semana.js`.

## Build 167 — Folgas por dia: atestado em parte da semana e dias do ponto
- **Aplicar** no ajuste de folgas por posto/turno/dia falhava ("não consegui montar as folgas…") quando alguém tinha férias/atestado em parte da semana e uma folga fora do afastamento: essa pessoa saía da conta, mas a folga dela continuava nas quantidades. Agora ela entra só nos dias fora do afastamento e a folga dela é mantida.
- **Semana em andamento**: os dias que já vieram do ponto mostram "já aconteceu (ponto)" sem + e −, e as folgas desses dias não mudam no Aplicar.
- Novo teste `folgas-rascunho-ponto.js`.

## Build 168 — Copiar semana do ponto, pop-up de volta de férias/atestado
- **Copiar preenchimento completo**: copiando de uma semana que veio do ponto, as semanas copiadas levavam a marca "veio do ponto" e o plano antigo; ao reaplicar o ponto voltavam para o plano antigo (parecia que não copiava turnos nem folgas). Agora a cópia é escala planejada normal.
- **Pop-up de volta**: quando alguém volta de férias/atestado/afastamento no ciclo, aparece "Fulana volta de férias em sex. 04/12 (semana 1). Em qual turno ela entra?". Ela troca de lugar com alguém desse turno no mesmo posto, nas semanas do mesmo bloco do rodízio (mensal: até o fim do ciclo). A resposta fica guardada e o Aplicar rodízio/Gerar respeitam. Cancelar = segue o padrão (2º turno) e pergunta de novo depois.
- Aviso do rodízio diz quando a troca acontece (semanal, a cada 2 semanas ou a cada ciclo).
- Novo teste `volta-popup-e-copia.js`.

## Build 169 — Folgas por dia: escolhe quem muda olhando os dias seguidos
- No ajuste de folgas por posto/turno/dia, o **Aplicar** escolhia quem mudava sem olhar a sequência de dias trabalhados (tirava a folga de quem já vinha em sequência longa e acusava mais dias seguidos que o permitido). Agora ele troca folgas entre as pessoas do grupo (sem mudar as quantidades por dia) até ninguém passar do limite (5 ou 6, conforme a regra da loja), contando o fim da semana anterior e o começo da seguinte. No empate, mexe em quem tem mais dias livres e muda o mínimo possível.
- Se mesmo assim não der, o aviso diz quem ficou com dias seguidos demais.
- Novo teste `folgas-rascunho-sequencia.js`.

## Build 170 — PDV repetido no mesmo turno
- Novo erro: duas operadoras do **mesmo turno** no **mesmo PDV** num dia em que as duas trabalham (ex.: "Ellen e Juliana no mesmo PDV 7 (2º turno, 09:06) em …"). Dividir PDV entre turnos diferentes (troca de operadora) continua permitido.
- **Corrigir** (e Corrigir todos / Gerar / ponto): passa para um PDV livre só quem chegou (fica quem já estava no PDV na semana anterior; quem volta de férias/atestado muda). Prefere o PDV que a pessoa usa nas outras semanas. As outras operadoras não mudam.
- A correção roda sozinha depois do pop-up de turno da volta, do Aplicar rodízio e do Copiar preenchimento.
- Novo teste `pdv-repetido.js`.

## Build 171 — Cobertura por hora conta quem entra no meio da hora
- O quadro mostrava o **menor** número da hora olhando só :00 e :30; com o 2º turno entrando às 09:06, a faixa 09:00–10:00 aparecia com 3 em vez de 8 (e 07:00–08:00 com 0, mesmo o 1º turno entrando às 07:40).
- Agora o número é quantas estão na **maior parte da hora** (minuto a minuto). Quando muda dentro da hora por 5 min ou mais, aparece embaixo o outro número e o horário ("3 até 09:06", "3 das 07:40").
- Os alertas de períodos críticos continuam usando o mínimo da faixa.
- Novo teste `cobertura-hora.js`.

## Build 172 — Completar semanas a partir de semana do ponto
- **Completar as 4 semanas** com a Semana 1 vinda do ponto: as semanas 2 a 4 levavam a marca "veio do ponto" e o plano antigo da Semana 1; a tela restaurava esse plano nelas e os domingos sugeridos sumiam (todos os setores). Agora as semanas completadas são escala planejada normal e os domingos aparecem (quem trabalhou o domingo do ponto folga o seguinte).
- Novo teste `completar-base-ponto.js`.

## Build 173 — PDV no domingo, posto vazio no dia, descanso de 11h sábado→domingo
- **PDV no domingo**: sem PDVs de domingo marcados, cada operadora usava o PDV da semana; quem divide PDV na semana (uma sai, a outra entra) ficava no mesmo PDV no domingo. Agora o domingo distribui sozinho: a segunda vai para um PDV livre (vale na tela e na impressão).
- **Posto sem ninguém o dia inteiro** (ex.: Recepção com as duas de folga na terça): novo erro com a solução e **Corrigir** — muda a folga de uma delas para outro dia em que o posto continua coberto, sem passar do limite de dias seguidos.
- **Descanso menor que 11h entre sábado e domingo** (art. 66 da CLT, ex.: turno da noite no sábado e domingo às 07:40): novo erro dizendo quanto descansa e os horários que resolveriam (entrar mais tarde no domingo ou sair mais cedo no sábado). **Corrigir** troca o domingo com uma colega do mesmo posto que pode trabalhar.
- Corrigir todos/Gerar/ponto também aplicam (nunca nas semanas do ponto).
- Novo teste `domingo-pdv-recepcao-interjornada.js`.

## Build 174 — Horário completo dos turnos no Rodízio e nas Regras
- Rodízio de turnos dos postos, PDVs de cada turno (Regras), Pessoas por posto e turno e o pop-up de volta de férias mostram o horário completo do turno: entrada · almoço · saída. PDVs no domingo mostra entrada e saída do domingo.
- Aviso "X colaboradoras · Y vagas" diz quantas faltam/sobram e que, ao aplicar, as pessoas são repartidas na mesma proporção.
- Texto do rodízio diz quando a troca acontece (semanal, a cada 2 semanas ou a cada ciclo no mensal).

## Build 175 — Feriados e horários especiais
- Aba Regras: o campo de texto de feriados virou o quadro **Feriados e horários especiais**. Lista os feriados dos próximos meses (nacionais, Paraná e os cadastrados) e, em cada um, **Loja fechada**, **Horário normal** ou **Horário especial** (abre/fecha, ex.: até 18:00 ou 08:00–12:00). "Adicionar data" cadastra feriado municipal ou só horário especial para datas que não são feriado (24/12, 31/12 — desmarque "é feriado").
- Horário especial vale na cobertura por hora (ninguém antes da abertura nem depois do fechamento), no cabeçalho do dia, no aviso da semana (quem sai no fechamento antes do fim do turno e quem entraria depois do fechamento) e na legenda da impressão.
- Natal, Ano-Novo, 1º de Maio e Páscoa continuam fechados por padrão (CCT); se mudar para aberto, aparece o lembrete da CCT.
- Os feriados que estavam no campo de texto passam sozinhos para a lista (os que já eram nacionais ficam como estavam).
- Novo teste `feriados-horario.js`.

## Build 176 — Importar do ponto: setor, posto novo e "Não definido"
- Em "Conferir nomes do ponto" → "Bateram ponto e não estão na escala": cada pessoa tem **setor** (pode ir direto para outro setor) e **posto**. O posto começa em **"Não definido (ajusto depois)"** (antes vinha marcado Operadora Caixa, e quem era crediarista entrava como operadora). **"+ Criar posto…"** cria o posto no setor (ex.: Crediarista).
- Lista de erros avisa quem está com posto "Não definido" até escolher o posto na aba Equipe.
- A importação por planilha já perguntava (setor que não existe → em qual colocar; posto que não existe → criar, colocar em outro ou "Não definido").
- Novo teste `afd-novos-posto-setor.js`.

## Build 177 — Ciclo padrão começa em 06/12/2026
- Conta nova já nasce no ciclo do grupo: começa no domingo **06/12/2026** e segue de 4 em 4 semanas (03/01/2027, 31/01/2027…). Antes começava na semana do dia em que a conta era criada.
- Contas existentes (exceto a do Luiz): ciclo ajustado para começar em 06/12/2026 direto no banco.

## Build 178 — E-mail de usuário: limpa e diz o que está errado
- Ao criar ou editar usuário (painel do administrador), o e-mail é limpo (espaços nas pontas e caracteres invisíveis que vêm ao copiar do WhatsApp/Word, letras minúsculas) e, se ainda estiver errado, aparece o motivo exato: espaço no meio, vírgula no lugar do ponto, falta o @, mais de um @, acento/cedilha, falta o ".com" depois do @, ponto no começo/fim. Antes aparecia só "E-mail inválido".

## Build 179 — Número do 1º PDV (lojas que começam no 21)
- Aba Equipe (Frente de Caixa), ao lado de "PDVs disponíveis": **Número do 1º PDV**. Em São Pedro do Ivaí e Engenheiro Beltrão é 21: o PDV 1 aparece como 21, o 2 como 22… Por dentro continua 1, 2, 3, então rodízio, PDVs por turno, domingo e avisos funcionam igual. Vale para a conta toda (fica na configuração da conta).
- Aparece com o número da loja na tabela, na lista de PDV, em PDVs de cada turno, PDVs no domingo, trocas de operadora, avisos de PDV repetido e na impressão.
- Novo teste `pdv-numeracao.js`.

## Build 180 — Excluir feriado
- Quadro Feriados e horários especiais: botão **Excluir** em todas as datas. Data cadastrada: apaga da lista. Feriado nacional/estadual que a cidade não segue: deixa de ser feriado (dia normal de trabalho), fica na lista riscado com **Desfazer**. Ao excluir Natal, Ano-Novo, 1º de Maio ou Páscoa aparece o lembrete da CCT (comércio fechado).

## Build 181 — Excluir posto
- Aba Regras: cada posto tem **Excluir**. Se houver gente no posto, pergunta para qual posto ela vai (ou "Não definido") e muda em todas as semanas e na ficha. Posto criado por você some de vez; posto padrão do sistema fica escondido, com **Restaurar postos excluídos**. Digitar o nome de um posto padrão excluído em "Adicionar posto" também traz de volta. Dá para desfazer.
- Novo teste `excluir-posto.js`.

## Build 182 — Domingo fixo como folga
- A "Folga fixa" travava só segunda a sábado, mas o domingo aparecia como "folga (fixa)" com cadeado para qualquer pessoa com folga fixa — e o Gerar/Completar/ciclo novo continuavam escalando a pessoa no domingo.
- Agora, ao marcar "Folga fixa" numa semana em que a pessoa está de folga no domingo, o sistema pergunta se o **domingo também fica fixo** (não trabalha aos domingos). Com domingo fixo: sai dos domingos já escalados, o chip mostra "folga fixa" travado, ninguém consegue escalá-la no domingo (avisa o motivo) e Gerar, Completar, Corrigir e avançar ciclo escolhem outra pessoa do posto.
- Sem domingo fixo, o domingo continua revezando normalmente (o chip não aparece mais travado à toa).
- Novo teste `domingo-fixo.js`.

## Build 183 — Domingo fixo fora do "Adicionar ao domingo"
- Quem tem o domingo como folga fixa não aparece mais na lista "Adicionar ao domingo" (nem como desativada). Embaixo do painel aparece: "🔒 Domingo é folga fixa (não entram no domingo e o gerador não escala): Fulano · Açougue".

## Build 197 — Até 5 dias seguidos como padrão para todos + botão Recalcular
- **Regras → Dias seguidos de trabalho:** o padrão de todas as contas agora é **até 5 dias seguidos** (o 6º dia é folga). "Até 6 dias" (mínimo da lei) continua disponível para quem marcar. Desmarcar as duas volta para 5.
- Setor em **6x1** fica sempre com limite 6 (com 1 folga por semana não dá para folgar a cada 5), e o quadro avisa.
- A escala já montada **não muda sozinha**. No mesmo quadro há o botão **"Recalcular as semanas"**, que mostra quantas pessoas passam do limite no setor aberto e refaz as folgas das 4 semanas respeitando o limite (com Desfazer).
- Teste `regra-dias-seguidos.js` atualizado.
## Build 196 — Posto que pode ficar sem ninguém no dia (folga junta) e balão do feriado no padrão da aba Turnos
- Aba **Regras**, em cada posto: nova opção **"Pode ficar sem ninguém no dia (folga junta)"**, ao lado de "Não folgam no mesmo dia". Serve para postos de apoio em que todos podem folgar juntos, como Depósito, Vigia, Administrativo e Financeiro.
- Posto marcado: some o alerta "… sem [posto] o dia inteiro: … folgam no mesmo dia", o **Gerar** e o **Sugerir folgas** deixam de separar as folgas dessas pessoas e o resumo/rascunho de folgas não avisa mais que o posto fica sem ninguém.
- Para a folga ficar sempre no mesmo dia, use a folga fixa (cadeado) de cada pessoa.
- As duas opções se excluem: marcar "Não folgam no mesmo dia" desmarca "Pode ficar sem ninguém" no mesmo posto, e vice-versa.
- Postos de atendimento (Caixa, Açougue, Padaria…) continuam com a regra de sempre; cada gerente marca só os postos da loja dele.
- **Balão do feriado com o visual da aba Turnos**: o modelo (2 equipes / Todos o dia inteiro / Personalizado) virou botões iguais aos de 5x2/6x1, cada turno é um cartão como os da aba Turnos (Entrada, Saída, Saída para almoço, Retorno +2h e Trabalho), "✕" para remover, "+ Adicionar turno" como cartão tracejado, e os botões do rodapé ficaram maiores e alinhados (Cancelar à esquerda, Próximo e Salvar à direita).
- Novo teste `posto-pode-vazio.js`.

## Build 195 — Balão do feriado com abas e modelos de turno (teste)
- O balão "Escalar feriado" agora tem duas abas: **1. Turnos do feriado** e **2. Quem trabalha**.
- Três modelos de turno: **2 equipes** (equipe da entrada e equipe da saída — até 12h de loja aberta, duas metades sem almoço; mais que isso, duas jornadas cheias com almoços em horários diferentes), **Todos o dia inteiro** (todos entram na abertura e saem juntos; almoço em leque de 1 a 4 horários, e cada pessoa nova vai para o horário com menos gente) e **Personalizado** (tabela de turnos como a aba Turnos: nome, entrada, almoço, saída, trabalho; "+ Adicionar turno").
- Aba "Quem trabalha" mostra quantas pessoas ficam na loja em cada hora do feriado (vermelho com 0 ou 1).
- Cobertura por hora da semana, WhatsApp e impressão passam a usar a escala do feriado (com o nome do turno).
- Só feriado com **Horário especial** (aba Regras) ganha escala própria. Feriado em **Horário normal** segue a escala da semana, sem balão; loja fechada continua sem nada a configurar.
- Erros do painel: "Cannot read properties of undefined (reading 'station')" (botão Corrigir de descanso entre sábado e domingo com uma pessoa que já não existia) agora não acontece; e todo erro registrado passa a trazer o arquivo e a linha onde aconteceu, para dar para achar a causa.

## Build 194 — Escala própria do feriado com a loja aberta (TESTE, desligado por padrão)
- Ligado só numa conta: aba Regras → Feriados → "Teste (só administrador): feriado com loja aberta tem escala própria nesta conta". A opção só aparece para administrador (use "Abrir dados" na conta demo e ligue lá).
- Com o teste ligado, todo feriado com a loja **aberta** (Horário normal ou especial) **sai da escala da semana** como dia livre extra: ninguém perde folga e as outras semanas ficam como estão.
- Na semana do feriado aparece o painel do feriado e a semana fica com erro ("a escala do feriado ainda não foi feita") até clicar em **Escalar feriado**:
  - **Turnos do feriado**: dentro do horário da loja nesse dia (o horário especial da aba Regras, ou o normal). Até 6h, sem almoço; mais de 6h, pede almoço (2h). Limite com hora extra = jornada + 1h30.
  - **Quem trabalha**: por posto. Quem passaria do limite de dias seguidos (5/6) ou ficaria com menos de 11h de descanso antes/depois aparece **bloqueado com o motivo** (não muda a escala da semana).
- O painel mostra quem trabalha no feriado; a impressão ganha uma página "Escala do feriado".
- Feriado com loja fechada continua igual (não precisa configurar).

## Build 193 — Aviso de duas pessoas no mesmo setor
- Quando outra pessoa (ou você em outro aparelho/aba) está com o **mesmo setor da mesma conta** aberto, aparece no topo: "⚠️ Fulano também está com Frente de Caixa aberto agora (desde 14:05)…". Some sozinho quando a pessoa sai ou troca de setor. Usa a presença em tempo real do Supabase (não grava nada no banco).
- Lembrete: o aviso de **versão nova** já existe desde as builds anteriores — botão verde "Nova versão! Atualizar?" no canto, conferido a cada minuto e quando o app volta para a tela; aba parada há mais de 30 s se atualiza sozinha.

## Build 192 — Lembrar meu e-mail
- Tela de entrada com a opção **"Lembrar meu e-mail neste aparelho"**: marcada, o e-mail já vem preenchido na próxima vez. Só o e-mail fica guardado no aparelho (a senha não; para ela, use o "salvar senha" do próprio navegador/celular). Desmarcar apaga o e-mail guardado. Sair da conta não apaga.
- "Esqueci minha senha" com cara de link na tela de entrada.

## Build 191 — 4 e 5 turnos sem bagunçar os horários; erro ao mudar o fechamento
- **Mais turnos (4 ou 5)**: os turnos que já existem **não mudam** mais. O 1º turno novo fecha a loja (entrada mais tarde permitida, saindo no fechamento); os outros entram no meio do maior intervalo entre as entradas existentes (minutos redondos). A saída de todo turno novo é sempre entrada + jornada + 2h de almoço, mesmo com "saída automática" desligada. Antes, ao passar de 3 para 5 turnos, o app espalhava todos de novo (07:45, 08:35, 09:20…) e o último saía 1 minuto antes do fechamento.
- **Erro ao mudar o fechamento** ("Cannot read properties of undefined (reading 'split')", conta do Fabiano, 02/12): os setores que não estão abertos ficam gravados sem almoço/saída e a correção da build 186 tentava ler esses horários. Agora completa antes de mexer, e um horário vazio não derruba mais a tela.

## Build 190 — "Sem rodízio" e opção de não usar PDV
- **Rodízio**: além de Semanal, Quinzenal e Mensal, agora tem **Sem rodízio** (aba Rodízio). Cada pessoa fica no turno da Semana 1 em todas as semanas — e continua nele ao avançar o ciclo. Para mudar alguém, troque o turno na tabela.
- **PDV opcional** (Frente de Caixa, aba Regras): "Usar números de PDV na escala". Desmarcado, o PDV some da tabela, da ficha, do domingo, da impressão e do WhatsApp; os painéis "PDVs de cada turno" e "PDVs no domingo" somem e o app não distribui nem confere PDV. Marcando de novo, os PDVs voltam e são redistribuídos.

## Build 189 — Período da semana no arquivo para imprimir
- "Baixar para imprimir" agora salva com o setor e a semana no nome: `escala-frente-caixa_13-12-2026-a-19-12-2026.html` (antes era só `escala-frente-caixa.html`). O título da página impressa também mostra o período.

## Build 188 — Ciclo já feito não muda; cadeado sobrevive à troca de ciclo
- ▶ (ou "Avançar para o próximo ciclo") quando o próximo ciclo **já foi feito** e está guardado: abre ele exatamente como estava. Não existe mais a opção "Gerar de novo" — ciclo novo só é gerado quando ainda não existe.
- ◀ para um ciclo que nunca existiu (sem ponto importado): não faz nada e avisa. Antes só trocava a data; ao avançar de novo, o ciclo da tela era guardado com a data errada e refeito do zero, perdendo o cadeado (caso do Odair, 02/12). Para mudar a data de início, use "Alterar a data".
- O ciclo novo nasce destravado (o cadeado fica na semana do ciclo guardado); ir e voltar entre ciclos mantém as semanas travadas iguais.

## Build 187 — CCT de São Pedro do Ivaí (Ivaiporã e Região 2026/2027)
- Contas com a cidade **São Pedro do Ivaí** (Painel ADM → cidade) usam a CCT dos Comerciários de Ivaiporã e Região 2026/2027, no lugar da de Campo Mourão. A etiqueta "CCT a confirmar" saiu.
- **Feriados**: a CCT proíbe trabalhar em feriado nacional, estadual ou municipal sem acordo coletivo (cl. 28) → todos vêm como loja fechada. Com acordo coletivo, marque Horário normal/especial na aba Regras (o app avisa).
- **Folga do domingo em feriado**: proibido dar a folga compensatória do domingo trabalhado em feriado (cl. 25, §1º) → vira erro na conformidade.
- **Domingos**: CCT pede 2 domingos alternados para mulheres e 1 para homens; o app continua usando a regra mais protetora para todos (nunca 2 seguidos e no mínimo 2 de folga).
- Saem para São Pedro os pontos só de Campo Mourão: limite de funcionamento 22h/18h, abono de domingo, compensação natalina, "estudante/mãe após 18h" como regra da CCT (a marcação na ficha continua valendo, como combinado da loja).
- Conformidade e "Regras consideradas e fontes" mostram as cláusulas da CCT de Ivaiporã (domingo, feriado, banco de horas, lanche, horas extras 55/75/90%, quebra de caixa 7,5%).

## Build 186 — Turnos acompanham o horário de fechamento
- Mudar o **Horário de fechamento** na aba Regras agora recalcula os turnos: quem saía no fechamento antigo passa a sair no novo (entrada, almoço e saída andam juntos, mantendo 8h24/7h20 + 2h de almoço). Ex.: fechamento 19:30 → 20:10, o turno das 09:06–19:30 vira 09:46–20:10.
- Fechamento mais cedo continua antecipando quem passaria do horário.
- Vale para os 4 semanas de **todos os setores** (o fechamento é da conta). Semanas travadas 🔒 e semanas realizadas pelo ponto não mudam.
- Domingo: mudar o horário de fechamento do domingo leva junto o horário do domingo de quem saía no fechamento.

## Build 185 — Período da escala no nome do backup e cadeado com confirmação
- **Backup desta conta**: o arquivo sai como `escala-bom-dia_06-12-2026-a-02-01-2027_salvo-01-12-2026.json` (ciclo de 4 semanas + dia em que foi salvo).
- **Backup completo (Painel ADM)**: `backup-bom-dia_06-12-2026-a-02-01-2027_salvo-01-12-2026_18h00.json`. Se as contas estiverem em ciclos diferentes, o nome vai do início do ciclo mais antigo ao fim do mais novo.
- O conteúdo do arquivo e a restauração não mudaram; arquivos antigos continuam sendo aceitos.
- **Cadeado mais firme**: numa semana travada, os campos da escala (turno, folgas, domingo, PDV, posto, horários) ficam bloqueados na tela. Para destravar, o app pergunta antes ("Manter travada" / "Destravar"): um toque sem querer no cadeado não libera mais a semana.

## Build 184 — Cadeado da semana
- Botão **🔓 Travar esta semana** ao lado do título da semana. Semana travada: nada muda nela — Gerar, Completar, Copiar preenchimento, Corrigir (um ou todos), Aplicar rodízio, pop-up de volta de férias, ajuste de folgas por dia, importação do ponto e edição à mão (aparece aviso para destravar). As outras semanas são montadas respeitando o que está nela (domingos, dias seguidos, rodízio).
- A aba mostra "Semana N 🔒" e a etiqueta "Travada"; o botão vira **🔒 Semana travada · destravar**.
- Segurança extra: se alguma rotina tentar mudar a semana travada, ela volta exatamente como estava.
- Novo teste `semana-travada.js`.

## Build 235 — Pequenas correções da revisão
- Lembrete de backup do administrador: agora em amarelo (lembrete, não erro) e no máximo uma vez por dia em cada aparelho.
- Painel ADM: fechar o painel antes de terminar de carregar não gera mais erro.

## Build 234 — App mais rápido
- Cada atualização da tela caiu de ~800 ms para ~70 ms (setor com 35 pessoas): a "Cobertura por hora" passou a calcular os horários de cada pessoa uma vez por dia (em vez de minuto a minuto para cada uma), as datas usam um formatador só, a conversão de horários fica guardada e a barra fixa das semanas mede a tela depois de desenhar.
- Conferido que a cobertura dá exatamente os mesmos números de antes (dia normal, feriado, turnos por posto e ausências).

## Build 233 — Turnos por posto: últimos ajustes
- O rodízio geral de turnos não roda com turnos por posto ligado (misturaria os postos): o app avisa para usar "Rodízio de turnos dos postos".
- Avisos de jornada/almoço de cada turno mostram o posto ("Fiscal · 1º turno (08:00)…").
- O cartão "Turnos" do resumo mostra o total e quantos postos ("12 (4 postos)").

## Build 232 — PDVs de cada turno só com os turnos do caixa
- Com turnos por posto ligado, o quadro "PDVs de cada turno" mostra só os turnos da Operadora Caixa (antes listava também os turnos de Pacote, Fiscal etc., sempre com 0 operadoras).

## Build 231 — Turnos por posto: análise de folgas e demais telas só com os turnos do posto
- "Folgas por dia, posto e turno" e "Pessoas por posto e turno": com turnos por posto, cada posto lista só os turnos dele (antes repetia os turnos de todos os postos com o nome do posto).
- "Pontos de atenção" mostra o posto junto do turno; a pergunta de volta de férias/atestado só oferece turnos do posto da pessoa; colaboradora nova entra num turno do próprio posto; o +/− de turno do modo ajuste troca só entre turnos do posto.

## Build 230 — Backup da própria conta para qualquer gerente
- No menu do usuário (toque no nome, no topo) há "💾 Baixar backup da minha conta": baixa um arquivo .json com todas as escalas e configurações da conta para a pasta Downloads do computador ou celular. Nome: backup-bom-dia_<nome>_<período>_salvo-<data>.json.
- Restaurar continua só pelo administrador (Painel ADM → Backup → Restaurar).

## Build 229 — Turnos por posto lado a lado e no mesmo padrão dos outros balões
- Aba **Turnos** com turnos por posto: os quadros dos postos ficam **lado a lado** (ocupam a largura toda), em vez de um embaixo do outro. Cada turno numa linha, com o número de pessoas à direita (não quebra no celular).
- Botão **"✎ Editar turnos"** arredondado; "Replicar turnos nas outras semanas" também arredondado.
- A janela **"Turnos de [posto]"** agora usa o **mesmo balão dos turnos do domingo/feriado**: cartões lado a lado, campos com borda arredondada, botão × para remover e "+ Adicionar turno" tracejado.
- Regra para as próximas telas: reaproveitar os componentes que já existem (balão do domingo/feriado, cartões de turno) em vez de criar um visual novo.

## Build 228 — Turnos por posto: resumo com o posto e janela no iPhone
- No resumo de turnos (cartões "Nº turno · horário · N colaboradoras"), com turnos por posto aparece o posto no nome ("Pacote · 2º turno") e somem os turnos de posto sem ninguém naquela semana.
- Na janela "Turnos de <posto>", no iPhone, o nome de cada campo fica em cima e os campos têm o mesmo tamanho.

## Build 227 — WhatsApp com o posto no nome do turno
- Com "Turnos por posto" ligado, o texto do WhatsApp mostra "Operadora Caixa · 1º turno", "Fiscal · 1º turno"… (antes aparecia só "1º turno" repetido para cada posto).

## Build 226 — Turnos por posto (etapa 2): rodízio por posto
- Com "Turnos por posto" ligado, o rodízio de turnos (Aplicar rodízio, Gerar, ciclo novo) gira cada pessoa só entre os turnos do próprio posto, nas 4 semanas.
- No painel "Rodízio de turnos dos postos", cada posto mostra só os turnos dele para escolher as vagas (1º, 2º…), e as vagas ficam guardadas na ordem dos turnos do posto. O automático cedo/tarde também olha só os turnos do posto.
- A "Cobertura por hora" com o filtro do posto usa os horários dos turnos daquele posto.

## Build 225 — Turnos por posto (etapa 1)
- Na aba Turnos, a caixinha **"Turnos por posto"** (por setor, só onde há postos). Ligada: cada posto tem os seus turnos (entrada, almoço, saída), editados na janela "Editar turnos deste posto" (igual à do domingo), com "+ Adicionar turno", "Remover" e "Replicar nas próximas semanas". Valem por semana.
- Cada pessoa só escolhe entre os turnos do posto dela; trocou de posto, vai para um turno do novo posto. O Gerar não tira ninguém do posto.
- Almoços: a cascata automática e o alerta amarelo de "fica sem ninguém" passam a ser por posto (postos marcados "Pode ficar sem ninguém" não alertam).
- Ao ligar, cada posto começa com uma cópia dos turnos atuais (ninguém muda de horário). Os turnos gerais ficam guardados e voltam ao desligar; os por posto também ficam guardados e voltam ao ligar de novo. O domingo não muda.
- Etapa 2 (depois): rodízio de turnos e Cobertura por hora por posto.

## Build 224 — 6x1: 7 dias seguidos viram alerta amarelo
- No 6x1, folgar no domingo, trabalhar a semana e o domingo seguinte e folgar na segunda (7 dias seguidos) não é mais erro: aparece como alerta amarelo (atenção), lembrando o risco de pagamento em dobro (OJ 410 do TST). 8 dias ou mais continuam erro. O Gerar/Corrigir aceitam até 7 no 6x1.
- No 5x2 nada muda (limite de 5 ou 6 escolhido em Regras).

## Build 223 — "Dias seguidos de trabalho" só no 5x2
- O quadro "Dias seguidos de trabalho" (Regras) só aparece quando o setor está em 5x2, e a escolha (até 5 ou até 6 dias) só vale para o 5x2. No 6x1 o quadro some e vale o limite da lei (6 dias, o 7º é folga).

## Build 221 — Folga fixa para quem só folga no domingo
- No 6x1, quem folga no domingo fica com 0 folga na semana; antes, marcar "Folga fixa" dava erro ("marque primeiro os dias de folga"). Agora o app pergunta se fixa o domingo como folga em todas as semanas e, se sim, tira a pessoa dos domingos em que estava escalada.
- Build 222: a pergunta só aparece quando a pessoa realmente tem 0 folga na semana (6x1 com folga no domingo). No 5x2, sem dia marcado, continua o aviso de marcar os dias primeiro.

## Build 220 — Almoços coincidentes: alerta amarelo em vez de bloqueio
- Colocar o almoço de um turno de forma que a loja fique sem ninguém (todos os turnos em almoço) não é mais recusado: o horário fica gravado e aparece um alerta amarelo dizendo de que horas a que horas fica sem ninguém. O app não desfaz depois (nem ao abrir de novo).
- O almoço do 2º turno não é mais empurrado para depois da volta do 1º.
- No painel, "nenhum turno está trabalhando (almoços coincidem)" passou de erro para atenção.

## Build 219 — Corrigir da caixinha de erros resolve o descanso de sábado → domingo
- **Bug:** o botão **Corrigir** dentro da caixinha de erros não levava junto **quem** era a pessoa (nem o posto e o dia, no aviso de posto vazio). No aviso de descanso de 11h entre sábado e domingo, o app não sabia quem mudar e respondia "Não achei colega do mesmo posto…".
- **Agora:** o Corrigir da caixinha passa a pessoa para o turno do domingo que dá 11h de descanso (ex.: Turno 2, 08:30), só naquele domingo, sem mexer no posto, no turno da semana, nas folgas nem em quem trabalha no domingo. Só se não houver esse turno ele tenta trocar o domingo com uma colega do mesmo posto.
- O mesmo vale para o Corrigir de "posto sem ninguém no dia" dentro da caixinha.
- A dica do botão (passar o mouse) agora explica isso.
- Novo teste `caixinha-corrigir-descanso-domingo.js` (caso da Maristela, conta do Fabiano).

## Build 219 — Prévia do domingo: "Turno 1 · 07:40" inteiro
- O seletor de turno do domingo mostra sempre "Turno N · entrada" (numerado, igual aos cartões), e não o nome comprido gerado automaticamente (ex.: "Dia inteiro · almoço 11:00"), que ficava cortado. O seletor não corta mais o texto.

## Build 218 — Prévia do domingo: seletor de turno igual ao da semana
- O seletor de turno da prévia do domingo ficou igual ao da prévia da semana (arredondado) e ganhou a bolinha com a cor do turno (Turno 1 vermelho, Turno 2 amarelo, Turno 3 azul…), para ver de longe quem cobre cada turno.

## Build 217 — Prévia do domingo: turno com o horário do lado
- Na coluna Turno da prévia do domingo aparece o nome do turno e, do lado, a entrada (ex.: "Turno 1 · 07:40"), igual à prévia da semana.

## Build 216 — Regras: Feriados embaixo de Domingos
- Os cartões de baixo da aba Regras ficam em 3 colunas que se empilham sem buraco: (Dias seguidos + Domingo com vários turnos) · (Horário de funcionamento) · (Domingos + Feriados e horários especiais). No celular continua uma coluna só.

## Build 215 — Prévia do domingo com ordenar no cabeçalho
- Na prévia do domingo, os títulos das colunas (Colaboradora, Turno, Posto, Entrada, Intervalo, Saída) ordenam igual à prévia da semana: toque para ordenar, toque de novo para inverter (↑/↓). Fica gravado por semana; enquanto não escolher, segue a ordem da prévia da semana. A impressão do domingo sai na mesma ordem.

## Build 214 — Horário de funcionamento: dia em cima de cada campo
- No cartão "Horário de funcionamento", "Segunda a sábado" e "Domingo" aparecem em cima de cada campo, tanto em Abertura quanto em Fechamento. Os campos não passam mais da borda do cartão no iPhone.

## Build 213 — Fechamento também por setor
- O cartão "Horário de funcionamento · <setor>" em Regras passa a ser todo do setor: abertura e fechamento, segunda a sábado e domingo.
- Mudar o fechamento grava só no setor aberto e leva junto só os turnos desse setor que fechavam no horário antigo. Os outros setores não mudam.
- Setores que nunca tiveram o fechamento mudado seguem o horário geral da conta (o que valia antes), então nada muda sozinho.
## Build 212 — Turnos numerados (Turno 1, Turno 2…) nos cartões de domingo e feriado
- Nos cartões de turno do domingo e do feriado, o nome agora é fixo e numerado: **Turno 1, Turno 2, Turno 3…**, em todos os modelos (Um turno só, 2 equipes, Todos o dia inteiro e Personalizado). Ao remover um turno, os outros são renumerados.
- No celular, o campo **Saída** não passa mais da borda do cartão.

## Build 211 — Horário de funcionamento num cartão só
- Em Regras, abertura (do setor) e fechamento ficam no mesmo cartão "Horário de funcionamento", com segunda a sábado e domingo lado a lado.

## Build 210 — Abertura do setor
- Em Regras, cada setor tem a sua **Abertura do setor** (segunda a sábado e domingo). O fechamento continua da loja toda.
- Mudar a abertura leva junto o turno que abria no horário antigo (entrada e almoço; a saída também quando não é automática) e o início do domingo (horário único ou o turno de domingo que abria), da semana aberta em diante. Semanas travadas e do ponto não mudam.
- O quadro "Turnos do domingo" já abre na abertura do setor; a "Cobertura por hora" começa na abertura.
- Aviso (atenção) quando um turno com gente ou o domingo começa antes da abertura do setor.
- Contas antigas: a abertura começa igual à entrada do 1º turno e ao início do domingo de hoje, então nada muda sozinho.

## Build 209 — Cartão do domingo: um só de cada vez
- Domingo **sem** turnos montados: aparece só o cartão "Domingo" (Tipo de domingo, entrada e saída). Com a chave "Domingo com vários turnos" ligada, ele ganha o botão **"Dividir este domingo em turnos"** — sumiu o cartão separado "Domingo dd/mm · vários turnos / Hoje o domingo tem um horário só".
- Domingo **com** turnos montados: aparece só o cartão dos turnos (o Tipo de domingo fica escondido), com "Editar turnos deste domingo".

## Build 208 — Aviso de descanso sábado/domingo aponta o turno do domingo
- Quando o domingo tem vários turnos e um deles dá as 11h de descanso, o aviso diz: passar para o turno "X" do domingo (entra HH:MM), e o Corrigir faz isso para todas daquele domingo. As outras sugestões (entrar mais tarde, sair mais cedo no sábado, trocar o domingo) só aparecem quando nenhum turno resolve.
## Build 207 — "Domingo com vários turnos" opcional por setor
- Nova chave na aba **Regras**: **"Domingo com vários turnos"**, vale para cada setor e qualquer usuário pode ligar/desligar. Vem **desligada**.
- **Desligada**: o domingo tem um horário só (como antes): somem os botões de turnos do domingo, o "Distribuir nos turnos", a coluna Turno na impressão e os alertas de mínimo/hora sem ninguém; o Gerar não mexe em turnos de domingo e o feriado não oferece "usar os turnos do domingo".
- **Ligada**: tudo do build 206.
- Setor que já tinha turnos de domingo montados fica **ligado sozinho**. Ao desligar, os turnos ficam guardados e voltam se ligar de novo.

## Build 206 — Domingo e feriado com vários turnos liberados para todas as lojas
- **Sem teste**: vários turnos no domingo e escala própria do feriado valem direto para todas as contas (saiu a opção "Teste (só administrador)" da aba Regras).
- **Gerar distribui as pessoas nos turnos do domingo**: primeiro uma pessoa em cada turno (para não ficar hora sem ninguém), depois o mínimo de cada turno, depois cada posto dividido entre os turnos; mantém a pessoa no último turno dela quando dá, respeita as 11h de descanso depois do sábado e a restrição de quem não passa das 18h. Semanas travadas/realizadas não mudam. Botão **"Distribuir nos turnos"** no painel do domingo faz o mesmo a qualquer hora.
- **Mínimo de pessoas por turno** (domingo e feriado) no cartão do turno. Erro na semana quando um turno fica abaixo do mínimo e **alerta de buraco**: "loja aberta sem ninguém das HH:MM às HH:MM" (conta o almoço).
- **Impressão do domingo** com a coluna **Turno** (nome do turno de cada pessoa) quando o domingo tem vários turnos.
- **Feriado com as mesmas facilidades**: "Usar os turnos do domingo como modelo", "Distribuir nos turnos", avisos de mínimo/buraco no balão e **troca de turno da pessoa direto no painel do feriado**.
- Novo teste `domingo-distribui-minimo.js`.
## Build 205 — Domingo com vários turnos: quem fechou no sábado vai para o turno da tarde
- Quem sai tarde no sábado (ex.: 20:44) e trabalha no domingo seguinte, sem 11h de descanso até a entrada do domingo (art. 66 da CLT), passa **só naquele domingo** para o turno de domingo que entra depois das 11h (o que entra mais cedo entre os que dão 11h; com 2 turnos, é o da tarde). Não mexe no sábado, nas folgas nem em quem trabalha no domingo; grava como a escolha daquele domingo (igual a escolher no painel), e o turno lembrado da pessoa continua o mesmo.
- Vale no botão **Corrigir** do erro (um clique acerta todo mundo daquele domingo), no **Corrigir todos**, no **Gerar**, no **Completar** e no **Copiar**. Só se não houver turno que dê 11h é que o app troca o domingo com uma colega, como antes.
- Escolher o turno à mão no painel do domingo vale mais que a troca automática.
- Só funciona nas contas com "vários turnos no domingo" ligado. Sem isso, nada muda.
- Correção: o "Corrigir todos" (e o Gerar) não conseguiam aplicar as correções de descanso entre sábado e domingo nem de posto vazio, porque não levavam junto quem era a pessoa/qual era o posto. Agora levam.
## Build 204 — CCT de Terra Boa (Cianorte e Região 2026/2027)
- Terra Boa deixa de usar a CCT de Campo Mourão e passa a usar a **CCT dos Comerciários de Cianorte e Região 2026/2027** (registrada em 18/09/2026). Sai o aviso "CCT a confirmar".
- Feriados: sem atendimento em Natal, Ano-Novo, Sexta-feira da Paixão e 1º de Maio (em 2027 o 1º de Maio é sábado e pode abrir das 8h às 18h). Páscoa vira domingo comum. Nos outros feriados a loja pode abrir das 8h às 18h (sexta ou sábado até 20h); fora disso aparece aviso.
- Domingo até 18h; de segunda a sábado sem limite de horário pela CCT. Folga pelo domingo trabalhado não pode cair em feriado (cl. 34). Sem a regra de estudante/mãe após 18h e sem a compensação natalina, que são da CCT de Campo Mourão.
- Painel de conformidade com o resumo das cláusulas da CCT de Cianorte.

## Build 203 — Ferramentas do feriado
- **🖨 Imprimir feriado**: no painel do feriado da semana, folha própria (A4 em pé) só com a escala daquele dia, agrupada por turno (turno, entrada–saída, almoço e quantas pessoas), com o posto de cada pessoa. **🖨 Feriado · loja toda** imprime todos os setores numa folha só e avisa quais setores ainda não fizeram a escala.
- **Copiar de outro feriado** (aba 1 do balão): copia os turnos (e, se quiser, as pessoas) de outro feriado já escalado neste setor, ou só os turnos do mesmo feriado em outro setor. Quem não está mais no setor ou tem bloqueio fica de fora, com aviso.
- **Mínimo por posto no feriado** (aba 2): cada posto mostra quantas estão escaladas e o mínimo, que começa igual ao mínimo do domingo e pode ser mudado só para aquele feriado. Abaixo do mínimo aparece em vermelho; ao salvar, o app avisa e pede um segundo clique para salvar assim.
- **Contador de feriados por pessoa** (aba 2): ao lado do nome, quantos feriados a pessoa já trabalhou no ano (escalas de feriado salvas em qualquer setor, sem contar o feriado aberto).
- **✨ Sugerir quem trabalha** (aba 2): escolhe o mínimo de cada posto, primeiro quem trabalhou menos feriados no ano (empate: revezamento que muda a cada data), só quem não tem bloqueio (dias seguidos, 11h de descanso, férias/atestado), e espalha pelos turnos. Setor sem mínimo: ao menos 1 pessoa por turno.
- **3. Loja toda** (aba nova): situação do feriado em cada setor, botão para abrir outro setor e **Escalar os outros setores com os turnos deste** (salva este setor e, nos outros, usa os mesmos turnos e a sugestão de quem trabalha; com "Refazer também os já escalados" refaz todos). Conta presa a um setor não vê esta aba.
- Novo teste `feriado-ferramentas.js`.

## Build 202 — "Alterar a data" do ciclo só para o administrador
- O link **"Alterar a data"** (embaixo das setas do ciclo) só aparece para o **administrador**. Gerente não vê e não consegue mudar a data de início do ciclo.
- Para corrigir a data de uma conta, o administrador entra nela com **"Ver como"** e altera ali.
- A seta **◀** continua sem voltar para ciclo que não existe; para o gerente, o aviso agora diz para falar com o administrador.
- Novo teste `alterar-data-so-admin.js`.

## Build 201 — Turnos de domingo por domingo, com "replicar"
- Os turnos de domingo agora são **de cada domingo**: o balão "Turnos do domingo dd/mm" tem **"Salvar só neste domingo"** e **"Salvar e replicar nos próximos domingos"** (copia só os turnos para os domingos seguintes do ciclo; semanas travadas e realizadas não mudam). Quem fica em cada turno continua sendo escolhido em cada domingo (já vem no último turno da pessoa).
- Painel "Escala de domingo" (pré-visualização): seletor de turno em cada pessoa, **escolha do turno ao "Adicionar ao domingo"** e botão "Turnos deste domingo" para editar sem ir à aba Turnos.
- Quem já tinha turnos de domingo no setor (build 200) recebe os mesmos turnos em cada semana automaticamente.

## Build 200 — Vários turnos no domingo (teste, só na conta em que o administrador ligar)
- Ligado só na conta em que o administrador marcar (Regras → Feriados → "Teste (só administrador): vários turnos no domingo nesta conta"). Aí a aba Turnos ganha o cartão **"Domingo · vários turnos"** → "Usar vários turnos no domingo".
- Balão igual ao do feriado: abertura do domingo + modelos **Um turno só**, **2 equipes** (manhã/tarde ou abertura/fechamento), **Todos o dia inteiro** (almoço em leque) e **Personalizado** (até meio-dia sem almoço, dia inteiro com almoço; "+ Adicionar turno"). Fechamento = horário de domingo da aba Regras.
- No painel "Escala de domingo", cada pessoa escalada tem um **seletor de turno**; a escolha **fica lembrada** para os próximos domingos dela.
- Cobertura por hora, descanso de 11h entre sábado e domingo, carga da semana, impressão e WhatsApp usam o turno de cada pessoa. "Voltar a um horário só" desfaz.
## Build 199 — Escala própria do feriado liberada para todas as contas
- Saiu do teste: em toda conta, feriado com **Horário especial** (aba Regras) sai da escala da semana e pede **Escalar feriado**. Horário normal segue a escala da semana; loja fechada não precisa configurar.
- O administrador ainda pode desligar numa conta (Regras → Feriados, opção "Só administrador").

## Build 198 — Baixar as 4 semanas
- Botão pequeno **⬇ 4 semanas** ao lado de "Baixar para imprimir": baixa um arquivo só com as 4 semanas do ciclo (página da semana + página do domingo de cada uma, na ordem), que já abre a impressão. Nome: `escala-<setor>_4-semanas_<período>.html`.
- Se alguma semana tiver erro, não baixa: abre a primeira semana com erro e mostra o aviso.
- A fila de botões do topo ficou um pouco mais justa para o botão novo caber na mesma linha.
