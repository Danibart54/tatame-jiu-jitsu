# Revisão do armazenamento de vídeos do Tatame

Arquiteto do projeto · 17/12/2026 · Proposta para aprovação · [ADR 007](../../docs/adr/007-quiz-por-video.md)

## O que o aluno encontra

Os 18 arquivos de autoria em `data/tecnicas/` guardam referências do YouTube. O gerador aplica `data/ajustes.json` e publica um único catálogo de técnicas. O player incorpora o vídeo pelo YouTube. A divisão em blocos facilita a edição, mas o app ainda carrega o catálogo completo (1.608.529 bytes, 211.956 com gzip local). A reprodução exige internet. Os links pessoais e as marcações de trechos ficam no estado do aluno, separados do catálogo.

Na versão 87decce14f, as 300 técnicas têm 458 referências a 361 vídeos distintos. 57 vídeos aparecem em mais de uma técnica. Execute `node tools/buscar.mjs I30j5WPkC4Q` para encontrar F01 e F11 no mesmo vídeo. Há 158 técnicas com dois vídeos, das quais 31 têm quiz aprovado e 127 usam perguntas geradas. Todas compartilham as perguntas entre vídeos dentro da técnica.

## Riscos por prioridade

1. **Alto para quizzes específicos.** Em D08, trocar a demonstração em português pela revisão em espanhol mantém o mesmo conjunto de perguntas. A tela chama `montarQuiz(t)` sem informar o vídeo selecionado (`public/js/telas/analise.js:185`). A seleção em `public/js/estado.js:641–661` considera se há vídeo disponível, mas ignora qual está ativo. Uma pergunta sobre um detalhe exclusivo pode aparecer para quem não o viu. Não houve avaliação pedagógica das imagens.
2. **Alto para novas inclusões.** Em cópia temporária, adicionei uma terceira referência válida no formato à F01. A geração terminou com sucesso e omitiu a terceira por `slice(0, 2)` em `tools/gerar-dados.mjs:518`. Nenhuma ficha atual excede dois vídeos após os ajustes. O limite de dois consta do rascunho de schema. Validar antes do corte evita perda silenciosa.
3. **Médio para revisão por trecho.** O gerador preserva `timestamp_seg` e descarta `youtube_id` nas perguntas aprovadas (linhas 487–492). Já `trechoDaPergunta` usa o primeiro vídeo quando falta esse ID (`public/js/estado.js:981–988`). Um tempo do segundo vídeo abriria o primeiro. Nenhuma das 1.956 perguntas atuais tem tempo publicado.
4. **Busca pessoal.** A busca em `public/js/dados.js:149–152` considera apenas o catálogo público. O player inclui o link pessoal via `videosDaTecnica`. Para encontrar também links pessoais, consultar o estado local na tela de busca, sem publicar dados do aluno.

## Etapas após aprovação

1. Testar e recusar mais de dois vídeos após ajustes, IDs repetidos na mesma ficha e referências inválidas. Mostrar bloco, técnica e motivo. Permitir reutilização entre técnicas.
2. Acrescentar à pergunta aprovada um campo opcional `youtube_id` validado contra a lista final da técnica. Preservar o campo no gerador e atualizar os schemas de autoria e publicação. Manter as perguntas atuais comuns até revisão humana. O dono continua responsável por marcar os trechos.
3. Registrar na sessão o vídeo ativo ao iniciar o quiz, inclusive após troca automática por falha. Sortear entre perguntas comuns e as desse vídeo. Em modo offline ou vídeo pessoal sem correspondência, usar perguntas gerais independentes de vídeo. Testar a quantidade mínima antes de habilitar o fluxo, inclusive na revisão com pergunta vizinha. Nunca preencher lacunas com perguntas exclusivas de outro vídeo.
4. Preservar IDs de técnica, perguntas e histórico. Não reordenar os itens sem ID antes de calcular a chave original (`estado.js:602`). Testar troca de vídeo, link compartilhado, retirada de vídeo com pergunta ligada, retomada do trecho correto, progresso antigo e sincronização.

**Reversão.** Publicar gerador e leitor compatíveis antes de cadastrar perguntas exclusivas. Para voltar, restaurar juntos o catálogo e a versão anterior do app e atualizar o cache do service worker. Preservar marcações e histórico dos alunos. Nenhuma migração do estado é necessária para esta proposta.

**Verificação local.** O gerador com `--verificar` passou. O verificador de integridade registrou zero bloqueantes, sete avisos importantes de trilhas e perguntas e 430 melhorias. Não foram testados embeds ao vivo, contas Firebase ou sincronização entre aparelhos.
