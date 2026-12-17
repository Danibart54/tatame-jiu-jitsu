# ADR 007 – Vínculo de perguntas a vídeos dentro da técnica

**Status** Aceito e implementado no ambiente de desenvolvimento em 17/12/2026.

## Contexto

Um vídeo pode ensinar várias técnicas. Uma técnica pode ter duas demonstrações, além do vídeo pessoal do aluno. O quiz atual é selecionado pela técnica. O projeto exige incorporação pelo YouTube e mantém a autoria em `data/` conforme o ADR 005.

## Opções

- Manter um quiz comum exige que toda pergunta seja aplicável a qualquer demonstração.
- Duplicar quizzes inteiros por vídeo aumenta o trabalho de revisão e pode fragmentar o histórico.
- Associar apenas perguntas específicas ao vídeo permite reaproveitar as demais dentro da técnica.

## Decisão

Manter as referências nos blocos e o YouTube como origem da mídia. Adotar a terceira opção usando o par técnica e ID do YouTube. Perguntas sem vínculo continuam comuns. Preservar a identidade das perguntas e o progresso por técnica. Manter o limite de dois vídeos oficiais por ficha com erro explícito ao excedê-lo. Não há necessidade de adicionar Firebase Storage ou um banco de dados para essa mudança.

## Consequências

Nenhum arquivo extra por vídeo. Cada troca ou remoção de referência exige verificar as perguntas vinculadas. Distinguir dois trechos do mesmo vídeo na mesma técnica exigiria um identificador de trecho adicional. O plano, as evidências e a reversão estão na [revisão](../../proposals/arquitetura/2026-12-17-armazenamento-videos.md).
