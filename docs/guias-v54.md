# Dos guias de leitura às propostas de aula

O executor usa os guias do catálogo e a mesma fila privada do acervo. O primeiro turno de pesquisa atende um guia sem demonstração. Quando também existem substituições, os turnos se alternam a cada pesquisa concluída. Cada busca de guia inclui no máximo um vídeo novo. A segunda busca continua reservada a casos sem fonte compatível, depois da primeira passagem por todos os guias.

Na próxima vaga de ampliação, um candidato de guia tem preferência sobre ampliações antigas. A análise de um vídeo longo pode usar mais de uma janela. Com a fila principal ativa, continuam valendo até uma pesquisa e três janelas extras por dia, descontadas dos limites existentes. A renovação segue o horário do Pacífico. O executor também respeita as pausas do serviço. As aulas avançam conforme a disponibilidade das APIs.

## O que os agentes podem aproveitar

- Cada trecho precisa corresponder ao guia, ter alta confiança e durar até 30 segundos. Nota geral, compatibilidade e segurança devem atingir 85 pontos.
- Uma evidência anterior elegível pode compor o roteiro mesmo sem perguntas. A consolidação ocorre localmente e dispensa novo envio ao Gemini.
- A proposta reúne a posição inicial, o destino, os três passos, o cuidado, os recortes e as questões verificáveis de até dois vídeos. Guarda a origem de cada resposta.
- O conjunto completo exige cinco questões gerais com respostas distintas, uma de cada tipo, e pelo menos uma questão sobre o movimento demonstrado. Cada vídeo pode contribuir com uma questão específica. A conferência de correspondência textual não garante correção técnica.
- O agente descarta perguntas de versões antigas do guia, fontes rejeitadas ou com erro e perguntas específicas sem o trecho correspondente. Cada candidato continua disponível para inspeção individual.

## Consulta privada

Abra **Revisões → Ampliação do acervo** no painel local. Os roteiros aparecem antes da lista de candidatos. A opção **Baixar rascunho privado** salva uma cópia local para a equipe. Mantenha esses arquivos fora do Git. A consulta de um guia também funciona pelo terminal com `node tools/videos.mjs expansao GU01`.

Um rascunho completo ainda requer aprovação técnica, revisão do quiz e inclusão explícita na base pela sessão principal. O processo preserva os blocos de exame, mantém os guias no catálogo de leitura e não publica vídeos nem notas privadas no Firebase.
