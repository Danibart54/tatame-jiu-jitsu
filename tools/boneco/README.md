# Tatame · Bonecos articulados

**Caminho normal hoje** ([ADR 009](../../docs/adr/009-bonecos-por-contato-e-3d.md)): escreva a receita em `data/boneco/`, rode `node tools/boneco/montar.mjs` e confira com `node tools/boneco/folha.mjs`. O editor abaixo serve para rascunhos e para as seis técnicas obrigatórias.

## Editor local

[Baixe o editor portátil](https://github.com/Danibart54/tatame-jiu-jitsu/raw/refs/heads/main/tools/boneco/editor.html) e abra o HTML no navegador. Funciona sem instalar dependências ou iniciar servidor.

1. Selecione uma das seis técnicas, escolha Execução ou Erro e toque em uma miniatura.
2. Selecione o atleta e arraste um ponto. Para ajustar com precisão, escolha a articulação na lista e use os botões de direção. Também é possível focar no desenho e usar as setas do teclado.
3. Duplique um quadro antes de experimentar. Use Espelhar, Trocar papéis e os controles de camada quando um membro ficar escondido.
4. A biblioteca mantém as poses disponíveis mesmo ao remover um quadro. Para refazer a sequência, insira cópias na ordem desejada e associe os passos da ficha.
5. Confira a transição com Assistir. Exporte o JSON antes de fechar e use Importar para continuar depois. A foto de referência fica só na memória dessa janela.

## Comparação · etapa 1

Primeiro teste do [boneco articulado](../../docs/plano-boneco.md). O azul representa você. O amarelo representa seu parceiro.

Antes de abrir as instruções, tente identificar o que você prende, para onde faz força e em que posição termina. Observe também o que muda à direita.

## Teste interativo

[Baixe o HTML pelo botão de download do GitHub](index.html) e abra o arquivo no navegador. Ele funciona sozinho, inclusive sem internet. Use **Assistir**, arraste a barra ou avance com as setas do teclado quando a barra estiver selecionada. **Ver o erro** troca de sequência. Para comparar com a ficha, use **Mostrar instruções**. Com movimento reduzido, o navegador exibe poses fixas.

## Limites do teste

A sequência segue os quatro passos e o erro comum da ficha S01. A animação é um esquema para avaliar legibilidade. A ficha S01 incorpora a sequência em um visualizador separado. O protótipo não faz parte do app nem salva progresso.

O modelo calcula as posições das articulações no espaço e as projeta em SVG. Os alvos de mãos e pés e os ângulos dos troncos são próprios deste teste. O teste original permanece independente do editor para comparação.

Execute `node tools/boneco/testar.mjs` na raiz para conferir o texto da ficha, as medidas dos segmentos, a continuidade do movimento e os apoios em 301 instantes de cada sequência.

## Manutenção

A fonte da biblioteca é `data/boneco/acervo.json`. As seis fichas compartilham uma biblioteca de poses. As que começam com `esq-` são os [15 esquemas](../../docs/bonecos/README.md) de posições a criar e não vão para o site. Ao editar uma pose compartilhada, a oficina cria uma cópia para o quadro atual. O motor `public/js/jogos/boneco.js` usa direção, alcance e direção de dobra para reconstruir braços e pernas de comprimento fixo em três dimensões e desenhá-los em SVG. A lista de camadas muda na metade da transição.

O gerador verifica o catálogo, as articulações, as fontes distintas e os passos. Só inclui sequências marcadas como validadas e as poses que elas usam em `public/data/bonecos.json`. S01 é a primeira ficha com visualização. As referências técnicas estão em `decisions/2026-12-22.md`.

Altere `oficina.html` para editar a interface. Execute `node tools/boneco/editor.mjs` para incorporar o motor, as poses e o texto da ficha em `editor.html`. O arquivo exportado pelo editor é um rascunho. Para conferir, execute `node --test tools/testes/boneco.test.mjs` e `node tools/testar-gerador.mjs`.
