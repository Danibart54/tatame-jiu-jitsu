// Cuida do time de agentes. Funciona em qualquer projeto: só lê equipe/ e .claude/agents/.
// Uso: node tools/equipe.mjs conferir [--arrumar] | roda "tema" [--tamanho rapida|media|completa] | anotar <quadro.md> <respostas.json> | exportar <pasta> --projeto "Nome" [--tema "frase"]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const AGENTES = '.claude/agents', TAMANHOS = { rapida: 1, media: 2, completa: 3 };
const ler = (raiz, x) => readFileSync(join(raiz, x), 'utf8').replace(/\r\n/g, '\n');
const json = (raiz, x) => JSON.parse(ler(raiz, x));
const marcas = (nome) => [`<!-- ${nome}:inicio -->`, `<!-- ${nome}:fim -->`];

export function trocarBloco(texto, nome, conteudo) {
  const [a, b] = marcas(nome), i = texto.indexOf(a), f = texto.indexOf(b);
  if (i < 0 || f < i) return null;
  return `${texto.slice(0, i + a.length)}\n${conteudo}\n${texto.slice(f)}`;
}

export function blocoDaRoda(papel, { fases, papeis }) {
  const fase = fases.find((f) => f.id === papel.fase), rival = papeis.find((p) => p.id === papel.contesta);
  const quem = papeis.filter((p) => p.contesta === papel.id).map((p) => p.nome);
  return `Fase **${fase.nome}**. Sua pergunta: *${papel.pergunta}*\n` +
    `Quem contesta você: ${rival.nome}.${quem.length ? ` Você contesta: ${quem.join(' e ')}. Faça uma objeção só, a mais forte, com prova.` : ''}`;
}

export function cabecalho(texto) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(texto);
  return m ? Object.fromEntries(m[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()])) : null;
}

// Um caminho citado no perfil precisa existir; em pasta de saída basta a pasta.
export function caminhosQuebrados(texto, raiz = RAIZ) {
  const saidas = /^(inbox|proposals|reports|state|videos|rodadas|decisions)\//, ruins = [];
  for (const [, x] of texto.matchAll(/((?:\.claude|tools|data|public|docs|decisions|design|reports|scripts|equipe|inbox|proposals|schema|state|nuvem|rodadas|\.github)\/[\wÀ-ú<>*./-]*)/g)) {
    const alvo = x.replace(/[.,]+$/, '');
    if (/[<*]|NN|AAAA/.test(alvo)) { const pasta = alvo.split(/[^/]*(?:[<*]|NN|AAAA)/)[0]; if (!existsSync(join(raiz, pasta)) && !saidas.test(pasta)) ruins.push(alvo); continue; }
    if (existsSync(join(raiz, alvo))) continue;
    if (/^(rodadas|decisions|videos|state)\//.test(alvo) || (saidas.test(alvo) && existsSync(join(raiz, alvo.split('/')[0])))) continue;
    ruins.push(alvo);
  }
  return [...new Set(ruins)];
}

export async function numeros(raiz = RAIZ) {
  const arquivo = join(raiz, 'equipe/numeros.mjs');
  return existsSync(arquivo) ? (await import(pathToFileURL(arquivo).href)).default(raiz) : null;
}

export async function conferir({ raiz = RAIZ, arrumar = false } = {}) {
  const erros = [], dados = json(raiz, 'equipe/papeis.json'), regras = existsSync(join(raiz, 'equipe/proibidos.json')) ? json(raiz, 'equipe/proibidos.json') : { termos: [], limite: 4500, limites: {} };
  const arquivos = readdirSync(join(raiz, AGENTES)).filter((x) => x.endsWith('.md')).map((x) => x.slice(0, -3)), ids = dados.papeis.map((p) => p.id);
  for (const a of arquivos) if (!ids.includes(a)) erros.push(`${a}: perfil sem papel em equipe/papeis.json`);
  for (const p of dados.papeis) {
    if (!dados.fases.some((f) => f.id === p.fase)) erros.push(`${p.id}: fase desconhecida`);
    if (p.contesta === p.id || !ids.includes(p.contesta)) erros.push(`${p.id}: precisa de um colega que o conteste`);
    if (!arquivos.includes(p.id)) { erros.push(`${p.id}: falta o arquivo do perfil`); continue; }
    const arq = `${AGENTES}/${p.id}.md`; let texto = ler(raiz, arq); const topo = cabecalho(texto);
    if (topo?.name !== p.id || !topo.tools) erros.push(`${p.id}: cabeçalho incompleto`);
    if ((topo?.description?.length ?? 0) < 60 || topo.description.length > 460) erros.push(`${p.id}: descrição entre 60 e 460 letras (tem ${topo?.description?.length ?? 0})`);
    const novo = trocarBloco(texto, 'roda', blocoDaRoda(p, dados));
    if (novo === null) erros.push(`${p.id}: falta o bloco "Na Roda"`);
    else if (novo !== texto) { if (arrumar) writeFileSync(join(raiz, arq), texto = novo); else erros.push(`${p.id}: bloco "Na Roda" desatualizado (rode com --arrumar)`); }
    for (const t of regras.termos) if (new RegExp(t.padrao, 'i').test(texto)) erros.push(`${p.id}: "${t.padrao}" ficou velho: ${t.motivo}`);
    for (const x of caminhosQuebrados(texto, raiz)) erros.push(`${p.id}: cita ${x}, que não existe`);
    const max = regras.limites?.[p.id] ?? regras.limite; if (texto.length > max) erros.push(`${p.id}: ${texto.length} letras, máximo ${max}`);
  }
  for (const x of ['equipe/contexto.md', 'equipe/metodo.md', 'equipe/roda.md']) for (const c of caminhosQuebrados(ler(raiz, x), raiz)) erros.push(`${x}: cita ${c}, que não existe`);
  const n = await numeros(raiz);
  if (n) {
    const texto = ler(raiz, 'equipe/contexto.md'), novo = trocarBloco(texto, 'numeros', n);
    if (novo === null) erros.push('contexto: falta o bloco de números');
    else if (novo !== texto) { if (arrumar) writeFileSync(join(raiz, 'equipe/contexto.md'), novo); else erros.push('contexto: números desatualizados (rode com --arrumar)'); }
  }
  return { erros, agentes: arquivos.length };
}

const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const apelido = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'rodada';

export function quadro(tema, tamanho, { fases, papeis }, data = dia()) {
  const corte = TAMANHOS[tamanho]; if (!corte) throw Error('Tamanho: rapida, media ou completa.');
  const nome = (id) => papeis.find((p) => p.id === id).nome, dentro = papeis.filter((p) => p.roda <= corte);
  return `# Roda: ${tema}\n\nData: ${data} · Tamanho: ${tamanho} (${dentro.length} de ${papeis.length} agentes) · Regras: \`equipe/roda.md\`\n\n` +
    '## Cartão da rodada\n\nQuem coordena atualiza este cartão entre as fases. É só ele que passa para a fase seguinte.\n\n' +
    '- **Pergunta:** \n- **Para quem:** \n- **Pronto quando:** \n- **O que já sabemos (até 5 fatos com prova):** \n- **Escolha até agora:** \n- **Não vamos fazer:** \n\n' +
    fases.map((f) => { const time = dentro.filter((p) => p.fase === f.id); return time.length ? `## ${f.nome}\n\n${f.faz}\n\n` + time.map((p) => `### ${p.nome} (\`${p.id}\`)\n\n*${p.pergunta}*\n\n- Achado: \n- Prova: \n- Proposta: \n- Risco: \n- Confiança: \n- Objeção de ${nome(p.contesta)}: \n- Resposta: \n`).join('\n') : ''; }).filter(Boolean).join('\n') +
    '\n## Decisão\n\n| Decisão | Por quê | Medida | Conferir em |\n| --- | --- | --- | --- |\n| | | | |\n\n## O que o time aprendeu\n\nAté três linhas. Cada uma vai para as dúvidas respondidas do agente ou para `equipe/contexto.md`.\n';
}

export function abrirRoda(tema, tamanho = 'rapida', raiz = RAIZ, data = dia()) {
  if (!tema?.trim()) throw Error('Diga o tema da rodada.');
  const texto = quadro(tema.trim(), tamanho, json(raiz, 'equipe/papeis.json'), data);
  mkdirSync(join(raiz, 'rodadas'), { recursive: true });
  const arquivo = `rodadas/${data}-${apelido(tema)}.md`;
  if (existsSync(join(raiz, arquivo))) throw Error(`${arquivo} já existe. Continue nele ou mude o tema.`);
  writeFileSync(join(raiz, arquivo), texto); return arquivo;
}

const CAMPOS = ['Achado', 'Prova', 'Proposta', 'Risco', 'Confiança', 'Objeção', 'Resposta'];
/** Escreve as respostas no quadro. respostas = { "<agente>": { Achado, Prova, Proposta, Risco, Confiança, Objeção, Resposta } } */
export function anotar(quadroTexto, respostas) {
  let texto = quadroTexto;
  for (const [id, r] of Object.entries(respostas)) {
    const inicio = texto.indexOf(`(\`${id}\`)\n`); if (inicio < 0) throw Error(`${id} não está neste quadro.`);
    const fim = texto.slice(inicio).search(/\n##+ /), ate = fim < 0 ? texto.length : inicio + fim; let parte = texto.slice(inicio, ate);
    for (const [campo, valor] of Object.entries(r)) {
      if (!CAMPOS.includes(campo)) throw Error(`Campo desconhecido em ${id}: ${campo}`);
      const linha = new RegExp(`^- ${campo}( de [^:]+)?:.*$`, 'm'); if (!linha.test(parte)) throw Error(`${id} sem a linha ${campo}.`);
      parte = parte.replace(linha, (_, de = '') => `- ${campo}${de}: ${String(valor).replace(/\s*\n\s*/g, ' ').trim()}`);
    }
    texto = texto.slice(0, inicio) + parte + texto.slice(ate);
  }
  return texto;
}

// ── Levar o time para outro projeto ──
function perfilGenerico(p, dados, projeto) {
  const g = p.generico, le = p.fase === 'entrada' ? 'Read, Glob, Grep, Bash, Write, Edit' : p.fase === 'controle' ? 'Read, Glob, Grep, Bash' : 'Read, Glob, Grep, Bash, Write', rede = ['radar', 'casos', 'porteiro', 'pesquisador', 'fontes'].includes(g.id) ? ', WebSearch, WebFetch' : '';
  return `---\nname: ${p.id}\ndescription: ${g.missao} Use quando a pergunta for "${p.pergunta}"\ntools: ${le}${rede}\n---\n\n` +
    `Você é o **${g.nome}** do projeto ${projeto}. ${g.missao}\n\n## Comece por aqui\n\nLeia \`equipe/contexto.md\` (o projeto) e \`equipe/metodo.md\` (como pensar e entregar). Só depois abra outros arquivos.\n\n` +
    `## Passos\n\n${g.passos.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n## Entrega\n\n${g.entrega}\n\n## Não faça\n\n${g.limite}\n\n## Dúvidas já respondidas\n\nNenhuma ainda. Cada rodada pode acrescentar até uma aqui.\n\n## Na Roda\n\n<!-- roda:inicio -->\n${blocoDaRoda(p, dados)}\n<!-- roda:fim -->\n`;
}

export function exportar(pasta, { projeto, tema = '' }, raiz = RAIZ) {
  if (!pasta || !projeto?.trim()) throw Error('Uso: exportar <pasta> --projeto "Nome" [--tema "frase"]');
  const destino = resolve(pasta), dados = json(raiz, 'equipe/papeis.json'), novo = new Map(dados.papeis.map((p) => [p.id, p.generico.id]));
  const kit = { versao: dados.versao, fases: dados.fases, papeis: dados.papeis.map((p) => ({ ...p, id: p.generico.id, nome: p.generico.nome, contesta: novo.get(p.contesta) })) };
  const saida = new Map(kit.papeis.map((p) => [`${AGENTES}/${p.id}.md`, perfilGenerico(p, kit, projeto.trim())]));
  saida.set('equipe/papeis.json', JSON.stringify(kit, null, 1) + '\n');
  saida.set('equipe/proibidos.json', JSON.stringify({ limite: 4500, limites: {}, termos: [] }, null, 1) + '\n');
  saida.set('equipe/contexto.md', ler(raiz, 'equipe/modelo-contexto.md').replaceAll('{{projeto}}', projeto.trim()).replaceAll('{{tema}}', tema.trim() || 'Escreva aqui, em uma frase, o que o projeto faz e para quem.'));
  const copias = ['equipe/metodo.md', 'equipe/roda.md', '.claude/skills/roda/SKILL.md', 'tools/equipe.mjs'];
  const choque = [...saida.keys(), ...copias].filter((x) => existsSync(join(destino, x)));
  if (choque.length) throw Error(`Nada foi escrito. Já existe em ${destino}: ${choque.slice(0, 5).join(', ')}${choque.length > 5 ? '…' : ''}`);
  for (const [x, t] of saida) { mkdirSync(dirname(join(destino, x)), { recursive: true }); writeFileSync(join(destino, x), t); }
  for (const x of copias) { mkdirSync(dirname(join(destino, x)), { recursive: true }); copyFileSync(join(raiz, x), join(destino, x)); }
  return { destino, arquivos: saida.size + copias.length, agentes: kit.papeis.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [comando, ...resto] = process.argv.slice(2), opcao = (n) => { const i = resto.indexOf(`--${n}`); return i < 0 ? undefined : resto.splice(i, 2)[1]; };
  try {
    if (comando === 'conferir') {
      const r = await conferir({ arrumar: resto.includes('--arrumar') });
      for (const e of r.erros) console.error(`ERRO ${e}`);
      console.log(`${r.agentes} perfis conferidos · ${r.erros.length} erro(s)`); process.exitCode = r.erros.length ? 1 : 0;
    } else if (comando === 'roda') { const tamanho = opcao('tamanho'); console.log(`Quadro criado: ${abrirRoda(resto.join(' '), tamanho)}`); }
    else if (comando === 'anotar') { const [quadroArq, respostasArq] = resto; writeFileSync(quadroArq, anotar(readFileSync(quadroArq, 'utf8'), JSON.parse(readFileSync(respostasArq, 'utf8')))); console.log('Quadro atualizado.'); }
    else if (comando === 'exportar') { const projeto = opcao('projeto'), tema = opcao('tema'), r = exportar(resto[0], { projeto, tema }); console.log(`${r.agentes} agentes e ${r.arquivos} arquivos em ${r.destino}\nAgora preencha equipe/contexto.md e rode: node tools/equipe.mjs conferir`); }
    else { console.log('Uso: node tools/equipe.mjs conferir [--arrumar] | roda "tema" [--tamanho rapida|media|completa] | exportar <pasta> --projeto "Nome" [--tema "frase"]'); process.exitCode = comando ? 1 : 0; }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
