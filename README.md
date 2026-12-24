# Bom Dia – Gestão de Escalas

Site para os gerentes das lojas montarem a escala de 4 semanas de cada setor (folgas, domingos, turnos, PDVs e feriados), conferir as regras da CLT, da EC 141/2026 e da convenção coletiva de cada cidade, e imprimir ou mandar a escala para a equipe.

- Publicado pelo **GitHub Pages** a partir da branch `main`.
- Dados e login no **Supabase** (cada conta tem os próprios dados; o administrador pode abrir os de qualquer conta).
- Só HTML, CSS e JavaScript puro: não precisa compilar nada.
- Modelo de escala: **5x2** (o 6x1 saiu no build 297).

O histórico completo das mudanças, versão por versão, está em [docs/HISTORICO.md](docs/HISTORICO.md).

## Regras que o app sempre respeita

Valem para qualquer mudança no código:

1. **Semana travada (cadeado) nunca muda.** Nada altera uma semana travada, nem Desfazer nem Restaurar: o app avisa para destravar a semana primeiro. Mudanças de configuração valem da semana aberta para a frente.
2. **Nada recalcula folgas sem perguntar.** Recalcular só quando o gerente clica no botão.
3. **Toda ação que muda a escala mostra um balão pedindo OK** antes de aplicar.
4. **Telas novas seguem o visual que já existe** (balões, botões arredondados, cores da legenda).
5. **Alterar a data do ciclo é só do administrador.** Todas as contas começaram o ciclo em 06/12/2026; o limite padrão é de até 5 dias seguidos de trabalho.

## Estrutura do código

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Página principal. Carrega os scripts em ordem e liga o `sw.js`. |
| `escala.html` | Página só de leitura para a equipe (link da escala, sem login). |
| `sw.js` | Guarda os arquivos do app no aparelho: abre mais rápido e sem internet. |
| `styles.css` | Todo o visual. |
| `js/base.js` | Constantes, datas, horários, estado e normalização das semanas. |
| `js/comum.js` | Funções comuns (folgas da semana, avisos, mensagens e perguntas). |
| `js/equipe.js` | Equipe: férias, atestado, falta, adicionar, excluir, trocar folga. |
| `js/importar.js` | Importar planilha (`.xlsx` / `.csv`). |
| `js/gerar.js` | Gerar a escala automaticamente e consertos automáticos. |
| `js/ciclo.js` | Ciclo de 4 semanas, backup, cadeado da semana e data da escala. |
| `js/turnos.js` | Turnos: por posto, rodízio, retorno, quem pode trocar de turno. |
| `js/folgas.js` | Folgas: sugerir, completar, replicar, análise e rascunho. |
| `js/domingos.js` | Domingos: turnos, quem trabalha, mínimos e ajustes. |
| `js/feriados.js` | Feriados e horários especiais. |
| `js/pdv.js` | PDVs da Frente de Caixa. |
| `js/erros.js` | Conformidade (CLT, EC 141, CCT) e botão Corrigir. |
| `js/regras.js` | Aba Regras (por setor). |
| `js/dia.js` | Escala do dia. |
| `js/telas.js` | Desenho das telas (`render`) e painéis. |
| `js/impressao.js` | Impressão e texto do WhatsApp. |
| `js/fichas.js` | Escala individual do ciclo e lista de ciência (impressão). |
| `js/eventos.js` | Cliques e mudanças nos campos. |
| `js/inicio.js` | Início do app (roda por último). |
| `afd.js` | Lê o ponto (arquivo AFD do relógio), compara com a escala guarda as batidas e faz o relatório do mês. |
| `ponto.js` | Conferência de ponto: cópia da tela de ponto do Metas da Loja (dia a dia, resumo do mês, banco de horas, PDF para o RH). Regra mudou lá, mude aqui também. |
| `ponto-visual.js` | O visual dessa tela, copiado do Metas; fica isolado do resto do app. |
| `visao-geral.js`, `hoje.js`, `links.js` | Visão geral, tela Hoje e link da equipe. |
| `sync.js` | Login, dados na nuvem, conflitos, tempo real, desfazer, modo sem internet. |
| `admin.js` | Painel ADM (contas, atividade, histórico, backup). |
| `supabase/` | Banco (`schema.sql`, igual ao banco em uso), função `admin-usuarios` e passo a passo (`LEIA-ME.md`). |
| `tests/` | Testes automáticos (um arquivo por assunto). |

## Como publicar uma versão nova

1. Aumente o número do build em `index.html`: a `<meta name="build">` e todos os `?v=` dos scripts e do CSS (o teste `preload-versao.js` confere).
2. Escreva uma linha no topo de [docs/HISTORICO.md](docs/HISTORICO.md).
3. Envie para a `main`. O GitHub Pages publica sozinho e o app de quem está usando mostra "Nova versão! Atualizar?".

## Testes

Rodam sozinhos no GitHub a cada envio (aba Actions). Para rodar no computador:

```
npm install --no-save playwright
npx playwright install chromium
node tests/run.js
```

Os testes usam um Supabase de mentira (`tests/supabase-simulado.js`), então não mexem no banco de verdade.
