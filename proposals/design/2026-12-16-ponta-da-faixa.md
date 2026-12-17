# Proposta 1 (maior impacto): a ponta da faixa como sistema de progresso

- Data: 16/12/2026
- Autor: designer visual (agente 10)
- Situação: **proposta**, aguardando o dono. Nada foi alterado em `public/`.
- Esforço: **M**. Um componente CSS e um auxiliar em `ui.js` (`pontaHtml({total, cheias, hoje, dominada, rotulo})`), aplicados em 7 lugares.
- Depende de: arquiteto (onde fica o auxiliar e como calcular os "graus" de uma técnica, sem mudar a regra).

## Problema

1. **Emoji como ícone e como estado.** O 🔥 aparece no topo (`public/js/app.js:54`), no cartão de dias seguidos (`public/js/telas/hoje.js:96`), no toast (`app.js:135`) e na legenda do calendário (`public/js/telas/calendario.js:56`). Para mostrar "hoje ainda não conta", o app põe o emoji em cinza com `filter: grayscale(1)` (`public/css/app.css:79,84`). O emoji muda de desenho em cada sistema (no Windows, o 🔥 cinza parece uma gota) e é o sinal de "app genérico com sequência estilo Duolingo".
2. **Cinco linguagens diferentes para a mesma ideia, "quanto falta":**
   - barra âmbar da sequência de análises (`hoje.js:154`, `estudar.js:42`);
   - bolinhas com ✓ dos 7 dias (`hoje.js:101-102`);
   - círculo com •, ✓ e ★ para o estado da técnica (`estudar.js:9-15`);
   - pontos do quiz (`.pontos-quiz`);
   - tracinho azul/roxo/marrom para o nível da sequência (`.nivel[data-seq]`, `app.css:179-181`), que se confunde com a cor da faixa de verdade.
3. **Contraste abaixo do mínimo nos indicadores.** A barra âmbar sobre o trilho dá 1,84:1 no tema claro e a barra laranja no escuro dá 2,85:1 (o mínimo é 3:1). Hoje quem passa a informação é o texto ao lado, não a barra.
4. **Bug visível.** Nas trilhas, a barra de progresso é um `<span class="barra">` dentro de um `<a>` sem `display:block` e aparece como um traço vertical solto (`estudar.js:82`; captura `capturas/antes-trilhas-zoom.png`).
5. **Conquistas**: 39 caixas iguais com 🔒 e ★ em `::before` (`app.css:280-281`).

## Antes x depois

| Antes | Depois |
| --- | --- |
| `capturas/antes-hoje-360-claro.png`, `capturas/antes-hoje-360-escuro.png` (🔥 cinza + 7 bolinhas) | `capturas/depois-ponta-da-faixa.png` (claro e escuro lado a lado) |
| `capturas/antes-trilhas-zoom.png` (traço solto) | mockup navegável: `mockups/ponta-da-faixa.html` |
| `capturas/antes-progresso-360-claro.png` (39 caixas de conquista) | |

O que muda (o componente está descrito em `design/componentes.md`, seção 1):

| Lugar | Antes | Depois |
| --- | --- | --- |
| Topo | 🔥 + número | faixa mini (corpo laranja + ponta preta); a última fita fica em contorno âmbar enquanto hoje não conta |
| Dias seguidos (Hoje) | número + 🔥 + 7 bolinhas com ✓ | número grande + ponta com 7 encaixes (o último é "hoje"), rótulos qui…hoje |
| Sequência de análises | barra âmbar + tracinho colorido | ponta com 3, 5 ou 7 encaixes; o tamanho da ponta **é** o nível (3 → 5 → 7) |
| Estado da técnica | círculo com • ✓ ★ | 4 graus = 1ª aprovação + 3 revisões (1, 3 e 7 dias); ponta tijolo = dominada (como a ponta vermelha da faixa preta); só contorno = não estudada |
| Trilhas | barra quebrada | "3/8" + ponta de 8 encaixes (ou a correção mínima `display:block`, se esta proposta não passar) |
| Quiz | 5 tracinhos coloridos | ponta de 5 encaixes: fita = acertou, x = errou, âmbar = atual |
| Conquistas | 39 caixas com 🔒/★ | patches com costura; as famílias (10 → 50 → 100 → 250 treinos) viram 1 patch com fitas |
| Calendário | sublinhado âmbar + 🔥 na legenda | fita creme sobre uma faixa preta fina na base do dia |

## Como reforça a identidade do tatame

Todo aluno conhece a ponta preta da faixa e sabe o que é ganhar uma fita. O app passa a falar a mesma língua do professor: estudar uma técnica até "dominar" é colar os 4 graus, e a ponta vermelha lembra a faixa preta. A sequência de dias vira "a fita de hoje", sem fogo e sem metáfora importada de outro app. Um único desenho cobre os sete usos, então o visual fica coerente em vez de juntar ícones genéricos.

## Efeito no entendimento e no uso

- **Uma leitura para tudo**: aprendeu na sequência, entende no quiz, nas trilhas e nas conquistas.
- **Contraste**: fita cheia contra a ponta 17,21:1, encaixe vazio 4,09:1, fita de hoje 8,56:1. No escuro, a ponta ganha contorno `#D2BCA9` (9,10:1). Todos passam de 3:1 (veja `design/tokens.md` §1.3).
- **Não depende só de cor**: cheio x vazio é preenchimento x contorno, "hoje" tem contorno grosso **e** rótulo escrito, errado tem um "x".
- **Leitor de tela**: cada ponta tem `role="img"` e um `aria-label` completo ("Sequência de 5: 2 aprovadas, faltam 3"). Os textos que existem hoje continuam.
- **Registro de treino em 30 s**: não é afetado (o formulário não muda).
- **360 px**: a ponta grande ocupa a largura disponível; a pequena tem 30×14 e não aumenta a altura dos itens de lista (52 px).
- **Movimento**: a fita nova entra girando 90° em 160 ms; nada se mexe com `prefers-reduced-motion`.

## O que não muda

Nenhuma regra: sequência 3 → 5 → 7, meta do dia, revisões em 1/3/7 dias, sequência de dias (aula **ou** meta de análises), conquistas e seus critérios. Os números mostrados vêm das mesmas funções de `estado.js`.

## Riscos e pontos em aberto

- **Ponta pequena parecer uma bateria**: por isso a versão mini leva o "corpo" da faixa à esquerda. Validar com o dono no celular.
- **4 graus por técnica**: é preciso um número de 0 a 4 por técnica (1ª aprovação + revisões acertadas). Se `estado.js` não expõe isso direto, o arquiteto define o cálculo **sem mudar a regra**.
- **Agrupar conquistas por família** muda só a apresentação. Mesmo assim, é uma decisão do dono, porque mexe na forma como ele vê as metas.
- O verificador de integridade precisa conferir o contraste medido e os `aria-label`.
