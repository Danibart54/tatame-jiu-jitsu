// Comparação local com a ficha. Os termos mantêm a ordem e as negações.
// Os pares com vocabulário parecido continuam mensuráveis mesmo quando a
// pergunta pede justamente ordenar os mesmos movimentos.
const norm = s => String(s ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
const canonico = s => norm(s)
  .replace(/\b(?:adversario|oponente)\b/g,'parceiro')
  .replace(/\b(?:arm[ -]?bar|arm lock)\b/g,'armlock')
  .replace(/\b(?:pulso|pulsos)\b/g, m => m.endsWith('s') ? 'punhos' : 'punho')
  .replace(/\b(?:quadris|bacia)\b/g,'quadril')
  .replace(/\b(?:ezekiel|ezekyel)\b/g,'ezequiel')
  .replace(/\b(?:a|o|os|as|um|uma)\b/g,' ')
  .replace(/[^a-z0-9]+/g,' ').trim();
const palavras = s => new Set(norm(s).match(/[a-z0-9]{3,}/g) ?? []);
function parecido(a,b) {
  const A = palavras(a), B = palavras(b);
  if (!A.size || !B.size) return norm(a) === norm(b);
  let comuns = 0;
  for (const w of A) if (B.has(w)) comuns++;
  return comuns / Math.min(A.size, B.size) >= 0.5;
}

const campos = {objetivo:'objetivo', prerequisito:'prerequisito', erro:'erro_comum', continuacao:'nome'};
const ordens = s => String(s).split('→').map(canonico);
const mesmaLista = (a,b) => a.length === b.length && a.every((v,i) => v === b[i]);

export function criarContexto(tecnicas, principios = []) {
  const porId = new Map(tecnicas.map(t=>[t.id,t]));
  const porPrincipio = new Map(principios.map(p=>[p.id,p.nome]));
  const porCampo = new Map();
  for (const t of tecnicas) for (const campo of Object.values(campos)) {
    if (!t[campo]) continue;
    const chave = campo + ':' + norm(t[campo]);
    if (!porCampo.has(chave)) porCampo.set(chave,[]);
    porCampo.get(chave).push(t);
  }

  return function comparar(t,q) {
    const a = q.alternativas, c = q.correta;
    if (!Array.isArray(a) || a.length !== 4 || !a.every(x=>typeof x==='string' && x.trim()) ||
        !Number.isInteger(c) || c<0 || c>=4) return null; // Já tratado na validação estrutural.
    const erros = [], sinais = [];
    const indices = [0,1,2,3].filter(i=>i!==c);
    const semelhantes = indices.filter(i=>parecido(a[c],a[i]));
    const opcoes = a.map(canonico);
    for (let i=0;i<a.length;i++) {
      const j = opcoes.indexOf(opcoes[i]);
      if (j<i && opcoes[i] && norm(a[j])!==norm(a[i]))
        sinais.push('As opções '+(j+1)+' e '+(i+1)+' podem descrever a mesma ação com termos equivalentes.');
    }

    // Texto autoral sem cópia não permite inferir procedência. Se várias
    // fichas têm o mesmo texto, todas contam como origens possíveis.
    const campo = campos[q.tipo];
    let origem = 'nao_aplicavel';
    if (campo) {
      const fontes = indices.map(i=>(porCampo.get(campo+':'+norm(a[i]))??[]).filter(o=>o.id!==t.id));
      const proxima = fontes.flat().some(o=>(t.bloco!=null && o.bloco===t.bloco) || t.conexoes?.includes(o.id));
      origem = proxima ? 'proxima' : fontes.every(f=>f.length) ? 'distante' : 'inconclusiva';
      if (origem==='distante') sinais.push('As três alternativas incorretas reproduzem fichas de fora do bloco e das conexões.');
    }

    // Nos modelos de ficha, o campo original é uma referência verificável.
    // Questões autorais têm ID próprio e podem parafrasear ou perguntar o inverso.
    const esperado = q.tipo==='continuacao' ? porId.get(t.continuacao)?.nome
      : q.tipo==='principio' ? porPrincipio.get(t.principios?.find(x=>x.principal)?.id)
      : q.tipo==='detalhe' ? t.pontos_atencao?.[0] : t[campo];
    if ((!q.id || !q.explicacoes) && esperado && a[c]!==esperado)
      erros.push('O gabarito do modelo diverge do campo de referência da ficha.');
    const sequencia = q.tipo==='situacao' && /em que ordem entram os tres primeiros movimentos/.test(norm(q.enunciado));
    if (sequencia) {
      const passos = t.passos?.slice(0,3).map(canonico) ?? [];
      if (passos.length!==3 || !mesmaLista(ordens(a[c]),passos))
        erros.push('O gabarito não segue os três primeiros movimentos da ficha.');
      const conjunto = [...passos].sort();
      if (indices.some(i=>!mesmaLista(ordens(a[i]).sort(),conjunto)))
        erros.push('A pergunta de ordem muda os movimentos de uma das opções.');
    }
    if (q.tipo==='continuacao') {
      const ligadas = new Set([t.continuacao,...(t.conexoes??[])].map(id=>canonico(porId.get(id)?.nome)).filter(Boolean));
      for (const i of indices) if (ligadas.has(opcoes[i]))
        sinais.push('A opção '+(i+1)+' também é uma técnica ligada à ficha. Verifique a reação do parceiro.');
    }
    if (!['erro','comparacao'].includes(q.tipo) && !sequencia) {
      const validos = new Set([t.objetivo,t.prerequisito,...(t.pontos_atencao??[]),...(t.passos??[])].map(canonico).filter(Boolean));
      for (const i of indices) if (validos.has(opcoes[i]))
        sinais.push('A opção '+(i+1)+' corresponde a uma instrução válida da ficha. Verifique o momento pedido.');
      if (opcoes[c] && opcoes[c]===canonico(t.erro_comum))
        sinais.push('A resposta marcada corresponde ao erro comum da técnica.');
    }
    if (Array.isArray(q.explicacoes)) {
      if (q.explicacao && norm(q.explicacao)!==norm(q.explicacoes[c]))
        erros.push('A explicação geral não corresponde à opção marcada.');
      if (/^(?:incorret[ao]|errad[ao]|nao)[.!, :]/.test(norm(q.explicacoes[c])))
        sinais.push('A explicação parece negar a alternativa marcada.');
      for (const i of indices) if (/^(?:sim|corret[ao]|cert[ao]|exat[ao]|isso mesmo)[.!, :]/.test(norm(q.explicacoes[i])))
        sinais.push('A explicação parece confirmar a opção incorreta '+(i+1)+'.');
    }
    return {origem, semelhantes, sequencia, erros, sinais};
  };
}

export function resumoContexto(itens) {
  const revisados=itens.map(i=>i.contexto).filter(Boolean);
  const contar=fn=>revisados.filter(fn).length;
  return {
    avaliadas:revisados.length,
    invalidas:itens.length-revisados.length,
    erros:contar(x=>x.erros.length),
    sinais:contar(x=>x.sinais.length),
    semelhantes:contar(x=>x.semelhantes.length),
    permutacoes:contar(x=>x.sequencia && x.semelhantes.length && !x.erros.length),
    origemInconclusiva:contar(x=>x.origem==='inconclusiva'),
    origemDistante:contar(x=>x.origem==='distante')
  };
}
