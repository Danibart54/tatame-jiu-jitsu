# ADR 006 – Estado v2: arquivo anual das análises, importar como restauração e registro de erros

- **Status:** aceita (itens 20, 21, 23 e 24 do conselho de 16/12/2026, aprovados pelo dono)
- **Data:** 2026-12-16
- **Autor:** arquiteto-projeto (11)
- **Complementa:** ADR 003 (localStorage + Firestore com mesclagem por id)

## Contexto

1. **Tamanho.** Todo o progresso vai como um texto JSON num só documento (`usuarios/{uid}`), e
   `firestore.rules` recusa 900.000 caracteres ou mais. Medido com 5 anos simulados de uso pesado
   (3 a 7 análises em 80% dos dias, treino em 45%): **1.986 KB**, mais que o dobro do limite. Cada
   análise ocupa ~280 bytes (com as chaves das perguntas e as erradas). A nuvem pararia de receber
   mudanças entre o 2º e o 3º ano.
2. **Backup.** `importar()` trocava o estado deste aparelho, mas a sincronização seguinte **mesclava** o
   backup com a nuvem: o que tinha sido registrado depois do backup voltava. O dono escolheu
   (decisão de 16/12): importar = **voltar àquele ponto**, inclusive na nuvem, com "Desfazer importação".
3. **Erros invisíveis.** Vários `catch` engoliam o erro e não havia `error`/`unhandledrejection`; a versão
   do app não aparecia na tela.

## Opções consideradas

Para o tamanho:
- (a) Subcoleção com um documento por análise/treino (ADR 003, opção 2): sem limite, mas muda a
  sincronização inteira e multiplica leituras. Descartada (grande demais para o ganho).
- (b) Compactar o JSON (nomes curtos, gzip em base64): ganha ~2x uma vez só; o crescimento continua.
- (c) **Fechar o ano**: as análises de anos encerrados viram um resumo pequeno no documento principal e o
  detalhe vai para um documento por ano, gravado uma vez e lido só para exportar. **Escolhida.**

Para importar:
- (a) Continuar mesclando (só corrigir o texto da tela). Não atende a escolha do dono.
- (b) Apagar a nuvem e regravar. Perde o que um aparelho offline ainda não enviou e não avisa os outros
  aparelhos, que mesclariam de volta.
- (c) **Marcar o estado importado com `importadoEm`** e fazer a mescla respeitar a marca. **Escolhida.**

## Decisão

### Formato v2 (`VERSAO_ESTADO = 2`)

- `migrar()` virou uma cadeia (`MIGRACOES[v]`, v → v+1). A v1 → v2 só acrescenta
  `analisesArquivadas = { anos: {}, tecnicas: {} }`; nada é apagado.
- **Antes de migrar**, `iniciar()` guarda o estado v1 como veio em
  `localStorage['tatame.progresso.backup.v1']` (`{ em, estado }`, só neste aparelho, fora da
  sincronização; não é trocado ao abrir de novo; apagado depois de 60 dias).
- O app v1 já recusava mesclar com estado de versão maior (`code: 'versao-nova'`): não grava na nuvem e
  não troca o próprio estado. Agora há teste com o código v1 **congelado** (`tools/fixtures/estado-v1.js.txt`).

### Arquivo anual

- O ano Y fecha em **1º de abril de Y+1** (`FECHAMENTO`). Até lá os gráficos de 12 semanas e o calendário
  recente seguem com o detalhe.
- `fecharAnos(estado, data)` (pura) tira de `analises` as análises dos anos fechados e soma ao resumo:
  - `anos[ano].dias[data] = ["S01,G05", acertos, perguntas]` → meta de cada dia, sequência de dias,
    semanas cumpridas, gráfico de acerto;
  - `anos[ano].tecnicas[id] = [análises, aprovadas]` → conquista "N posições aprovadas", contagens;
  - `anos[ano].ids` = prefixos de 8 caracteres de cada análise, emendados num texto → um aparelho
    atrasado não traz de volta nem conta duas vezes uma análise já arquivada;
  - `tecnicas[id] = { ts, erradas, vistas }` (todos os anos juntos) → a revisão começa pelas erradas da
    última análise e prefere perguntas ainda não vistas.
- `fecharAnosEncerrados()` guarda o detalhe **primeiro** neste aparelho (`localStorage['tatame.arquivo']`,
  união por id, nunca apaga) e marca o ano para envio (`tatame.arquivo.pendente`); se não couber, nada muda.
  Roda ao abrir o app e depois de cada sincronização.
- A sincronização envia cada ano pendente para `usuarios/{uid}/arquivo/{ano}`
  (`{ app, ano, analises: <JSON em texto>, atualizadoEm }`), em transação com união por id.
- Exportar backup traz da nuvem o detalhe dos anos que este aparelho não tem e leva tudo no arquivo
  (`{ app, versao, exportadoEm, estado, arquivo: { ano: [análises] } }`).
- `mesclar`: para o mesmo ano vale o resumo com mais análises; `tecnicas` se juntam (erradas da mais
  recente, vistas somadas); análises de ano arquivado cujo id está no resumo saem da lista.
- Todas as leituras de análises antigas passaram a somar o resumo: `analisesFeitasNoDia`, `diaCumprido`,
  `sequenciaDias`, `resumoSemana`/`semanasCumpridas`/`sequenciaSemanas`, `seriesSemanais`,
  `posicoesAprovadas`, `erradasDaUltima`, perguntas vistas em `montarQuiz`. Técnicas unidas na base
  (`redirecionados`) também são trocadas dentro do resumo.
- **Medidor** em Progresso → Ajustes: "N KB usados de 900 KB", barra, aviso acima de 70%
  (`medirTamanho()`, bytes UTF-8 do JSON, KB = 1.000 bytes). A sincronização recusa antes de enviar o
  que as regras recusariam e mostra a mensagem.

### Importar = voltar àquele ponto

- `importar()` guarda antes o estado atual em `localStorage['tatame.antes-importar']` (`{ em, estado }`);
  se não couber, **não importa**. Depois troca o estado pelo do backup, marca `importadoEm` e grava como
  apagados (`excluidos`) os registros de agora que não estão no backup.
- `mesclar(a, b)`: se `importadoEm` difere, o lado mais novo **vence inteiro, sem mesclar**, desde que o
  outro lado seja da mesma história (algum registro dele o vencedor conhece, como registro, como apagado
  ou como arquivado) ou esteja vazio (`venceImportacao`). Assim a transação da sincronização sobrescreve
  a nuvem, e os outros aparelhos conectados também voltam ao ponto quando recebem a nuvem. Um aparelho
  que nunca sincronizou, com registros que ninguém conhece, continua sendo juntado no 1º login.
- "Desfazer importação" aparece por 7 dias (`DIAS_DESFAZER`) e faz o mesmo caminho com a cópia.
- O detalhe dos anos arquivados que vem num backup é **juntado** ao deste aparelho (história não se apaga);
  o que conta é o resumo, que vem do backup.

### Registro de erros e versões (item 23)

- `armazenamento.js`: `registrarErro`, `errosRegistrados`, `limparErros`. Guarda os últimos 30 em
  `localStorage['tatame.erros']` (mensagem, onde, pilha curta, código, rota), nunca o estado; o mesmo
  erro em seguida vira um item com contador. Nada vai para servidor.
- `app.js` registra `error` e `unhandledrejection`; os `catch` que engoliam erro (armazenamento, service
  worker, base, Firebase, sincronização, observar a nuvem, `storage.persist`) passaram a registrar.
- Ajustes → "Sobre o app": versão do app (cache `tatame-vNN` do service worker ou a `VERSAO` do `sw.js`),
  versão da base, versão do progresso, número de erros e "Copiar relatório" (se a área de transferência
  falhar, baixa um `.txt`).

### Checagens sem navegador (item 24)

- `tools/checar-app.mjs`: contraste AA (4,5:1 texto, 3:1 indicador) dos pares de `design/tokens.md` nos
  temas claro e escuro, calculado das variáveis de `public/css/app.css`; os dois blocos do tema escuro
  iguais; todo item de `ARQUIVOS` do `sw.js` existe e todo JS/CSS/dado de `public/` está na lista; imports
  relativos existem; aviso de largura fixa acima de 360 px. Sem dependência nova.

## Consequências

- (+) 5 anos de uso pesado: **1.986 KB → 613 KB (68%)**, abaixo do aviso. Os números das telas são os
  mesmos antes e depois de arquivar (teste "retrato").
- (+) Importar faz o que a tela diz, nos dois sentidos (importar e desfazer), com teste de ida e volta.
- (+) Erros do celular viram um relatório colável.
- (−) **Calendário de anos arquivados**: `telas/calendario.js` lê `estado.analises` direto para as
  bolinhas de estudo e o detalhe do dia; para dias de anos já fechados (mais de 3 meses depois do fim do
  ano) as bolinhas de estudo somem e o detalhe do dia mostra só treino. Meta, sequência e conquistas
  continuam certas. Correção simples para quem puder mexer em `calendario.js`: usar
  `E.analisesFeitasNoDia(d) > 0` para a bolinha.
- (−) O próximo a crescer é `treinos` (~36 KB/ano no uso pesado) e `planos` (~15 KB/ano). Com o uso pesado,
  o aviso de 70% chega logo depois do 5º ano e o limite por volta do 8º (cerca de 90 KB por ano no total). Arquivar treinos e planos do mesmo
  jeito é o próximo passo (outra mudança de formato, v3).
  **28/12/2026:** com 358 técnicas o uso pesado de 5 anos chegou a 70%. As perguntas do resumo passaram a ser guardadas
  sem o id da técnica (`public/js/nucleo/chaves.js`; o formato anterior continua sendo lido): 633 → 611 KB. O limite foi
  resolvido no **ADR 013**, compactando no envio; arquivar treinos e planos deixou de ser necessário.
- (−) Ano com mais de ~3.000 análises não cabe num documento do arquivo (limite de 900 KB): o envio falha,
  fica pendente e aparece no registro de erros. Se acontecer, dividir por semestre.
- (−) Dois aparelhos fechando o mesmo ano com conteúdos diferentes ao mesmo tempo: o resumo com mais
  análises vence e as poucas do outro ficam só no detalhe (que é unido por id). Raro: o fechamento roda
  depois da sincronização.
- (−) Depois de uma importação, o que outro aparelho registrou **offline** depois dela e ainda não enviou
  também volta ao ponto do backup (é o "voltar àquele ponto"); o texto da tela avisa.
- (−) `localStorage` guarda, além do progresso, o detalhe dos anos (~250-400 KB por ano no uso pesado), a
  cópia de antes da importação (7 dias) e a cópia pré-v2 (60 dias). Cabe nos ~5 MB por vários anos; quando
  não couber, o fechamento simplesmente não acontece (registrado como erro).
- `schema/estado.schema.json` (rascunho) precisa ganhar `analisesArquivadas` e `importadoEm`.

## Como reverter

- Código: as cópias de antes desta mudança estão fora do projeto (o projeto ainda não tem git).
- Dados: um estado v2 sem anos fechados é um v1 com um campo a mais. Para voltar ao app v1 com anos já
  fechados, o app v1 recusa (versão mais nova); restaurar com o backup exportado ou com
  `tatame.progresso.backup.v1`. Nenhuma análise é apagada: o detalhe está neste aparelho, na nuvem
  (`arquivo/{ano}`) e no backup.
- Regras: remover o bloco `match /usuarios/{uid}/arquivo/{ano}` (o app só deixa de enviar o detalhe;
  fica pendente neste aparelho).
