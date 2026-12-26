// --ajustar procura uma vista livre. Sem argumentos testa os pixels da vista publicada.
import { readFileSync, writeFileSync } from 'node:fs';
import { compactar, expandir } from '../../public/js/jogos/acervo.js';
import { detalhe } from '../../public/js/jogos/detalhe.js';
import { posesMontadas, sequencias } from './montar.mjs';

const arquivo = new URL('../../data/boneco/focos.json', import.meta.url);
const acervo = JSON.parse(readFileSync(new URL('../../data/boneco/acervo.json', import.meta.url)));
// O editor guarda ângulos mais precisos do que a ficha baixada pelo celular.
const legado = Object.fromEntries(Object.entries(acervo.poses).map(([id,p])=>[id,expandir(compactar(p))]));
const dados = JSON.parse(readFileSync(arquivo)), poses = {...legado,...posesMontadas()};
const ajustar = process.argv.includes('--ajustar');
function cobertura(pose, foco, w = 420, h = 280) {
  const { pixels, raio, ids } = detalhe(pose, foco, w, h);
  const r = raio * 0.65;
  let total = 0, livres = 0;
  for (let y = Math.floor(-r); y <= r; y++) for (let x = Math.floor(-r); x <= r; x++) {
    if (Math.hypot(x + 0.5, y + 0.5) > r) continue;
    total++;
    if (ids.has(pixels.dono[(h / 2 + y) * w + w / 2 + x] - 1)) livres++;
  }
  return livres / total;
}
function escolher(pose, [titulo, alvo], [g, a]) {
  let melhor = -1, vista;
  // Prefere manter a orientação da vista geral quando há empate.
  for (const altura of new Set([a, 5, 25, 45, 65, 85])) {
    for (let d = -180; d < 180; d += 15) {
      const candidato = [titulo, alvo, g + d, altura];
      const nota = cobertura(pose, candidato, 64, 64) - (Math.abs(d) + Math.abs(a - altura)) / 5000;
      if (nota > melhor) { melhor = nota; vista = candidato; }
      if (nota === 1 && cobertura(pose, candidato) === 1) return candidato;
    }
  }
  if (cobertura(pose, vista) < 1) vista.push(true);
  return vista;
}
let n = 0, cortes = 0;
const lista = [...acervo.sequencias, ...sequencias()];
for (const [id, focos] of Object.entries(dados)) {
  const seq = lista.find(s => s.tecnica_id === id);
  const quadros = [...seq.quadros, ...seq.erro.quadros];
  if (quadros.length !== focos.length) throw Error('Faltam detalhes em ' + id);
  quadros.forEach(({ pose }, i) => {
    if (ajustar && (!process.argv.includes('--novos') || focos[i].length < 4)) focos[i] = escolher(poses[pose], focos[i], seq.camera ?? [-26,22]);
    const f = focos[i];
    if (!f[0] || !f.slice(2, 4).every(Number.isFinite) || f.length < 4 || cobertura(poses[pose], f) !== 1)
      throw Error('Detalhe encoberto ou incompleto em ' + pose);
    n++;
    if (f[4]) { cortes++; console.log('Transparência em', pose, f[1]); }
  });
}
if (ajustar) writeFileSync(arquivo, '{\n' + Object.entries(dados).map(([id, fs]) =>
  '  "' + id + '": [\n    ' + fs.map(x => JSON.stringify(x)).join(',\n    ') + '\n  ]').join(',\n') + '\n}\n');
console.log(Object.keys(dados).length, 'técnicas,', n, 'centros visíveis,', cortes, 'com transparência.');
