# Agente 24 · Fiscal de qualidade

O fiscal confere a entrega dos outros agentes. Ele não escreve nas fichas, não aprova trechos e não consome cota de vídeo. O coordenador registra a tarefa em **Agentes → Projeto**, com assinatura do resultado e dos arquivos gerados. A revisão no GitHub apresenta o total de bloqueios e até 25 exemplos.

## O que bloqueia a publicação

- Dados em `public/data/` ausentes, desatualizados ou extras em relação à geração isolada. A comparação inclui o catálogo integral, o índice e os seis pacotes de perguntas, mesmo quando a versão declarada é igual.
- Duas fichas com a mesma modalidade, posições de partida e chegada e todos os passos iguais após normalização.
- IDs ou enunciados repetidos na mesma técnica, perguntas idênticas com as alternativas apenas reordenadas ou opções repetidas após normalização.
- Recorte sem correspondência na ficha, no vídeo e no intervalo aprovado, inclusive indicação de outro segundo para uma questão específica.
- Falha do gerador ou bloqueio no relatório de integridade. O relatório mantém os avisos e sugestões. Um alerta de vocabulário semelhante, sozinho, não comprova um erro.

## Reprodução local

Use Node.js 24 na raiz.

```sh
node tools/videos/fiscal.mjs
node reports/integridade/verificar.mjs
node tools/videos/desenvolvimento.mjs --ci
node --test tools/testes/fiscal.test.mjs
```

O primeiro comando copia as fontes editoriais e o gerador para uma pasta temporária, executa o gerador e compara os arquivos sem sobrescrever a entrega. Se houver divergência, confira as fontes e execute `node tools/gerar-dados.mjs` após a correção. Rode a revisão novamente.

A ação de publicar repete a conferência no pacote extraído do commit atual, antes de autenticar no Firebase. A restauração mantém o procedimento próprio de [publicação](publicar.md) e usa a revisão do commit anterior. Não executa scripts históricos nem compara uma versão antiga com os dados atuais.

As verificações são determinísticas. Elas não demonstram que uma execução é segura nem certificam a correspondência semântica de uma resposta ao vídeo. A curadoria e as decisões humanas permanecem independentes.
