// O que os agentes sabem do aluno, sem abrir o banco (ADR 020). Lê um resumo em números e deixa sugestões, que só o aluno aceita.
// Uso: node tools/aluno.mjs resumo [--arquivo videos/aluno.json]   do servidor ou, sem internet, de um backup
//      node tools/aluno.mjs sugestoes                              as últimas 30, com aceita, dispensada ou esperando
//      node tools/aluno.mjs sugerir '{"agent":"estrategista","kind":"tecnica","target":"S15","title":"…","reason":"…"}' [--conferir]
// A chave vem de TATAME_AGENTE_CHAVE ou da credencial do ambiente, que a rede acrescenta sozinha. Nunca a escreva em arquivo nem na conversa.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { base, definirPosicoes } from '../public/js/nucleo/dados.js';
import { SERVIDOR_URL } from '../public/js/nucleo/servidor-config.js';
import { TEMAS } from '../public/js/regras/ciclo.js';
import { LUGARES } from '../public/js/regras/mapa-posicoes.js';
import { resumoParaAgentes } from '../public/js/regras/resumo-agentes.js';

const dado = (n) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url), 'utf8'));
export function carregar() { const t = dado('tecnicas'); Object.assign(base, t, { porId: new Map(t.tecnicas.map((x) => [x.id, x])) }); definirPosicoes(dado('posicoes')); }
export function deArquivo(texto, data) {
  const d = JSON.parse(texto), estado = d.estado ?? d;
  if ((d.app && d.app !== 'tatame') || !Array.isArray(estado?.treinos)) throw Error('Este arquivo não é um backup do Tatame.');
  carregar();
  return resumoParaAgentes(estado, data);
}
/** As mesmas travas do servidor, para o agente corrigir antes de enviar. Vazio quando está certa. */
export function erros(s) {
  const l = [], frase = (x, max) => typeof x === 'string' && x.trim().length >= 8 && x.trim().length <= max && !/[<>\n\r]|https?:|www\.|@/i.test(x);
  if (!/^[a-z][a-z-]{2,40}$/.test(s?.agent ?? '')) l.push('agent: o nome do perfil, como em .claude/agents');
  if (!frase(s?.title, 80)) l.push('title: de 8 a 80 letras, sem endereço');
  if (!frase(s?.reason, 240)) l.push('reason: de 8 a 240 letras, com o número que sustenta, sem endereço');
  const destino = { tecnica: () => base.porId.has(s.target), ciclo: () => TEMAS.some((t) => t.id === s.target), observar: () => LUGARES.some((x) => x.id === s.target) }[s?.kind];
  if (!destino) l.push('kind: tecnica, ciclo ou observar');
  else if (!destino()) l.push(`target: ${s.kind === 'tecnica' ? 'o id de uma ficha' : (s.kind === 'ciclo' ? TEMAS : LUGARES).map((x) => x.id).join(', ')}`);
  return l;
}
/** O curl segue o proxy e os certificados do ambiente; o cabeçalho vai pela entrada, fora da lista de processos. */
function pedir(caminho, corpo) {
  const chave = process.env.TATAME_AGENTE_CHAVE?.trim() || 'credencial-do-ambiente', url = (process.env.SERVIDOR ?? SERVIDOR_URL) + '/api/v1/agents/' + caminho;
  if (!/^[\w.-]{8,200}$/.test(chave)) throw Error('A chave tem letras que não são dela. Copie de novo.');
  const config = [`url = "${url}"`, `header = "Authorization: Bearer ${chave}"`, 'silent', 'max-time = 120', 'write-out = "\\n%{http_code}"', ...(corpo ? ['header = "Content-Type: application/json"', `data = ${JSON.stringify(JSON.stringify(corpo))}`] : [])].join('\n');
  let saida;
  try { saida = execFileSync('curl', ['--config', '-'], { input: config, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }); } catch { throw Error('O servidor não respondeu. Ele dorme quando ninguém usa: tente de novo em um minuto.'); }
  const i = saida.lastIndexOf('\n'), status = Number(saida.slice(i + 1)), texto = saida.slice(0, i);
  if (status === 401) throw Error('Chave ausente ou desligada. O aluno cria em Progresso, Ajustes, Agentes, e guarda como credencial do ambiente.');
  let dados = null; try { dados = JSON.parse(texto); } catch { /* erro sem corpo */ }
  if (status >= 400 || !dados) throw Error(`O servidor respondeu ${status}${dados?.message ? `: ${[dados.message].flat().join('; ')}` : ''}.`);
  return dados;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [comando, valor] = process.argv.slice(2), i = process.argv.indexOf('--arquivo'), mostrar = (x) => console.log(JSON.stringify(x, null, 1));
  try {
    if (comando === 'resumo') mostrar(i > 0 ? deArquivo(readFileSync(process.argv[i + 1] ?? fileURLToPath(new URL('../videos/aluno.json', import.meta.url)), 'utf8'), new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })) : pedir('brief'));
    else if (comando === 'sugestoes') mostrar(pedir('suggestions'));
    else if (comando === 'sugerir') {
      carregar();
      let s; try { s = JSON.parse(valor); } catch { throw Error('Passe a sugestão em JSON, entre aspas simples.'); }
      const l = erros(s);
      if (l.length) throw Error(`Corrija antes de enviar:\n  ${l.join('\n  ')}`);
      if (process.argv.includes('--conferir')) console.log('Certa. Nada foi enviado.'); else mostrar(pedir('suggestions', s));
    } else throw Error('Use resumo, sugestoes ou sugerir.');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
