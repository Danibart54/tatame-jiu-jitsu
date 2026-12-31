// Roda todas as conferências do projeto, várias ao mesmo tempo conforme o computador, e mostra o que passou, falhou ou não rodou.
// Uso: node tools/testar-tudo.mjs [--rapido]     (--rapido pula as etapas lentas e diz quais)
// É o mesmo comando do workflow "Revisão do Tatame": uma lista só, aqui e no GitHub.
// No GitHub (CI), etapa não executada reprova.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const unidade = readdirSync(new URL('testes/', import.meta.url)).filter(n => n.endsWith('.test.mjs')).map(n => 'tools/testes/' + n);
export const ETAPAS = [
  ['Auditoria nutricional do Prato', ['tools/prato/auditar.mjs']],
  ['Arquivos do app', ['tools/checar-app.mjs']],
  ['Interface montada das fontes atuais', ['tools/interface.mjs']],
  ['Segredos e dados pessoais', ['tools/vigiar.mjs']],
  ['Base de técnicas', ['tools/gerar-dados.mjs', '--verificar']],
  ['Dados publicados iguais à base', ['tools/videos/fiscal.mjs']],
  ['Visibilidade dos bonecos', ['tools/boneco/focos.mjs']],
  ['Integridade', ['reports/integridade/verificar.mjs']],
  ['Arquitetura, interface e treino simulado', ['tools/videos/desenvolvimento.mjs', '--ci']],
  ['Regras do app', ['tools/testar-regras.mjs']],
  ['Travas do gerador', ['tools/testar-gerador.mjs'], 'lenta'],
  ['Rascunhos de quiz', ['tools/testar-rascunhos.mjs']],
  ['Testes de unidade', ['--test', ...unidade]],
  ['Sincronização', ['tools/testar-sincronia.mjs']],
  ['Telas no navegador', ['tools/testar-telas.mjs'], 'lenta'],
  ['Simulado, treino de defesa e replay 3D', ['tools/testar-exame3d.mjs'], 'lenta'],
  ['Escrita de memória e conferência', ['tools/testar-escrita.mjs'], 'lenta'],
  ['Servidor do Tatame no navegador', ['tools/testar-servidor.mjs'], 'lenta'],
  ['Contar o treino, semana e Professor com IA', ['tools/testar-conversa.mjs'], 'lenta'],
  ['Leitor de tela, teclado e contraste', ['tools/medir-acesso.mjs'], 'lenta'],
  ['Ataques de propósito', ['tools/atacar.mjs'], 'lenta'],
  ['Temporada, restaurante e arbitragem', ['tools/testar-temporada.mjs'], 'lenta'],
  ['Preparação, mapa e simulador', ['tools/testar-preparacao.mjs'], 'lenta'],
  ['Prato no navegador', ['tools/testar-prato.mjs'], 'lenta'],
  ['Jornada no navegador', ['tools/testar-jornada.mjs'], 'lenta'],
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rapido = process.argv.includes('--rapido');
  const inicioGeral = Date.now(), resultado = [];
  const rodar = ([nome, args], k) => new Promise((ok) => {
    const inicio = Date.now(), p = spawn(process.execPath, args, { cwd: raiz });
    let texto = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { texto = (texto + d).slice(-2e6); });
    p.on('close', (codigo) => {
      const estado = codigo === 0 ? 'passou' : 'FALHOU';
      if (codigo) console.error(`\n--- ${nome}\n${texto.trim().split('\n').slice(-60).join('\n')}\n`);
      resultado[k] = { nome, estado, segundos: Math.round((Date.now() - inicio) / 1000) };
      ok();
    });
  });
  // As mais demoradas entram primeiro. O navegador fica para o fim: disputando processador, ele falha por tempo.
  // Com 8 núcleos ou mais cabem três navegadores juntos; no GitHub (4 núcleos) vai um de cada vez.
  const fila = ETAPAS.map((e, k) => [e, k]).filter(([[nome, , lenta], k]) => !(rapido && lenta && (resultado[k] = { nome, estado: 'não executado' })));
  const navegador = fila.filter(([[, args]]) => /testar-telas|testar-prato|testar-servidor|testar-conversa|testar-jornada|testar-escrita|medir-acesso|atacar/.test(args[0])), juntas = fila.filter((x) => !navegador.includes(x)).reverse();
  const nucleos = availableParallelism(), dividir = (lista, n) => Promise.all(Array.from({ length: Math.max(1, n) }, async () => { while (lista.length) await rodar(...lista.shift()); }));
  await dividir(juntas, Math.min(5, nucleos - 1));
  await dividir(navegador.reverse(), nucleos >= 8 ? 3 : 1);
  console.table(resultado);
  console.log(`Tempo total: ${Math.round((Date.now() - inicioGeral) / 1000)} s`);
  const ruins = resultado.filter(r => r.estado === 'FALHOU' || (process.env.CI && r.estado === 'não executado'));
  console.log(ruins.length ? `${ruins.length} etapa(s) com problema.` : resultado.some(r => r.estado === 'não executado')
    ? 'O que rodou passou. Rode sem --rapido antes de publicar.' : 'Tudo passou.');
  process.exitCode = ruins.length ? 1 : 0;
}
