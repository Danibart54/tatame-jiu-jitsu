// Números do Tatame para equipe/contexto.md. Saem sempre dos arquivos, nunca da memória de alguém.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export default function (raiz) {
  const ler = (x) => JSON.parse(readFileSync(join(raiz, x), 'utf8'));
  const blocos = readdirSync(join(raiz, 'data/tecnicas')).filter((x) => /^bloco-\d+\.json$/.test(x)).sort(), fichas = blocos.flatMap((x) => ler(`data/tecnicas/${x}`));
  const perguntas = fichas.reduce((n, t) => n + (t.quiz?.perguntas?.length ?? t.quiz?.length ?? 0), 0), bonecos = new Set([...Object.keys(ler('data/boneco/movimentos.json')), ...ler('data/boneco/acervo.json').sequencias.map((s) => s.tecnica_id)]).size;
  const lista = (x) => { const j = ler(x); return Array.isArray(j) ? j.length : (j.posicoes).length; };
  const ids = (p) => fichas.filter(p).map((t) => t.id).sort().join(', ');
  return [
    `- **${fichas.length} técnicas** em ${blocos.length} blocos: exame (1 a 10), evolução (11 a 16) e sem kimono (17 e 18).`,
    `- Obrigatórias do exame: ${ids((t) => t.obrigatoria)}.`,
    `- ${perguntas} perguntas nas fichas · ${bonecos} técnicas com boneco · ${lista('data/posicoes.json')} posições · ${Object.values(ler('data/ligacoes.json')).reduce((n, x) => n + (Array.isArray(x) ? x.length : Object.values(x).flat().length), 0)} ligações.`,
    `- Lutas aprovadas em \`data/lutas/\`: ${existsSync(join(raiz, 'data/lutas')) ? readdirSync(join(raiz, 'data/lutas')).filter((x) => x.endsWith('.json')).length : 0}. Em análise, em \`inbox/lutas/\`: ${readdirSync(join(raiz, 'inbox/lutas')).filter((x) => x.endsWith('.json')).length}.`,
    '- Telas: cinco abas (Hoje, Estudar, Jogar, Calendário, Progresso). Tema claro branco quente, tema escuro marinho.'
  ].join('\n');
}
