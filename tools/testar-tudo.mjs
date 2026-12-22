// Roda todas as conferências do projeto, em ordem, e mostra o que passou, falhou ou não rodou.
// Uso: node tools/testar-tudo.mjs [--rapido]     (--rapido pula as etapas lentas e diz quais)
// É o mesmo comando do workflow "Revisão do Tatame": uma lista só, aqui e no GitHub.
// No GitHub (CI), etapa não executada reprova.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const unidade = readdirSync(new URL('testes/', import.meta.url)).filter(n => n.endsWith('.test.mjs')).map(n => 'tools/testes/' + n);
export const ETAPAS = [
  ['Arquivos do app', ['tools/checar-app.mjs']],
  ['Base de técnicas', ['tools/gerar-dados.mjs', '--verificar']],
  ['Dados publicados iguais à base', ['tools/videos/fiscal.mjs']],
  ['Integridade', ['reports/integridade/verificar.mjs']],
  ['Arquitetura, interface e treino simulado', ['tools/videos/desenvolvimento.mjs', '--ci']],
  ['Regras do app', ['tools/testar-regras.mjs']],
  ['Travas do gerador', ['tools/testar-gerador.mjs'], 'lenta'],
  ['Rascunhos de quiz', ['tools/testar-rascunhos.mjs']],
  ['Testes de unidade', ['--test', ...unidade]],
  ['Sincronização', ['tools/testar-sincronia.mjs']],
  ['Telas no navegador', ['tools/testar-telas.mjs'], 'lenta'],
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rapido = process.argv.includes('--rapido');
  const resultado = ETAPAS.map(([nome, args, lenta]) => {
    if (rapido && lenta) return { nome, estado: 'não executado' };
    const inicio = Date.now();
    const r = spawnSync(process.execPath, args, { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const estado = r.status === 0 ? 'passou' : 'FALHOU';
    if (estado === 'FALHOU') console.error(`\n--- ${nome}\n${(r.stdout + '\n' + r.stderr).trim().split('\n').slice(-60).join('\n')}\n`);
    return { nome, estado, segundos: Math.round((Date.now() - inicio) / 1000) };
  });
  console.table(resultado);
  const ruins = resultado.filter(r => r.estado === 'FALHOU' || (process.env.CI && r.estado === 'não executado'));
  console.log(ruins.length ? `${ruins.length} etapa(s) com problema.` : resultado.some(r => r.estado === 'não executado')
    ? 'O que rodou passou. Rode sem --rapido antes de publicar.' : 'Tudo passou.');
  process.exitCode = ruins.length ? 1 : 0;
}
