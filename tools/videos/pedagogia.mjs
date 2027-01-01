// Triagem editorial local. Cada sinal é uma hipótese para o professor conferir.
import { criarContexto, resumoContexto } from './pedagogia-contexto.mjs';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const normalizar = texto => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const comuns = new Set('para pela pelo pelas pelos voce como qual quais quando onde sobre mais antes depois mesmo esta dele dela seus suas dois duas lado outro outra ficar fazer parceiro adversario objetivo tecnica primeiro posicao aqui entre quem porque assim contra'.split(' '));
const termos = texto => new Set(normalizar(texto).split(' ').filter(t => (t.length >= 4 || /^\d+$/.test(t)) && !comuns.has(t)));
const niveis = ['sem_alertas','baixa','media','alta'];

function analisar(t, q, i, frequencias, campos, comparar) {
  const alertas = [];
  let nivel = 0;
  function marcar(peso, mensagem) {
    nivel = Math.max(nivel, peso);
    alertas.push(mensagem);
  }
  const enunciado = normalizar(q.enunciado);
  if (!enunciado) marcar(3, 'Enunciado ausente.');
  else if (frequencias.get(enunciado) > 1) marcar(2, 'O mesmo enunciado aparece em mais de uma pergunta.');
  const alternativas = Array.isArray(q.alternativas) ? q.alternativas.map(normalizar) : [];
  const certa = alternativas[q.correta];
  const outras = alternativas.filter((_, j) => j !== q.correta);
  if (alternativas.length !== 4 || alternativas.some(a => !a) || !Number.isInteger(q.correta) || !certa) {
    marcar(3, 'Conferir as quatro alternativas e o índice da resposta.');
  } else {
    if (new Set(alternativas).size !== 4) marcar(3, 'Alternativas repetidas após normalizar acentos e pontuação.');
    // A ordem importa para contrastar duas execuções. Ignore só artigos internos,
    // mantendo negações, preposições e a ordem dos gestos.
    const assinatura = alternativas.map(a=>a.replace(/ (?:o|a|os|as|um|uma) (?=[a-z])/g,' '));
    if (new Set(assinatura).size < new Set(alternativas).size)
      marcar(2,'Duas opções diferem apenas por artigos. Confira se há uma decisão distinta.');
    const palavras = termos(certa);
    const repetidas = [...termos(enunciado)].filter(p => palavras.has(p) &&
      !outras.some(a => a.split(' ').includes(p)));
    const literal = (' '+enunciado+' ').includes(' '+certa+' ') && certa.length >= 4;
    const destino = enunciado.match(/\bpara (?:a|as|o|os) [a-z]{4,}/)?.[0];
    const entregaDestino = destino && certa.includes(destino) && !outras.some(a => a.includes(destino));
    if (literal || entregaDestino || repetidas.length >= 2 || repetidas.some(p => /^\d+$/.test(p)) ||
        (repetidas.length && /\bobjetivo (de|da|do)\b/.test(enunciado))) {
      marcar(3, 'Possível pista no enunciado. Confira se ele entrega a resposta.');
    }
    const pistas = [...termos(t.nome)].filter(p=>palavras.has(p) && !outras.some(a=>a.split(' ').includes(p)));
    if (pistas.length>=2 && !alertas.some(x=>x.includes('pista no enunciado')) &&
        normalizar(t.nome).length>=6 && enunciado.includes(normalizar(t.nome)))
      marcar(3,'Só a resposta correta repete termos distintivos do nome da técnica.');
    // Alternativas tiradas de outras fichas são uma pista, mas podem ser legítimas em comparações.
    const copiadas = outras.filter(a => a.length >= 18 && campos.has(a) && !campos.get(a).has(t.id));
    if (copiadas.length >= 2 && !['comparacao','continuacao'].includes(q.tipo)) {
      marcar(2, 'Duas ou mais opções vêm de outras fichas. Conferir se cabem na mesma situação.');
    }
    if (outras.some(a => /\b(nunca|sempre|de qualquer jeito|nao fazer nada|ficar parado|esperar o tempo acabar|sem motivo|deixar ele finalizar|fechar os olhos)\b/.test(a))) {
      marcar(2, 'Há uma opção absoluta ou passiva. Verificar se representa um erro plausível.');
    }
    if (certa.length > 40 && certa.length > 2 * Math.max(...outras.map(a => a.length))) {
      marcar(1, 'A resposta se destaca pelo comprimento.');
    }
    const explicacao = normalizar(q.explicacoes?.[q.correta] ?? q.explicacao);
    if (!explicacao) marcar(3, 'Sem explicação da resposta correta.');
    else if (explicacao === certa || (explicacao.endsWith(certa) &&
        (explicacao.length - certa.length <= 20 || explicacao.includes('serve para')))) {
      marcar(2, 'A explicação parece apenas repetir a resposta.');
    }
    if (!Array.isArray(q.explicacoes) || q.explicacoes.length !== 4 || q.explicacoes.some(x=>!normalizar(x))) {
      marcar(1, 'Falta explicar individualmente uma ou mais alternativas.');
    } else if (new Set(q.explicacoes.map(normalizar)).size < 4) {
      marcar(1, 'Há explicações idênticas para alternativas diferentes.');
    }
  }
  const contexto = comparar(t,q);
  for (const motivo of contexto?.erros ?? []) marcar(3,motivo);
  for (const motivo of contexto?.sinais ?? []) marcar(2,motivo);
  return {tecnica_id:t.id, pergunta_id:q.id ?? t.id+'#'+i, enunciado:q.enunciado ?? '',
    contexto, alertas, prioridade:niveis[nivel]};
}

export function auditarPedagogia(tecnicas, principios = []) {
  const comparar = criarContexto(tecnicas, principios);
  const frequencias = new Map(), campos = new Map();
  for (const t of tecnicas) {
    for (const p of t.perguntas ?? []) {
      const chave = normalizar(p.enunciado);
      frequencias.set(chave, (frequencias.get(chave) ?? 0) + 1);
    }
    for (const texto of [t.objetivo,t.erro_comum,t.prerequisito,...(t.pontos_atencao ?? [])]) {
      const chave = normalizar(texto);
      if (!chave) continue;
      if (!campos.has(chave)) campos.set(chave,new Set());
      campos.get(chave).add(t.id);
    }
  }
  return tecnicas.flatMap(t => (t.perguntas ?? []).map((q,i) => analisar(t,q,i,frequencias,campos,comparar)));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const {tecnicas,principios} = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  const itens = auditarPedagogia(tecnicas,principios);
  const contagem = Object.fromEntries(niveis.map(n => [n,itens.filter(p=>p.prioridade===n).length]));
  const resumo = {tecnicas:tecnicas.length, perguntas:itens.length, prioridades:contagem,
    contexto:resumoContexto(itens),
    aviso:'Triagem local por regras e vocabulário. Não certifica a execução técnica ou a correspondência com vídeos.'};
  console.log(JSON.stringify(process.argv.includes('--json') ? itens : resumo,null,2));
}
