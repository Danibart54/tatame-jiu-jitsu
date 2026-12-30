# ADR 014 – Prato, o app de nutrição, no mesmo site do Tatame

- **Status:** proposta, pronta para o dono publicar (pedido dele, 29/12/2026).

## Decisão

O Prato é um app separado (página, ícone, abas e service worker próprios) dentro do mesmo site, em `/prato/`. Usa o mesmo login e alguns módulos comuns do Tatame. O visual é próprio (`design/prato.md`) e as telas são em React (ADR 015).

| Alternativa | Por que não |
| --- | --- |
| Outro repositório e outro site | Outro login, outra publicação e nenhuma leitura do treino do dia sem passar pela nuvem |
| Telas novas dentro do Tatame | O Tatame já tem cinco abas cheias, e um erro no Prato derrubaria os dois |

## Onde ficam os dados

| Dado | Lugar |
| --- | --- |
| Perfil, diário, medidas, água, alimentos próprios | Aparelho e, com login, `usuarios/{uid}/apps/prato` |
| Fotos do corpo | Só no aparelho (IndexedDB) |
| Conversa | Só no aparelho, as últimas 60 falas |
| Foto enviada para leitura | Passa pelo servidor e pela IA da Cloudflare; não é gravada por nós |

Cada registro tem `editadoEm`; juntar aparelhos é ficar com a edição mais nova de cada um. Apagar deixa uma marca, para o item não voltar.

## Alimentos

TACO (Unicamp), medidas caseiras do IBGE e itens do USDA que a TACO não traz e receitas calculadas pelos ingredientes. Tudo vai junto com o app e funciona sem internet. Produtos com código de barras vêm do Open Food Facts, que é grátis e sem chave. Ele pede identificação em cada pedido, coisa que o navegador não permite, então a busca passa pelo servidor.

## Servidor (`nuvem/prato/worker.mjs`)

- Workers AI, na conta da Cloudflare que já roda o lembrete: sem chave, com cota grátis diária. A página de privacidade do Workers AI diz que o conteúdo não treina modelos nem fica guardado. Em dezembro de 2026 houve notícia de que a Cloudflare tirou uma frase parecida de outra página, mais geral: vale reler antes de mudar algo aqui.
- O Gemini grátis, usado na curadoria, ficou de fora: ele não serve para foto do corpo.
- Só responde ao site e a quem fez login. Teto de 40 leituras por conta e 80 no total por dia. Com a variável `DONOS`, só as contas listadas usam.
- A resposta do modelo passa por `CONFERE`: só sai o que tem a forma certa. Se um modelo for aposentado, tenta o seguinte.

## Colocar no ar

1. Aprovar e juntar a branch na `main`, e publicar o site como sempre (`node tools/publicar.mjs`).
2. Regras do banco, uma vez: `npx firebase-tools@16.0.1 deploy --only firestore:rules --project jiu-jitsu-machine`. Sem isso o Prato salva só no aparelho.
3. Servidor, uma vez: `npx wrangler@4.177.0 deploy --config nuvem/prato/wrangler.jsonc`. Sem isso ficam desligadas as fotos, as perguntas à IA e a busca de produtos.

## Limites

- **A IA não foi testada com modelo de verdade** nesta etapa: só o caminho, com respostas simuladas. Confira com fotos reais depois do passo 3.
- As contas são estimativas para adulto saudável. Nenhuma usa IMC: saem da massa magra medida pela fita, pela balança ou por dobras. Sem essa medida o plano só mantém.
- As fontes foram conferidas por resumo e registro oficial, não pela leitura integral dos artigos.
- Limpar os dados do navegador apaga as fotos do corpo.
