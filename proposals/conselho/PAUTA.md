# Conselho dos agentes – 2026-12-16

O dono do app convocou um conselho: cada agente apresenta até 3 ideias para melhorar o projeto, e o dono avalia cada uma.

## Contexto (o que já existe hoje)
- App no ar em https://jiu-jitsu-machine.web.app (PWA, JS puro, Firebase Hosting + login Google + Firestore).
- Base: 293 técnicas (exame 199 após unir F08→P01, evolução, sem kimono), vídeos conferidos, quiz novo nas 6 obrigatórias e nas 4 técnicas novas (NE11, NE12, FA13, GM13).
- Camada `data/` para conteúdo aprovado; sincronização protegida; redirecionamento de ids.
- Regras: quiz 4/5, revisão 1-3-7, sequência de análises 3→5→7, meta do dia = tamanho da sequência (qualquer modo), sequência de dias estilo Duolingo (treino registrado no próprio dia ou meta de análises; sem escudo), meta semanal, mobilidade.
- Visual v3-A (fita vermelha + amarelo-sol, sem laranja), ponta da faixa com graus, Barlow Condensed.
- Pendências conhecidas: C10 sem vídeo; 57 de 83 finalizações sem defesa ligada; trilhas por princípio/bloco sem conexão; quiz de template nas outras 283 técnicas; glossário ainda não aprovado; projeto sem git; regras IBJJF 2027 não aplicadas.

## Formato de cada ideia
Arquivo: `proposals/conselho/<seu-nome>.md`, no máximo 3 ideias, a melhor primeiro:

### <número>. <título curto>
- **Problema:** o que hoje atrapalha o aluno ou o projeto (com evidência: arquivo, tela, número).
- **Ideia:** o que fazer, em 2-4 frases.
- **Por que ajuda:** ligado a aprender jiu-jitsu, a voltar ao app ou à saúde do projeto.
- **Esforço:** P / M / G.   **Risco:** o que pode dar errado.
- **Precisa do dono:** a decisão que só ele toma (ou "nada").

Regras do conselho: ideias concretas para ESTE app (nada genérico); não repetir o que já foi feito ou já está pendente acima, a menos que traga um jeito novo; nada de implementar, só propor; escreva só no seu arquivo.
