// Congela e conserta: uma pose certa, uma parte do aluno fora do lugar e a tolerância para acertar.
// A pose errada nasce da certa: assim só uma coisa muda e nenhuma pose precisa ser mantida em dobro.
import { colocar, esqueleto, projetar, projetarCima } from './boneco.js';
import { sorteador } from '../nucleo/sorteio.js';

export const TOLERANCIA = 30, TENTATIVAS = 3, RODADA = 5;
export const PONTOS = { quadril: 'Quadril', mao_e: 'Mão', mao_d: 'Mão', cotovelo_e: 'Cotovelo', cotovelo_d: 'Cotovelo', joelho_e: 'Joelho', joelho_d: 'Joelho', pe_e: 'Pé', pe_d: 'Pé' };
export const RESULTADOS = ['viu', 'tentou', 'direto'];

const PISO = 14;
const partir = (ponto) => {
  const [nome, lado] = ponto.split('_');
  const braco = nome === 'mao' || nome === 'cotovelo';
  return { membro: (braco ? 'braco_' : 'perna_') + lado, meio: nome === 'cotovelo' || nome === 'joelho', braco };
};
const membro = (pose, nome) => esqueleto(pose).membros.find((m) => m.id === 'voce.' + nome).pontos;

/** Onde está o ponto do aluno, no espaço. */
export function lugar(pose, ponto) {
  if (ponto === 'quadril') return pose.voce.quadril;
  const { membro: m, meio } = partir(ponto);
  return membro(pose, m)[meio ? 1 : 2];
}

/** Só as duas medidas que a vista mostra: altura de lado, profundidade de cima. */
export const naVista = (p, vista) => [p[0], vista === 'cima' ? p[2] : p[1]];
export const projecao = (vista) => (vista === 'cima' ? projetarCima : projetar);
export function desprojetar([x, y], vista, atual) {
  if (vista === 'cima') return [(x - 308) / 1.12, (y - 240) / 1.12];
  const h = (x - 308 - atual[2] * 0.2066) / 1.1719;
  return [h, (338 - h * 0.0618 + atual[2] * 0.3505 - y) / 1.1355];
}

/** O quadril gira em volta do ombro; mãos e pés ficam apoiados onde estavam. */
function moverQuadril(pose, vista, alvo) {
  const nova = structuredClone(pose), c = nova.voce, a = c.angulos;
  const { ombro } = esqueleto(pose).azul;
  const h = vista === 'cima' ? [alvo[0], c.quadril[1], alvo[1]] : [alvo[0], Math.max(35, alvo[1]), c.quadril[2]];
  const d = ombro.map((v, i) => v - h[i]), tamanho = Math.hypot(...d);
  if (tamanho < 1) return nova;
  const u = d.map((v) => v / tamanho);
  const rad = Math.PI / 180, sinal = Math.cos(a.tronco * rad) < 0 ? -1 : 1;
  const plano = Math.hypot(u[0], u[2]);
  a.rumo = Math.atan2(u[2] * sinal, u[0] * sinal) / rad;
  if (Math.abs(a.rumo) > 100) return nova; // passou do ombro: a pose viraria do avesso
  a.tronco = Math.atan2(u[1], plano * sinal) / rad;
  c.quadril = ombro.map((v, i) => v - u[i] * 130);
  c.quadril[1] = Math.max(35, c.quadril[1]);
  for (const m of ['braco_e', 'braco_d', 'perna_e', 'perna_d']) colocar(nova, 'voce', m, ...membro(pose, m).slice(1));
  return nova;
}

/** Devolve outra pose com o ponto levado até o alvo, no plano da vista. O tamanho dos ossos não muda. */
export function mover(pose, ponto, vista, alvo) {
  if (ponto === 'quadril') return moverQuadril(pose, vista, alvo);
  const nova = structuredClone(pose), { membro: m, meio, braco } = partir(ponto);
  const [r, j, f] = membro(pose, m), i = vista === 'cima' ? 2 : 1, k = 3 - i;
  if (!meio) {
    const fim = [...f]; fim[0] = alvo[0]; fim[i] = alvo[1];
    if (i === 1) fim[1] = Math.max(PISO, fim[1]);
    colocar(nova, 'voce', m, j.map((v, n) => v + fim[n] - f[n]), fim);
    return nova;
  }
  // Cotovelo ou joelho: fica na esfera do osso e o que falta vira profundidade (ou altura, de cima).
  const osso = braco ? 68 : 92;
  let dx = alvo[0] - r[0], dv = (i === 1 ? Math.max(PISO + 6, alvo[1]) : alvo[1]) - r[i];
  const longe = Math.hypot(dx, dv);
  if (longe > osso) { dx *= osso / longe; dv *= osso / longe; }
  const novo = [0, 0, 0];
  novo[0] = r[0] + dx; novo[i] = r[i] + dv;
  novo[k] = r[k] + (j[k] < r[k] ? -1 : 1) * Math.sqrt(Math.max(0, osso * osso - dx * dx - dv * dv));
  const fim = f.map((v, n) => v + novo[n] - j[n]);
  fim[1] = Math.max(PISO, fim[1]);
  colocar(nova, 'voce', m, novo, fim);
  return nova;
}

export const poseErrada = (x, poses) => mover(poses[x.pose], x.errado.ponto, x.vista, x.errado.em);
export function distancia(pose, x, poses) {
  const a = naVista(lugar(pose, x.errado.ponto), x.vista), b = naVista(lugar(poses[x.pose], x.errado.ponto), x.vista);
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** Resposta do aluno: a parte mexida e a pose como ficou. */
export function conferir(pose, x, poses, ponto) {
  if (!ponto) return { tipo: 'nada' };
  if (ponto !== x.errado.ponto) return { tipo: 'outra' };
  if (distancia(pose, x, poses) <= TOLERANCIA) return { tipo: 'certo' };
  const p = projecao(x.vista), a = p(lugar(pose, ponto)), b = p(lugar(poses[x.pose], ponto));
  const dx = b[0] - a[0], dy = b[1] - a[1], rumo = [];
  if (Math.abs(dx) > 18) rumo.push(dx < 0 ? 'para a esquerda' : 'para a direita');
  if (Math.abs(dy) > 18) rumo.push(dy < 0 ? 'para cima' : 'para baixo');
  return { tipo: 'perto', rumo: rumo.join(' e ') };
}

/** Primeiro o que nunca foi feito, depois o que deu mais trabalho e, por fim, o mais antigo. */
export function montarRodada(consertos, feitos, chave, tecnicaId = '') {
  const lista = sorteador(chave).misturar(consertos.filter((x) => !tecnicaId || x.tecnica_id === tecnicaId));
  const peso = (x) => RESULTADOS.indexOf(feitos[x.id]?.resultado);
  return lista.sort((a, b) => peso(a) - peso(b) || (feitos[a.id]?.em ?? '').localeCompare(feitos[b.id]?.em ?? '')).slice(0, RODADA);
}

/** Validação do gerador: exercício impossível, óbvio demais ou ambíguo não vai para o app. */
export function validarConsertos(lista, banco, tecnicas) {
  const exigir = (ok, texto) => { if (!ok) throw Error('Conserto · ' + texto); };
  exigir(Array.isArray(lista), 'formato inválido');
  const ids = new Set();
  for (const x of lista) {
    exigir(/^[a-z0-9-]{3,40}$/.test(x?.id) && !ids.has(x.id), `id inválido ou repetido: ${x?.id}`);
    ids.add(x.id);
    const t = tecnicas.find((y) => y.id === x.tecnica_id), s = banco.sequencias.find((y) => y.tecnica_id === x.tecnica_id);
    exigir(t && s, x.id + ' · técnica sem boneco');
    exigir(s.quadros.some((q) => q.pose === x.pose && q.passo === x.passo), x.id + ' · pose fora do passo');
    exigir(['lado', 'cima'].includes(x.vista), x.id + ' · vista inválida');
    exigir(Array.isArray(x.pontos) && x.pontos.length >= 3 && x.pontos.every((p) => PONTOS[p]) && new Set(x.pontos).size === x.pontos.length, x.id + ' · pontos inválidos');
    exigir(x.pontos.includes(x.errado?.ponto) && Array.isArray(x.errado.em) && x.errado.em.length === 2 && x.errado.em.every(Number.isFinite), x.id + ' · erro inválido');
    exigir(typeof x.porque === 'string' && x.porque.length >= 20 && x.porque.length <= 200, x.id + ' · explicação inválida');
    const errada = poseErrada(x, banco.poses);
    exigir(distancia(errada, x, banco.poses) >= TOLERANCIA * 2, x.id + ' · o erro está perto demais do certo');
    const alvos = x.pontos.map((p) => projecao(x.vista)(lugar(errada, p)));
    exigir(alvos.every(([a, b], i) => a > 15 && a < 625 && b > 15 && b < 389 && alvos.slice(i + 1).every(([c, d]) => Math.hypot(a - c, b - d) >= 44)), x.id + ' · pontos encostados ou fora do quadro');
  }
  return lista;
}
