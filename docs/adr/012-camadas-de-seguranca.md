# ADR 012: Camadas de segurança

Data: 25/12/2026. Estado: aceito.

## Contexto
O repositório é público, o app não tem servidor próprio e o progresso entra por três portas: o aparelho, a nuvem e um backup importado. Uma varredura mostrou que um backup preparado por outra pessoa rodava código no app e que um arquivo estragado o travava.

## Decisão
Uma falha sozinha não pode bastar. São quatro camadas:

1. **Porta de entrada** (`public/js/nucleo/limpar.js`): todo progresso, de qualquer porta, passa por `migrar`. Lista tem que ser lista, número tem que ser número, data tem que ser data, e códigos perdem os sinais de HTML. O texto que o aluno escreveu não é alterado.
2. **Tela**: todo texto vai para o HTML com `esc()`, inclusive o que veio da base (título de vídeo e resposta de IA também são de fora).
3. **Site** (`firebase.json`): a política só deixa rodar código do próprio site, do Firebase, do login Google e do YouTube; só deixa mandar dados para o Google e para o lembrete; ninguém abre o app dentro de outra página. Vale para `/` e `/index.html`: as páginas de login em `/__/` são do Firebase e quebrariam com ela.
4. **Servidores**: as regras do Firestore só aceitam o dono e os campos conhecidos; o lembrete tem teto de alunos, de gravações e de tamanho.

## Fechar o app para uma conta
Sem nada configurado, qualquer conta Google pode guardar o próprio progresso (nunca ver o dos outros). Para fechar: no console do Firebase, em Firestore, crie o documento `acesso/lista` com o campo `uids` (lista) e a sua identificação de usuário, que aparece em Authentication. Para reabrir, apague o documento.

## Como conferir
- `node tools/atacar.mjs`: injeta código em todos os campos do progresso e em todos os textos da base, importa arquivos estragados e testa a política em todas as telas. Com `--provar`, desliga uma defesa por vez e exige que o ataque passe, para mostrar que o teste enxerga.
- `node tools/vigiar.mjs [--historico]`: segredo, dado pessoal ou endereço novo.
- `tools/testes/seguranca.test.mjs` e `lembrete.test.mjs`.

As regras do banco e o lembrete não vão junto com o site: `npx firebase-tools@16.0.1 deploy --only firestore:rules --project jiu-jitsu-machine` e `npx wrangler@4.177.0 deploy --config nuvem/lembrete/wrangler.jsonc`. `tools/publicar.mjs` confere no ar se os cabeçalhos chegaram.

A câmera só é liberada para o próprio site (`camera=(self)`, 31/12/2026), por causa da foto do check-in do Prato. O navegador ainda pede permissão, e a imagem fica no aparelho.

A política da página fica guardada junto com o app instalado: mudou o `firebase.json`, suba a versão, senão quem já instalou continua com a política antiga.

## Consequências
- Serviço externo novo precisa entrar na política do `firebase.json` e na lista de `vigiar.mjs`, senão a tela falha no teste.
- Campo novo do progresso que seja lista ou número deve entrar em `estadoInicial` ou em `limpar.js`.
- Estilo dentro da página continua permitido (`'unsafe-inline'` só para CSS): o app usa `style=""` em gráficos e barras.
