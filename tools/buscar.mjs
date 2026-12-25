// Busca na última base gerada. Com --ficha mostra a técnica inteira, sem as perguntas do quiz.
import { readFileSync } from 'node:fs';
import { base, buscar } from '../public/js/nucleo/dados.js';

const pedido = process.argv.slice(2), soFicha = pedido[0] === '--ficha';
const termo = (soFicha ? pedido.slice(1) : pedido).join(' ').trim();
if (!termo) {
  console.error('Uso: node tools/buscar.mjs <nome, posição, ID ou vídeo> | --ficha <ID> [ID…]');
  process.exit(1);
}
const ler = (x) => JSON.parse(readFileSync(new URL(`../${x}`, import.meta.url), 'utf8'));
Object.assign(base, ler('public/data/tecnicas.json'));
if (soFicha) {
  const ligacoes = ler('data/ligacoes.json'), nome = (id) => `${id} ${base.tecnicas.find((t) => t.id === id)?.nome ?? '?'}`;
  for (const id of termo.toUpperCase().split(/[\s,]+/)) {
    const t = base.tecnicas.find((x) => x.id === id);
    if (!t) { console.log(`${id}: não existe`); process.exitCode = 1; continue; }
    const linha = (rotulo, v) => (v?.length ? console.log(`  ${rotulo}: ${Array.isArray(v) ? v.join(' | ') : v}`) : 0);
    console.log(`${t.id} · ${t.nome} · bloco ${t.bloco} · nível ${t.nivel} · ${t.modalidade}${t.obrigatoria ? ' · obrigatória no exame' : ''}`);
    linha('de', `${t.posicao_partida} → ${t.posicao_chegada}`); linha('objetivo', t.objetivo); linha('antes', t.prerequisito);
    linha('passos', (t.passos ?? []).map((p, i) => `${i}. ${p}`)); linha('atenção', t.pontos_atencao); linha('erro comum', t.erro_comum);
    linha('ele reage', t.reacao_parceiro); linha('continua em', t.continuacao ? [t.continuacao].flat().map((x) => (typeof x === 'string' && /^[A-Z]+\d+$/.test(x) ? nome(x) : x.id ? nome(x.id) : String(x))) : []);
    linha('segurança', t.seguranca); linha('ligações', (ligacoes[id] ?? []).map((l) => `${l.tipo}: ${nome(l.id)}`));
    linha('vídeos', (t.videos ?? []).map((v) => `${v.youtube_id} (${v.idioma ?? '?'}${v.inicio_seg != null ? `, ${v.inicio_seg} a ${v.fim_seg} s` : ''})`));
  }
} else {
  const resultados = buscar(termo, base.tecnicas.length);
  for (const t of resultados) console.log(`${t.id} · ${t.nome} · data/tecnicas/bloco-${String(t.bloco).padStart(2, '0')}.json`);
  if (!resultados.length) console.log('Nenhuma técnica encontrada.');
}
