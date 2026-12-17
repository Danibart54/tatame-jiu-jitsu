# Desenhos de posição: piloto de 3 (guarda fechada, 100 kg, montada)

Data: 16/12/2026 · Autor: designer-visual · Origem: item 18 do conselho (`decisions/2026-12-16-conselho.md`), ideia 1 de `proposals/conselho/designer-visual.md`.
Estado: **piloto pronto para conferência do dono**. Ainda não está em nenhuma tela; outro agente integra depois da aprovação.

## Problema

A posição só aparece escrita ("Guarda fechada – por baixo"). Quem é faixa branca não liga o nome à forma do corpo, e o app não tem nenhuma imagem própria do jiu-jitsu.

## O que foi entregue

| Arquivo | Posição | Câmera | Lado padrão do arquivo |
| --- | --- | --- | --- |
| `public/img/posicoes/guarda-fechada.svg` | Guarda fechada | de lado | você por baixo |
| `public/img/posicoes/cem-kg.svg` | 100 kg | de cima | você por cima |
| `public/img/posicoes/montada.svg` | Montada | de lado | você por cima |

- Traço desenhado à mão em coordenadas (sem foto, sem imagem de terceiros, sem 3D). Gerador com as poses comentadas: `proposals/design/mockups/desenhos-gerador.mjs` (rodar `node proposals/design/mockups/desenhos-gerador.mjs` da raiz para regravar os SVG depois de um ajuste de pose).
- Duas figuras: **você na fita vermelha** (`var(--fita)`, `#CC1A26`) e **o parceiro na cor do texto** (`currentColor`). Cabeça cheia, tronco grosso, membros com ponta redonda. Onde um corpo passa na frente do outro há um respiro na cor do fundo, para dar para ver quem está na frente.
- Regra de câmera para os próximos desenhos: **de lado** por padrão (mostra postura e pernas); **de cima** quando os corpos se cruzam em ângulo reto (100 kg, norte-sul), porque de lado um corpo esconderia o outro. De lado tem a linha do tatame; de cima, duas costuras tracejadas.
- `viewBox="0 0 240 150"` em todos (proporção 8:5), `role="img"`, `<title>` e `<desc>` em português. Cores só por variável CSS; os únicos valores fixos são os de reserva (`#CC1A26`, `#FFFDF5`). Sem laranja.

## Como usar (para quem integrar)

Jeito recomendado: `<use>` apontando para o desenho, com o lado no `<svg>` de fora. Funciona nos dois temas porque as variáveis CSS e a cor do texto passam para dentro do desenho.

```html
<svg class="posicao" viewBox="0 0 240 150" role="img" aria-label="Guarda fechada: você por baixo" data-voce="baixo">
  <use href="img/posicoes/guarda-fechada.svg#desenho"/>
</svg>
```

Regras que entram no `app.css` (as mesmas que já estão dentro de cada SVG):

```css
[data-voce="cima"]  { --pz-cor-cima: var(--fita); --pz-cor-baixo: currentColor;
                      --pz-contorno-cima: var(--fita-contorno); --pz-contorno-baixo: transparent; }
[data-voce="baixo"] { --pz-cor-cima: currentColor; --pz-cor-baixo: var(--fita);
                      --pz-contorno-cima: transparent; --pz-contorno-baixo: var(--fita-contorno); }
.posicao { display: block; width: 100%; height: auto; aspect-ratio: 240 / 150; color: var(--texto); }
.cartao .posicao { --pz-recorte: var(--superficie); }   /* respiro na cor do que estiver atrás */
```

- **Trocar o lado:** `data-voce="cima"` ou `data-voce="baixo"` no `<svg>` de fora (ou em qualquer elemento pai). Troque junto o `aria-label`; os dois textos prontos estão no próprio arquivo em `data-titulo-cima` e `data-titulo-baixo` (ex.: "100 kg: você por cima").
- **`--pz-recorte`:** cor do respiro entre os corpos. Padrão `var(--fundo)`; em cartão use `var(--superficie)`, na ficha do plano `var(--superficie-2)`.
- **Contorno no escuro:** a figura vermelha ganha o fio `--fita-contorno` (`#FF8F98`), o mesmo da ponta da faixa. No claro ele é `transparent` e some.
- **Desenho inline** (colado no HTML): o `<style>` do arquivo já faz a troca por `data-voce` no próprio `<svg>`. **`<img src>`** também abre, mas fica preso ao lado padrão do arquivo e sem contorno no escuro; serve só para pré-visualizar.
- Cache: os 3 arquivos entram na lista do service worker quando forem integrados.
- O desenho nunca substitui o nome da posição: o texto continua ao lado.

## Tamanhos

| Uso previsto | Largura | Observação |
| --- | --- | --- |
| Placa da técnica, partida e chegada lado a lado em 360 px | 120 a 160 px | testado em 120 px: traço de 5,5 px, cabeça de 12 px, dá para ler |
| Ficha do plano, tela "Na aula" | 280 px | testado em 280 px |
| Lista (ícone de 32 px da ideia original) | não recomendado | abaixo de ~96 px o cruzamento das pernas e o joelho no chão somem; para lista, fica para um lote próprio, mais simples |

Altura = largura × 0,625 (120 → 75 px; 280 → 175 px).

## Contraste (medido)

| Par | Claro | Escuro |
| --- | --- | --- |
| figura vermelha / fundo | 5,51 | 3,18 (mais o fio `#FF8F98`) |
| figura vermelha / cartão (`--superficie`) | 5,61 | 2,75 sem fio, por isso o fio `--fita-contorno` no escuro |
| figura do parceiro (texto) / fundo | 17,55 | 16,44 |
| figura do parceiro / cartão | 17,87 | 14,21 |
| vermelho / parceiro (onde se tocam) | 3,19 | 5,17 |

Tudo acima de 3:1 (elemento gráfico, WCAG 1.4.11). A cor nunca é a única pista: o `aria-label` diz o lado e a legenda em texto continua na tela.

## Capturas (Chrome headless, escala 2x, página `proposals/design/mockups/desenhos-piloto.html?tema=claro|escuro&tam=120|280`)

- `proposals/design/capturas/desenho-piloto-120-claro.png`
- `proposals/design/capturas/desenho-piloto-120-escuro.png`
- `proposals/design/capturas/desenho-piloto-280-claro.png`
- `proposals/design/capturas/desenho-piloto-280-escuro.png`

Cada captura mostra as 3 posições, "você por cima" sobre o fundo e "você por baixo" dentro de um cartão (para testar o respiro e o contorno). A página precisa de servidor local na raiz do projeto (`python -m http.server`), porque o `<use>` de arquivo externo não abre por `file://`.

## Como reforça a identidade e o uso

- É a primeira imagem 100% nossa do tatame: duas pessoas, uma na fita vermelha (você), sem foto, atleta ou marca.
- A cor diz de que lado você está, que é a dúvida real do aluno ("essa é a minha guarda ou a guarda dele?").
- Mesma regra visual da ponta da faixa (vermelho + fio claro no escuro), então não entra cor nova.

## Checklist do dono (conferir nas capturas de 280 px)

Marque o que estiver certo; o que não estiver, diga o que mudar e eu ajusto a pose no gerador.

**Guarda fechada**
- [ ] Quem está por baixo deita de costas, ombros no chão, quadril apoiado nas coxas de quem está por cima.
- [ ] As pernas de quem está por baixo envolvem a cintura de quem está por cima e os **tornozelos se cruzam nas costas** dele (o "X" dos pés atrás das costas).
- [ ] Quem está por cima está de joelhos entre as pernas, sentado nos calcanhares, **tronco ereto** (boa postura).
- [ ] Mãos de quem está por cima no quadril de quem está por baixo, cotovelos por dentro dos joelhos.
- [ ] Quem está por baixo segura o punho/manga de quem está por cima.

**100 kg**
- [ ] Vista de cima: os dois corpos formam uma cruz, quem está por cima **atravessado, de lado**.
- [ ] **Peito com peito**: o tronco de quem está por cima fica sobre o peito de quem está por baixo, não sobre a barriga.
- [ ] Um braço de quem está por cima passa **por baixo da cabeça** (a mão aparece do outro lado) e o outro vai ao quadril do lado de lá.
- [ ] Quadril de quem está por cima baixo, pernas abertas para trás (sem joelho em cima do corpo).
- [ ] Quem está por baixo faz armação: um antebraço no pescoço, o outro no quadril de quem está por cima.
- [ ] A cabeça de quem está por cima do lado de lá do corpo de quem está por baixo está certa para o 100 kg que vocês ensinam? (variação comum; se preferir cabeça junto da cabeça dele, eu troco.)

**Montada**
- [ ] Quem está por cima senta na **barriga** de quem está por baixo (não no peito, não no quadril), tronco ereto.
- [ ] **Joelho no chão** ao lado do quadril/cintura de quem está por baixo, canela para trás junto ao corpo dele. O joelho do outro lado fica escondido atrás do corpo (de lado não aparece); a descrição do desenho diz que estão dos dois lados. Se preferir ver os dois joelhos, faço uma versão de cima.
- [ ] Mão de quem está por cima no peito de quem está por baixo.
- [ ] Quem está por baixo de costas, joelhos dobrados e pés no chão, empurrando o joelho de quem está por cima.

**Estilo**
- [ ] Dá para reconhecer cada posição em 120 px (tamanho da placa no celular).
- [ ] Vermelho = você, cor do texto = parceiro ficou claro.
- [ ] Câmera de lado para guarda e montada e de cima para o 100 kg está boa como regra para as próximas posições.

## Próximos passos (depois do "aprovado")

1. Integração na placa da técnica e na ficha do plano (outro agente), usando o trecho de "Como usar"; o `aria-label` vem de `data-titulo-cima`/`data-titulo-baixo`.
2. Verificador-integridade valida contraste e acessibilidade nos dois temas.
3. Próximo lote de 9 posições (Em pé, Guarda aberta, Costas, Meia guarda, 4 apoios, Ashi garami, Gravata de frente, Joelho na barriga, quadro de Finalização), pela mesma regra de câmera, cada lote conferido pelo dono antes de entrar.
