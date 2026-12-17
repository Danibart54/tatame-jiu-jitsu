// Rascunho do catálogo de posições (item 17 do conselho). SÓ LEITURA da base; escreve apenas em inbox/organizacao/.
// Uso: node inbox/organizacao/posicoes-rascunho.mjs <raiz do projeto>
// Fonte: public/data/tecnicas.json (posicao_partida, posicao_chegada, objetivo_tipo, ligacoes).
// Saída: inbox/organizacao/posicoes-rascunho.json  (formato de data/posicoes.json)
//        inbox/organizacao/posicoes-calculo.json   (contagens derivadas da base; não vai para data/)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const raiz = process.argv[2];
if (!raiz) { console.error('uso: node posicoes-rascunho.mjs <raiz>'); process.exit(1); }
const pub = JSON.parse(readFileSync(join(raiz, 'public/data/tecnicas.json'), 'utf8'));
const T = pub.tecnicas;

// ---------- catálogo ----------
// [id, nome, lado, par, faixa_mapa, textos, extra]
// Regra das faixas: nas guardas, quem está por baixo está na faixa "guarda" e quem está por cima está na faixa "passagem"
// (é o mesmo lugar, mas o trabalho de cada um é diferente). Nas posições de controle e de costas, os dois lados ficam na mesma faixa.
const RP = { revisao_professor: true };
const P = [
  // especiais
  ['exercicio-individual', 'Exercício individual', 'individual', null, 'individual', ['Exercício individual'], { especial: true, nota: 'Tipo especial: não é posição de luta. Não aparece em "Estou em…".' }],
  ['finalizacao', 'Finalização', 'neutro', null, 'finalizacao', ['Finalização'], { especial: true, nota: 'Tipo especial: só chegada. É a última faixa do mapa; não tem técnica partindo dela.' }],

  // em pé
  ['em-pe', 'Em pé', 'em-pe', 'em-pe', 'em-pe', ['Em pé'], {}],
  ['em-pe-agarrado', 'Em pé – agarrado pelo agressor', 'em-pe', null, 'em-pe', ['Em pé – agarrado pelo agressor'], { nota: 'Defesa pessoal. Sem par: o app não ensina o lado do agressor.' }],

  // guardas: por baixo = faixa guarda, por cima = faixa passagem
  ['guarda-fechada-por-baixo', 'Guarda fechada – por baixo', 'por-baixo', 'guarda-fechada-por-cima', 'guarda', ['Guarda fechada – por baixo'], {}],
  ['guarda-fechada-por-cima', 'Guarda fechada – por cima', 'por-cima', 'guarda-fechada-por-baixo', 'passagem', ['Guarda fechada – por cima'], {}],
  ['guarda-aberta-por-baixo', 'Guarda aberta – por baixo', 'por-baixo', 'guarda-aberta-por-cima', 'guarda', ['Guarda aberta – por baixo'], {}],
  ['guarda-aberta-por-cima', 'Guarda aberta – por cima', 'por-cima', 'guarda-aberta-por-baixo', 'passagem', ['Guarda aberta – por cima'], {}],
  ['guarda-borboleta-por-baixo', 'Guarda borboleta – por baixo', 'por-baixo', 'guarda-borboleta-por-cima', 'guarda', ['Guarda borboleta – por baixo'], {}],
  ['guarda-borboleta-por-cima', 'Guarda borboleta – por cima', 'por-cima', 'guarda-borboleta-por-baixo', 'passagem', ['Guarda borboleta – por cima'], {}],
  ['guarda-sentada-por-baixo', 'Guarda sentada – por baixo', 'por-baixo', 'guarda-sentada-por-cima', 'guarda', ['Guarda sentada – por baixo'], {}],
  ['guarda-sentada-por-cima', 'Guarda sentada – por cima', 'por-cima', 'guarda-sentada-por-baixo', 'passagem', [], {}],
  ['de-la-riva-por-baixo', 'De La Riva – por baixo', 'por-baixo', 'de-la-riva-por-cima', 'guarda', ['De La Riva – por baixo'], {}],
  ['de-la-riva-por-cima', 'De La Riva – por cima', 'por-cima', 'de-la-riva-por-baixo', 'passagem', ['De La Riva – por cima'], {}],
  ['reverse-de-la-riva-por-baixo', 'Reverse De La Riva – por baixo', 'por-baixo', 'reverse-de-la-riva-por-cima', 'guarda', ['Reverse De La Riva – por baixo'], {}],
  ['reverse-de-la-riva-por-cima', 'Reverse De La Riva – por cima', 'por-cima', 'reverse-de-la-riva-por-baixo', 'passagem', ['Reverse De La Riva – por cima'], {}],
  ['guarda-laco-por-baixo', 'Guarda laço – por baixo', 'por-baixo', 'guarda-laco-por-cima', 'guarda', ['Guarda laço – por baixo'], {}],
  ['guarda-laco-por-cima', 'Guarda laço – por cima', 'por-cima', 'guarda-laco-por-baixo', 'passagem', ['Guarda laço – por cima'], {}],
  ['worm-guard-por-baixo', 'Worm guard – por baixo', 'por-baixo', 'worm-guard-por-cima', 'guarda', ['Worm guard – por baixo'], {}],
  ['worm-guard-por-cima', 'Worm guard – por cima', 'por-cima', 'worm-guard-por-baixo', 'passagem', [], {}],
  ['guarda-x-por-baixo', 'Guarda X – por baixo', 'por-baixo', 'guarda-x-por-cima', 'guarda', ['Guarda X – por baixo'], { nota: 'Abaixo do corte de 2 técnicas (só GM03). Mantida: é guarda com nome próprio e o bloco 12 vai trazer as raspagens dela.' }],
  ['guarda-x-por-cima', 'Guarda X – por cima', 'por-cima', 'guarda-x-por-baixo', 'passagem', [], {}],
  ['k-guard-por-baixo', 'K-guard – por baixo', 'por-baixo', 'k-guard-por-cima', 'guarda', ['K-guard – por baixo'], { nota: 'Abaixo do corte (só GM10). Mantida pelo mesmo motivo da Guarda X; é a entrada clássica para o ashi garami.' }],
  ['k-guard-por-cima', 'K-guard – por cima', 'por-cima', 'k-guard-por-baixo', 'passagem', [], {}],
  ['single-leg-x-por-baixo', 'Single-leg X – por baixo', 'por-baixo', 'single-leg-x-por-cima', 'guarda', ['Single-leg X – por baixo'], {}],
  ['single-leg-x-por-cima', 'Single-leg X – por cima', 'por-cima', 'single-leg-x-por-baixo', 'passagem', [], {}],
  ['guarda-invertida-por-baixo', 'Guarda invertida – por baixo', 'por-baixo', 'guarda-invertida-por-cima', 'guarda', ['Guarda invertida (de cabeça para baixo)'], { nota: 'Abaixo do corte (só GM11). O texto da base não diz o lado; quem inverte está por baixo.' }],
  ['guarda-invertida-por-cima', 'Guarda invertida – por cima', 'por-cima', 'guarda-invertida-por-baixo', 'passagem', [], {}],
  ['meia-guarda-por-baixo', 'Meia guarda – por baixo', 'por-baixo', 'meia-guarda-por-cima', 'guarda', ['Meia guarda – por baixo'], {}],
  ['meia-guarda-por-cima', 'Meia guarda – por cima', 'por-cima', 'meia-guarda-por-baixo', 'passagem', ['Meia guarda – por cima'], {}],
  ['meia-guarda-profunda-por-baixo', 'Meia guarda profunda – por baixo', 'por-baixo', 'meia-guarda-profunda-por-cima', 'guarda', ['Meia guarda profunda – por baixo'], {}],
  ['meia-guarda-profunda-por-cima', 'Meia guarda profunda – por cima', 'por-cima', 'meia-guarda-profunda-por-baixo', 'passagem', ['Meia guarda profunda – por cima'], {}],
  ['lockdown-por-baixo', 'Lockdown – por baixo', 'por-baixo', 'lockdown-por-cima', 'guarda', ['Lockdown (meia guarda travada) – por baixo'], {}],
  ['lockdown-por-cima', 'Lockdown – por cima', 'por-cima', 'lockdown-por-baixo', 'passagem', [], {}],

  // posições de passagem só do lado de cima (o lado de baixo é "guarda aberta" para quem está nela)
  ['headquarters-por-cima', 'Headquarters – por cima', 'por-cima', 'headquarters-por-baixo', 'passagem', ['Headquarters – por cima'], {}],
  ['headquarters-por-baixo', 'Headquarters – por baixo', 'por-baixo', 'headquarters-por-cima', 'guarda', [], {}],
  ['leg-drag-por-cima', 'Leg drag – por cima', 'por-cima', 'leg-drag-por-baixo', 'passagem', ['Leg drag – por cima'], { nota: 'Abaixo do corte (só CA06). Mantida: é a posição de passagem mais comum depois do toreando, e o bloco 13 deve crescer nela.' }],
  ['leg-drag-por-baixo', 'Leg drag – por baixo', 'por-baixo', 'leg-drag-por-cima', 'guarda', [], {}],

  // pernas (ashi garami, saddle, 50/50): RP
  ['ashi-garami-atacando', 'Ashi garami – atacando', 'por-baixo', 'ashi-garami-defendendo', 'guarda', ['Ashi garami – atacando'], { ...RP, nota: 'Ambígua. Proposta: quem ataca fica por baixo, na faixa guarda (entra da single-leg X, da meia guarda, da K-guard); quem defende fica na faixa passagem, porque o trabalho dele é soltar a perna e passar. Alternativa: uma faixa "pernas" entre guarda e controle.' }],
  ['ashi-garami-defendendo', 'Ashi garami – defendendo', 'por-cima', 'ashi-garami-atacando', 'passagem', ['Ashi garami – defendendo'], { ...RP, nota: 'Ver ashi-garami-atacando.' }],
  ['saddle-atacando', 'Saddle – atacando', 'por-baixo', 'saddle-defendendo', 'guarda', ['Saddle (inside sankaku) – atacando'], { ...RP, nota: 'Mesma família do ashi garami; segue a mesma escolha de faixa para o mapa não separar as chaves de perna.' }],
  ['saddle-defendendo', 'Saddle – defendendo', 'por-cima', 'saddle-atacando', 'passagem', ['Saddle (inside sankaku) – defendendo'], { ...RP, nota: 'Ver saddle-atacando.' }],
  ['50-50', '50/50', 'neutro', '50-50', 'guarda', ['50/50'], { ...RP, nota: 'Ambígua. Proposta: neutra (os dois lados têm a mesma pegada) e na faixa guarda, porque a base só chega nela pela guarda aberta (GM06) e sai dela por raspagem (RA10). É o próprio par.' }],

  // controle
  ['100kg-por-cima', '100 kg – por cima', 'por-cima', '100kg-por-baixo', 'controle', ['100 kg – por cima'], {}],
  ['100kg-por-baixo', '100 kg – por baixo', 'por-baixo', '100kg-por-cima', 'controle', ['100 kg – por baixo'], {}],
  ['montada-por-cima', 'Montada – por cima', 'por-cima', 'montada-por-baixo', 'controle', ['Montada – por cima', 'Montada em S'], { ...RP, variacoes: ['Montada em S'], nota: '"Montada em S" (só a chegada de CA08) entra aqui como variação, não como posição: abaixo do corte e com os mesmos ataques. Professor confirma.' }],
  ['montada-por-baixo', 'Montada – por baixo', 'por-baixo', 'montada-por-cima', 'controle', ['Montada – por baixo'], {}],
  ['joelho-na-barriga-por-cima', 'Joelho na barriga – por cima', 'por-cima', 'joelho-na-barriga-por-baixo', 'controle', ['Joelho na barriga – por cima'], {}],
  ['joelho-na-barriga-por-baixo', 'Joelho na barriga – por baixo', 'por-baixo', 'joelho-na-barriga-por-cima', 'controle', ['Joelho na barriga – por baixo'], {}],
  ['norte-sul-por-cima', 'Norte-sul – por cima', 'por-cima', 'norte-sul-por-baixo', 'controle', ['Norte-sul – por cima'], {}],
  ['norte-sul-por-baixo', 'Norte-sul – por baixo', 'por-baixo', 'norte-sul-por-cima', 'controle', ['Norte-sul – por baixo'], {}],
  ['kesa-gatame-por-cima', 'Kesa-gatame – por cima', 'por-cima', 'kesa-gatame-por-baixo', 'controle', [], {}],
  ['kesa-gatame-por-baixo', 'Kesa-gatame – por baixo', 'por-baixo', 'kesa-gatame-por-cima', 'controle', ['Kesa-gatame – por baixo'], {}],
  ['crucifixo-por-cima', 'Crucifixo – por cima', 'por-cima', 'crucifixo-por-baixo', 'controle', ['Crucifixo – por cima'], {}],
  ['crucifixo-por-baixo', 'Crucifixo – por baixo', 'por-baixo', 'crucifixo-por-cima', 'controle', ['Crucifixo – por baixo'], {}],
  ['4-apoios-por-cima', '4 apoios – por cima', 'por-cima', '4-apoios-por-baixo', 'controle', ['4 apoios – por cima'], { ...RP, nota: 'Ambígua. Proposta: faixa controle, pela posição e não pelo destino. Quem está por cima tem o domínio (como no 100 kg) e ataca daqui (relógio, tarikoplata, crucifixo); pegar as costas é uma das saídas, e a seta 4 apoios → costas mostra isso no mapa. Alternativa: faixa costas.' }],
  ['4-apoios-por-baixo', '4 apoios – por baixo', 'por-baixo', '4-apoios-por-cima', 'controle', ['4 apoios – por baixo'], { ...RP, nota: 'Ver 4-apoios-por-cima. Quem vira de quatro está saindo do 100 kg (S04, S05) e continua na faixa controle.' }],
  ['gravata-de-frente-por-cima', 'Gravata de frente – por cima', 'por-cima', 'gravata-de-frente-por-baixo', 'controle', ['Gravata de frente (front headlock) – por cima'], { ...RP, nota: 'Ambígua. Proposta: faixa controle. Começa em pé (snap down, NE03), mas os ataques da base (D\'Arce, anaconda, gravatas japonesa e peruana, guilhotina de dez dedos, go-behind) acontecem com o outro de joelhos ou de quatro, o mesmo momento do 4 apoios. Alternativa: faixa em pé. Nome sem o "(front headlock)", que vira sinônimo no glossário.' }],
  ['gravata-de-frente-por-baixo', 'Gravata de frente – por baixo', 'por-baixo', 'gravata-de-frente-por-cima', 'controle', [], { ...RP, nota: 'Ver gravata-de-frente-por-cima. Hoje sem nenhuma técnica: é a maior lacuna de defesa da base (5 finalizações sem resposta).' }],

  // costas
  ['costas-atacando', 'Costas – atacando', 'por-cima', 'costas-defendendo', 'costas', ['Costas – atacando'], { nota: 'Lado "por-cima" aqui quer dizer "quem controla", mesmo deitado por baixo com os ganchos. O nome mantém "atacando".' }],
  ['costas-defendendo', 'Costas – defendendo', 'por-baixo', 'costas-atacando', 'costas', ['Costas – defendendo'], {}],
  ['truck-por-cima', 'Truck – atacando', 'por-cima', 'truck-por-baixo', 'costas', ['Truck'], { nota: 'O texto da base não diz o lado; todas as técnicas são de quem ataca.' }],
  ['truck-por-baixo', 'Truck – defendendo', 'por-baixo', 'truck-por-cima', 'costas', [], {}],
  ['crab-ride-por-cima', 'Crab ride – atacando', 'por-cima', 'crab-ride-por-baixo', 'costas', ['Crab ride'], { nota: 'Abaixo do corte (só a chegada de CA09). Mantida: é a ponte entre o berimbolo e as costas, que o bloco 15 deve completar.' }],
  ['crab-ride-por-baixo', 'Crab ride – defendendo', 'por-baixo', 'crab-ride-por-cima', 'costas', [], {}],
];

const IDS = new Set();
const posicoes = P.map(([id, nome, lado, par, faixa_mapa, textos, extra]) => {
  if (IDS.has(id)) throw new Error('id repetido ' + id);
  IDS.add(id);
  return { id, nome, lado, par, faixa_mapa, textos, ...extra };
});
for (const p of posicoes) if (p.par && !IDS.has(p.par)) throw new Error('par inexistente ' + p.id + ' -> ' + p.par);
for (const p of posicoes) if (p.par && posicoes.find((q) => q.id === p.par).par !== p.id) throw new Error('par não recíproco ' + p.id);

const textos = {};
for (const p of posicoes) for (const t of p.textos) { if (textos[t]) throw new Error('texto em 2 posições ' + t); textos[t] = p.id; }
const usados = new Set(T.flatMap((t) => [t.posicao_partida, t.posicao_chegada]));
const faltando = [...usados].filter((t) => !textos[t]);
const sobrando = Object.keys(textos).filter((t) => !usados.has(t));
if (faltando.length || sobrando.length) throw new Error('textos sem posição: ' + faltando + ' | sobrando: ' + sobrando);

// ---------- cálculo ----------
const GRUPO = { finalizar: 'atacar_finalizar', sair: 'sair', passar: 'passar', inverter: 'raspar', controlar: 'controlar', derrubar: 'derrubar', proteger: 'proteger' };
const M = new Map(T.map((t) => [t.id, t]));
const pos = (t, k) => textos[t[k]];
// alvo de ligação defesa: id é a resposta de quem sofre a técnica de origem
const defesaDe = new Map(); // id resposta -> [ids atacados]
for (const t of T) for (const l of t.ligacoes || []) if (l.tipo === 'defesa') { if (!defesaDe.has(l.id)) defesaDe.set(l.id, []); defesaDe.get(l.id).push(t.id); }
const temDefesa = new Set(T.filter((t) => (t.ligacoes || []).some((l) => l.tipo === 'defesa')).map((t) => t.id));

const calc = {};
for (const p of posicoes) {
  const partem = T.filter((t) => pos(t, 'posicao_partida') === p.id);
  const chegam = T.filter((t) => pos(t, 'posicao_chegada') === p.id);
  const por_objetivo = {};
  for (const g of Object.values(GRUPO)) por_objetivo[g] = [];
  for (const t of partem) por_objetivo[GRUPO[t.objetivo_tipo]].push(t.id);
  const saidas = partem.filter((t) => { const c = pos(t, 'posicao_chegada'); return c !== p.id && c !== 'finalizacao'; }).map((t) => `${t.id}→${pos(t, 'posicao_chegada')}`);
  const defesas = partem.filter((t) => defesaDe.has(t.id)).map((t) => `${t.id} (contra ${defesaDe.get(t.id).join(', ')})`);
  // finalizações que o outro lado faz daqui e que não têm nenhuma defesa ligada
  const doPar = p.par && p.par !== p.id ? T.filter((t) => pos(t, 'posicao_partida') === p.par) : p.par === p.id ? partem : [];
  const sofridas_sem_defesa = doPar.filter((t) => t.objetivo_tipo === 'finalizar' && !temDefesa.has(t.id)).map((t) => t.id);
  calc[p.id] = {
    partem: partem.length, chegam: chegam.length,
    por_objetivo, saidas, defesas, sofridas_sem_defesa,
  };
}

const rascunho = {
  _rascunho: {
    origem: 'item 17 do conselho (decisions/2026-12-16-conselho.md); posições ambíguas propostas pelo organizador, conferência do dono',
    base: `public/data/tecnicas.json versão ${pub.versao}, ${T.length} técnicas, ${usados.size} textos de posição`,
    regras: [
      'id estável, nunca reaproveitado; posição unida a outra vai para ids_redirecionados.',
      'lado: por-cima | por-baixo | em-pe | neutro | individual. Em costas, truck, crab ride, ashi garami e saddle, por-cima = quem controla/ataca.',
      'par: id da mesma posição vista do outro lado; o próprio id nas simétricas (em-pe, 50-50); null nas especiais e na defesa pessoal.',
      'faixa_mapa: nas guardas, por-baixo = guarda e por-cima = passagem; em controle e costas os dois lados ficam na mesma faixa.',
      'Posição com textos [] existe para mostrar o lado vazio no mapa; não é técnica nova.',
      'Este campo _rascunho sai antes de virar data/posicoes.json.',
    ],
  },
  posicoes,
  textos,
};
writeFileSync(join(raiz, 'inbox/organizacao/posicoes-rascunho.json'), JSON.stringify(rascunho, null, 2) + '\n');
writeFileSync(join(raiz, 'inbox/organizacao/posicoes-calculo.json'), JSON.stringify({ base: rascunho._rascunho.base, calculo: calc }, null, 2) + '\n');

// resumo no console para montar o .md
const faixas = {};
for (const p of posicoes) { faixas[p.faixa_mapa] = faixas[p.faixa_mapa] || { total: 0, com: 0, vazias: 0 }; faixas[p.faixa_mapa].total++; p.textos.length ? faixas[p.faixa_mapa].com++ : faixas[p.faixa_mapa].vazias++; }
console.log('POSICOES', posicoes.length, 'TEXTOS', Object.keys(textos).length);
console.log('FAIXAS', JSON.stringify(faixas));
for (const p of posicoes) {
  const c = calc[p.id]; const o = c.por_objetivo;
  const f = (k) => o[k].length;
  console.log([p.id, p.faixa_mapa, p.lado, c.partem, c.chegam, f('atacar_finalizar'), f('sair'), f('passar'), f('raspar'), f('controlar'), f('derrubar'), f('proteger'), c.saidas.length, c.defesas.length, c.sofridas_sem_defesa.length, p.revisao_professor ? 'RP' : ''].join('\t'));
}
console.log('---- detalhes');
for (const p of posicoes) { const c = calc[p.id]; console.log(p.id, '| saidas:', c.saidas.join(' ') || '-', '| defesas:', c.defesas.join('; ') || '-', '| sofridas sem defesa:', c.sofridas_sem_defesa.join(',') || '-'); }
