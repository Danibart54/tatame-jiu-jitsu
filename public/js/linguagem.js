// Vocabulário de pesquisa, sem salvar a frase do aluno. Os códigos só apontam
// para fichas existentes e são resolvidos pelo catálogo já carregado.
const limpar = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim()
  .replace(/\b(?:cem|100)\s*(?:quilos?|kilos?|kg|kgs)\b|\bside control\b/g, '100 kg')
  .replace(/\b(?:half guard|meia guarda)\b/g, 'meia guarda')
  .replace(/\b(?:mount|montado)\b/g, 'montada')
  .replace(/\b(?:closed guard|guarda fechada)\b/g, 'guarda fechada')
  .replace(/\b(?:arm ?(?:bar|lock)|chave de braco)\b/g, 'armlock')
  .replace(/\b(?:mata ?leao|rear naked choke|rnc)\b/g, 'mata leao')
  .replace(/\btriangle(?: choke)?\b/g, 'triangulo')
  .replace(/\bguillotine(?: choke)?\b/g, 'guilhotina')
  .replace(/\b(?:ezekiel|ezekyel)(?: choke)?\b/g, 'ezequiel')
  .replace(/\b(single|double)leg\b/g, '$1 leg');

const ataques = [
  // A guarda single-leg X e a queda single leg são situações diferentes.
  [/\b(?:(?:single|one) leg(?! x\b)|single(?! leg\b)|queda de uma perna|(?:pega|pegar|pegaram|pegou|segura|segurou|agarra|agarrou) (?:a )?(?:minha|uma) perna)\b/, 'single leg', ['Q07'], ['NE08']],
  [/\b(?:double leg|double(?! underhook\b)|baiana|queda de duas pernas|(?:pega|pegaram|pegou|segura|agarra|agarrou) (?:as )?(?:minhas |duas )pernas)\b/, 'double leg', ['Q06'], ['Q11','Q12']],
  [/\bamericana\b(?! no pe)/, 'americana', ['L01'], ['S23']],
  [/\btriangulo\b(?! (?:de mao|de braco|de corpo|invertido))/, 'triangulo', ['G05'], ['S17','S18']],
  [/\barmlock\b/, 'armlock', ['G02','G03'], ['S15','S16']],
  [/\bkimura\b/, 'kimura', ['G04'], ['S19']],
  [/\bguilhotina\b/, 'guilhotina', ['G07','NC05'], ['S20','NC08']],
  [/\bmata leao\b/, 'mata leao', ['C06'], ['S21','S08']],
  [/\barco e flecha\b/, 'arco e flecha', ['C08'], ['S24']],
  [/\bomoplata\b/, 'omoplata', ['G06'], ['S25']],
  [/\b(?:heel hook|chave de calcanhar)\b/, 'chave de calcanhar', ['PE06','PE07'], ['PE11']],
  [/\b(?:chave de pe reta|straight ankle lock)\b/, 'chave de pe reta', ['G11','PE02'], ['PE10']],
  [/\bezequiel\b/, 'ezequiel', ['G10','L09','M08'], []],
];
const montada = {
  americana: ['M06'], armlock: ['M07','S16'], ezequiel: ['M08'], triangulo: ['M12'],
};
const lateral = {
  americana: ['L01','S23'], armlock: ['L03'], kimura: ['L02'], ezequiel: ['L09'], triangulo: ['L10'],
};
const guarda = {
  armlock: ['G02','S15'], ezequiel: ['G10'], triangulo: ['G05','S17','S18'],
};
const saidas = [
  [/\bmontada\b/, 'montada', ['S02','S01','S11']],
  [/\b100 kg\b/, '100 kg', ['S03','S04','S05','S12']],
  [/\bcostas\b/, 'costas', ['S08','NC04']],
  [/\bjoelho na barriga\b/, 'joelho na barriga', ['S07']],
  [/\bnorte sul\b/, 'norte sul', ['S06']],
  [/\b(?:kesa gatame|gravata lateral no chao)\b/, 'kesa gatame', ['S13','D05']],
];
const passagens = [
  [/\bmeia guarda profunda\b/, 'meia guarda profunda', ['PA09']],
  [/\breverse de la riva\b/, 'reverse de la riva', ['PA06']],
  [/\bmeia guarda\b/, 'meia guarda', ['P09','P10','P25']],
  [/\bguarda fechada\b/, 'guarda fechada', ['P06','P07']],
  [/\bguarda aberta\b/, 'guarda aberta', ['P03','P04','P11']],
  [/\bborboleta\b/, 'borboleta', ['P12']],
  [/\bguarda aranha\b/, 'guarda aranha', ['PA07']],
  [/\bguarda laco\b/, 'guarda laco', ['PA08']],
  [/\bde la riva\b/, 'de la riva', ['PA05']],
  [/\bsingle leg x\b/, 'single leg x', ['PA13']],
];

export function interpretar(texto = '') {
  const s = limpar(texto);
  const retencao = /\b(?:passaram|passam|passem|perco|perdi|manter|reter|defender) (?:a )?(?:minha )?guarda\b/.test(s);
  const defesa = retencao || /\b(?:defender|defendo|defesas?|defense|defence|sair|saio|saida|evitar|evito|escapar|escapo|escape|fugir|fujo|proteger|tomo|tomei|tomar|tomando|tomado|sofro|sofri|encaixaram|caio|preso|presa|por baixo)\b/.test(s)
    || /\b(?:pegou|pega|pegaram|segura|agarra|agarrou) (?:a |as )?minhas? pernas?\b/.test(s);
  const passagem = /\b(?:passar|passo|passagem|passando|passagens)\b/.test(s);
  const ataque = /\b(?:aplicar|atacar|encaixar|finalizar|fazer|faco|derrubar|executar|aprender)\b/.test(s);
  const intencao = defesa ? 'defesa' : passagem ? 'passagem' : ataque ? 'ataque' : 'neutra';
  const resultado = (termo, alvos = [], fontes = []) => ({ intencao, termo, alvos, ataques: fontes });
  if (intencao === 'passagem') {
    for (const [padrao, nome, ids] of passagens) {
      if (padrao.test(s)) return resultado('passagem ' + nome, ids);
    }
    if (/\bguarda\b/.test(s) && /\b(?:mais pesado|maior|forte|grande|pesada|passar a guarda|passo a guarda)\b/.test(s))
      return resultado('passagem guarda', ['P03','P06','P07','P09']);
  }
  for (const [padrao, nome, ids, respostas] of ataques) {
    if (!padrao.test(s)) continue;
    const posicao = /\bmontada\b/.test(s) ? montada[nome] : /\b100 kg\b/.test(s) ? lateral[nome] : /\bguarda\b/.test(s) ? guarda[nome] : null;
    const fontes = posicao ? [posicao[0]] : [...ids];
    if (defesa) {
      const alvos = posicao ? posicao.slice(1) : [...respostas];
      return resultado('defesa ' + nome, alvos, fontes);
    }
    if (ataque) return resultado(nome, fontes, fontes);
    return resultado(s, [], fontes);
  }
  if (defesa) {
    for (const [padrao, nome, ids] of saidas) {
      if (padrao.test(s)) return resultado('saida ' + nome, ids);
    }
    if (retencao || /\bpassar (?:a )?minha guarda\b/.test(s))
      return resultado('retencao guarda', ['P18','P19','P20']);
  }
  // Frases livres desconhecidas não devem devolver uma ficha por mera coincidência.
  const termo = s.replace(/^(?:como (?:eu )?(?:posso |faco para )?|quero |preciso |me ensina |gostaria de )/, '')
    .replace(/^(?:fazer|executar|aplicar|aprender|treinar) (?:um |uma |a |o )?/, '')
    .replace(/^passar (?:a )?/, 'passagem ');
  return resultado(termo || s);
}
