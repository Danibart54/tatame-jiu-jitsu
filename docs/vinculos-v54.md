# Revisão por trecho após uma resposta

A triagem usa as comparações já salvas na curadoria e o catálogo gerado. Cada execução recalcula as propostas localmente, sem chamadas ao YouTube ou ao Gemini e sem modificar os arquivos. Na fila transferida, a CLI usa a cópia local de `videos/remoto`.

```sh
node tools/videos.mjs vinculos
node tools/videos.mjs vinculos --pendentes
node tools/videos.mjs vinculos --propostas
```

O primeiro comando mostra as contagens por pergunta. O segundo reúne os recortes candidatos e os pareceres privados. O terceiro emite JSON com as chaves prontas para inclusão em `revisoes_quiz`, agrupadas por técnica. Mantenha os resultados detalhados fora do Git e dos logs públicos.

## Critérios

- A auditoria precisa corresponder à pergunta, ao gabarito e ao trecho atuais. Pareceres parciais, contraditórios ou sem confiança alta impedem a sugestão automática.
- A triagem aceita apenas perguntas gerais ainda sem revisão vinculada. O vídeo oficial precisa estar disponível e ter nota, segurança e compatibilidade de pelo menos 85. O recorte automático deve durar menos de 30 segundos.
- Cada pergunta pode apontar para até dois vídeos. Pareceres idênticos contam uma vez. Dois momentos diferentes no mesmo vídeo impedem a seleção automática desse vídeo.
- Uma proposta só fica pronta após aprovação na curadoria e correspondência da revisão, evidência e intervalo com `data/videos/analises.json`. A validação rejeita sobreposições que poderiam abrir o trecho errado.

## Aplicação

Depois da aprovação do dono, a sessão principal incorpora somente as chaves propostas na ficha de origem do bloco, preservando as referências anteriores. O enunciado acompanha a referência inclusive quando a identificação da pergunta depende da posição no quiz. Execute `node tools/gerar-dados.mjs` e os testes. A revisão opcional mantém a pergunta geral e o histórico de estudo. A CLI deixa a publicação a cargo da sessão principal.
