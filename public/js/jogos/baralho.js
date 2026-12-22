// Baralho de luta: as regras da partida, sem tela. Não há sorte na mão: as cartas ficam todas abertas
// e o que decide é escolher a carta certa para a posição, responder sobre ela e ler o ataque do rival.
import { base, posicao, posicaoDoTexto, tecnica } from '../nucleo/dados.js';
import { diferencaDias, inicioSemana } from '../nucleo/datas.js';
import { sorteador } from '../nucleo/sorteio.js';

export const TAMANHO = 10;
export const MINIMO = 5;
export const RODADAS = 7;
export const FOLEGO = 10;
export const DESCANSO = 3;
/** Cartas que todo mundo tem, para jogar desde o primeiro dia. Servem com e sem kimono. */
export const EMPRESTADAS = ['Q06', 'R03', 'G02', 'P03', 'P06', 'S01', 'S03', 'L03', 'M07', 'C06'];
const CUSTO = { finalizar: 3, derrubar: 2, inverter: 2, passar: 2 };
const TIPOS_PERGUNTA = ['situacao', 'prerequisito', 'continuacao', 'erro'];

export const INICIOS = { 'em-pe': 'Em pé', 'guarda-fechada-por-baixo': 'Fazendo guarda', 'guarda-fechada-por-cima': 'Na guarda dele' };

/** Estilos do chefão. Nenhum é atleta real. `estudo`: três técnicas que ajudam contra ele. */
export const CHEFES = [
  { id: 'pressao', nome: 'O passador de pressão', plano: 'Quer amassar sua meia guarda e parar nos 100 kg.', dica: 'Não aceite ficar de costas no chão: fique de lado e brigue pelo braço por baixo.', inicio: 'meia-guarda-por-baixo', gosta: { passar: 5, controlar: 3, finalizar: 1 }, estudo: ['R17', 'S12', 'S03'] },
  { id: 'guardeiro', nome: 'O guardeiro', plano: 'Puxa você para dentro da guarda e ataca sem parar.', dica: 'Postura primeiro. Passagem com pressa vira raspagem.', inicio: 'guarda-fechada-por-cima', gosta: { inverter: 4, finalizar: 4, controlar: 1 }, estudo: ['P01', 'P06', 'S17'] },
  { id: 'dono-100kg', nome: 'O dono dos 100 kg', plano: 'Já começa por cima e troca de ataque quando você empurra.', dica: 'Monte a moldura antes de fugir o quadril.', inicio: '100kg-por-baixo', gosta: { controlar: 4, finalizar: 4 }, estudo: ['S04', 'S03', 'S23'] },
  { id: 'quedista', nome: 'O quedista', plano: 'Quer decidir em pé e cair por cima.', dica: 'Quadril para trás na entrada dele. Se cair, reponha a guarda.', inicio: 'em-pe', gosta: { derrubar: 6, controlar: 2, passar: 2 }, estudo: ['Q11', 'C14', 'S03'] },
  { id: 'costas', nome: 'O caçador de costas', plano: 'Espera você virar de quatro para pegar as costas.', dica: 'Pescoço protegido antes de qualquer fuga.', inicio: '4-apoios-por-baixo', gosta: { controlar: 5, finalizar: 4 }, estudo: ['S09', 'S08', 'S21'] },
  { id: 'pescoco', nome: 'O caçador de pescoço', plano: 'Todo caminho dele termina em estrangulamento.', dica: 'Queixo baixo e mãos no pescoço antes de pensar em escapar.', inicio: 'em-pe', gosta: { finalizar: 5, derrubar: 3, controlar: 2, passar: 2 }, nomes: /estrang|triang|guilhotina|mata-le|katagat|ezequiel|gola/, estudo: ['S20', 'S21', 'S17'] },
];
const LIVRE = { id: 'livre', nome: 'Parceiro de treino', gosta: { derrubar: 3, inverter: 3, passar: 3, controlar: 2, finalizar: 3 } };

/** O chefão muda toda segunda. A luta abre na sexta e vai até domingo. */
export function chefeDaSemana(data) {
  const segunda = inicioSemana(data);
  const semana = Math.floor(diferencaDias('2025-01-06', segunda) / 7);
  const n = CHEFES.length;
  return { semana: segunda, chefe: CHEFES[((semana % n) + n) % n], aberto: diferencaDias(segunda, data) >= 4 };
}

const inicioDe = (t) => posicaoDoTexto(t.posicao_partida);
const chegadaDe = (t) => posicaoDoTexto(t.posicao_chegada);
/** Exercício individual e defesa pessoal ficam fora: não são momentos de uma luta. */
export const podeSerCarta = (t) => { const p = t && inicioDe(t); return !!p && !p.especial && p.id !== 'em-pe-agarrado'; };

/** Defesa e resposta a um golpe: não se jogam do nada, só na hora em que o golpe vem. */
export const ehResposta = (t) => /^(defesa|reten[cç][aã]o|manter|sprawl)\b|\b(contra|ap[oó]s|quando|a partir d[ao]|defendid[ao]|empilhando)\b/i.test(t.nome);
/** Das suas cartas, só vira reação a que a base liga a um golpe; as outras se jogam na sua vez. */
let ligadas = null, ligadasDe = null;
export function ehDefesa(t) {
  if (ligadasDe !== base.tecnicas) {
    ligadasDe = base.tecnicas;
    ligadas = new Set(base.tecnicas.flatMap((x) => (x.ligacoes ?? []).filter((l) => l.tipo === 'defesa').map((l) => l.id)));
  }
  return ehResposta(t) && ligadas.has(t.id);
}

/** Força 1 (aprovada), 2 (já passou por revisão) ou 3 (dominada). Com a revisão vencida, a carta fica cansada. */
export function carta(id, progresso = {}, vencidas = []) {
  const p = progresso[id];
  const aprovada = (p?.aprovacoes ?? 0) > 0;
  return { id, forca: p?.dominada ? 3 : aprovada && (p.revisao?.etapa ?? 0) > 1 ? 2 : 1, cansada: vencidas.includes(id), emprestada: !aprovada };
}

/** Cartas liberadas: as aprovadas no quiz e as emprestadas. */
export const liberadas = (progresso = {}, serve = () => true) => base.tecnicas.filter((t) => podeSerCarta(t) && serve(t) &&
  ((progresso[t.id]?.aprovacoes ?? 0) > 0 || EMPRESTADAS.includes(t.id)));

/** Baralho automático: as cartas mais fortes, cobrindo posições diferentes antes de repetir. */
export function montarSozinho(cartas) {
  const ordem = [...cartas].sort((a, b) => Number(a.cansada) - Number(b.cansada) || b.forca - a.forca || Number(a.emprestada) - Number(b.emprestada));
  const ids = [], vistas = new Map();
  for (let limite = 1; ids.length < TAMANHO && limite <= TAMANHO; limite++) {
    for (const c of ordem) {
      const pos = inicioDe(tecnica(c.id)).id;
      if (ids.length >= TAMANHO || ids.includes(c.id) || (vistas.get(pos) ?? 0) >= limite) continue;
      ids.push(c.id);
      vistas.set(pos, (vistas.get(pos) ?? 0) + 1);
    }
  }
  return ids;
}

export const custo = (t, c) => (CUSTO[t.objetivo_tipo] ?? 1) + (c?.cansada ? 1 : 0);

/**
 * Pontos pela regra da IBJJF: queda e raspagem 2, passagem 3, joelho na barriga 2, montada e costas 4.
 * Virar quem está montado ou nos 100 kg não é raspagem: não pontua.
 */
export function pontosDe(t) {
  const de = inicioDe(t), para = chegadaDe(t);
  let n = 0;
  if (t.objetivo_tipo === 'derrubar' && para?.id !== 'em-pe') n += 2;
  if (t.objetivo_tipo === 'inverter' && de?.faixa_mapa === 'guarda' && para?.lado === 'por-cima') n += 2;
  if (t.objetivo_tipo === 'passar' && para?.faixa_mapa === 'controle') n += 3;
  if (para && para.id !== de?.id) n += { 'montada-por-cima': 4, 'costas-atacando': 4, 'joelho-na-barriga-por-cima': 2 }[para.id] ?? 0;
  return n;
}

export function novaPartida({ cartas, chefe = null, inicio = 'em-pe', semente = Date.now(), serve = () => true }) {
  return {
    cartas: cartas.map((c) => ({ ...c, usada: false })), rival: chefe ?? LIVRE, serve, s: sorteador(semente),
    pos: chefe?.inicio ?? inicio, rodada: 1, eu: { folego: FOLEGO, pontos: 0 }, ele: { folego: chefe ? FOLEGO + 2 : FOLEGO, pontos: 0, forca: chefe ? 3 : 2 },
    usadasRival: [], erros: [], semCarta: [], acertos: 0, decisoes: 0, fim: null,
  };
}

/** De que tipo de carta a posição mais precisa, para a carta emprestada fazer sentido. */
const AJUDA = { guarda: ['inverter', 'proteger', 'controlar'], passagem: ['passar', 'controlar', 'proteger'], 'em-pe': ['derrubar', 'proteger'], costas: ['controlar', 'finalizar'], cima: ['controlar', 'finalizar'], baixo: ['sair', 'inverter', 'proteger'] };

/** O que dá para jogar agora. Sem carta para a posição, o parceiro empresta uma básica. */
export function jogadas(p) {
  const minhas = p.cartas.filter((c) => !c.usada && inicioDe(tecnica(c.id)).id === p.pos && !ehDefesa(tecnica(c.id)));
  let lista = minhas;
  if (!minhas.length) {
    const aqui = posicao(p.pos);
    const ordem = AJUDA[aqui.lado === 'por-baixo' && aqui.faixa_mapa !== 'guarda' ? 'baixo' : aqui.faixa_mapa === 'controle' ? 'cima' : aqui.faixa_mapa] ?? [];
    const peso = (t) => { const i = ordem.indexOf(t.objetivo_tipo); return i < 0 ? 9 : i; };
    const daqui = base.tecnicas.filter((x) => podeSerCarta(x) && !ehResposta(x) && p.serve(x) && inicioDe(x).id === p.pos);
    const novas = daqui.filter((x) => !p.cartas.some((c) => c.id === x.id && c.usada));
    // Acabaram as novas: repete uma já usada, para ninguém ficar preso numa posição.
    const t = (novas.length ? novas : daqui).sort((a, b) => Number(b.obrigatoria) - Number(a.obrigatoria) || peso(a) - peso(b) || a.nivel - b.nivel || a.id.localeCompare(b.id))[0];
    lista = t ? [{ id: t.id, forca: 1, cansada: false, emprestada: true, avulsa: true }] : [];
  }
  return lista.map((c) => { const t = tecnica(c.id); return { ...c, t, custo: custo(t, c), pode: p.eu.folego > custo(t, c) }; });
}

/** Carta de defesa do baralho que a base liga a este golpe: a última chance de quem não leu o ataque. */
export const socorro = (p, ataque) => {
  const defesas = new Set((ataque.t.ligacoes ?? []).filter((l) => l.tipo === 'defesa').map((l) => l.id));
  const c = p.cartas.find((x) => !x.usada && defesas.has(x.id) && p.eu.folego > custo(tecnica(x.id), x));
  return c ? { ...c, t: tecnica(c.id), custo: custo(tecnica(c.id), c) } : null;
};

/** Pergunta da carta: sempre sobre a técnica jogada e sem depender de vídeo. */
export function perguntaDaCarta(p, t) {
  const servem = (t.perguntas ?? []).filter((q) => TIPOS_PERGUNTA.includes(q.tipo) && !q.youtube_id && q.alternativas?.length === 4 && q.explicacoes?.length === 4);
  const q = p.s.um(servem);
  return q ? { q, ordem: p.s.misturar([0, 1, 2, 3]) } : null;
}

const tetoDele = (p) => (p.rival.id === 'livre' ? FOLEGO : FOLEGO + 2);
const limitar = (n, max) => Math.max(0, Math.min(max, n));

/** Aplica uma técnica que deu certo. `quem` age, `outro` sofre; devolve o texto do que aconteceu. */
function aplicar(p, t, quem, outro, forca) {
  const meu = quem === p.eu;
  const r = { pontos: 0, dano: 0, ganho: 0, finalizou: false };
  if (t.objetivo_tipo === 'finalizar') r.dano = 3 + forca;
  else if (['proteger', 'sair'].includes(t.objetivo_tipo)) r.ganho = forca;
  else r.dano = t.objetivo_tipo === 'controlar' ? forca : 1;
  if (t.objetivo_tipo !== 'finalizar') {
    r.pontos = pontosDe(t);
    const para = chegadaDe(t);
    const nova = meu ? para?.id : para?.par;
    if (nova && !para.especial) p.pos = nova;
  }
  quem.pontos += r.pontos;
  quem.folego = limitar(quem.folego + r.ganho, meu ? FOLEGO : tetoDele(p));
  outro.folego = limitar(outro.folego - r.dano, FOLEGO + 2);
  // Só finalização encerra: nos outros golpes sobra pelo menos 1 de fôlego.
  if (t.objetivo_tipo === 'finalizar') r.finalizou = outro.folego === 0;
  else outro.folego = Math.max(1, outro.folego);
  if (r.finalizou) p.fim = { venceu: meu, motivo: 'finalizacao', tecnicaId: t.id };
  return r;
}

export function jogar(p, id, acertou) {
  const j = jogadas(p).find((x) => x.id === id);
  if (p.fim || !j?.pode) throw Error('Jogada inválida.');
  const c = p.cartas.find((x) => x.id === id && (!x.usada || j.avulsa));
  if (c) c.usada = true;
  else {
    p.cartas.push({ id, forca: 1, cansada: false, emprestada: true, avulsa: true, usada: true });
    if (!p.semCarta.includes(p.pos)) p.semCarta.push(p.pos);
  }
  p.eu.folego -= j.custo;
  p.decisoes++;
  if (acertou) { p.acertos++; return aplicar(p, j.t, p.eu, p.ele, j.forca); }
  if (!p.erros.includes(id)) p.erros.push(id);
  p.ele.folego = limitar(p.ele.folego + 1, tetoDele(p)); // você gastou e ele descansou
  return null;
}

export function respirar(p) {
  if (p.fim) throw Error('Partida encerrada.');
  p.eu.folego = limitar(p.eu.folego + DESCANSO, FOLEGO);
}

const palavras = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
/** Controle e costas formam uma zona só: poucas técnicas partem de cada posição ali. */
const zona = (x) => (x?.faixa_mapa === 'costas' ? 'controle' : x?.faixa_mapa);
/** O começo do golpe, sem o último passo e sem as frases que trazem o nome dele. */
const primeiros = (t) => { const nome = new Set(palavras(t.nome)); return t.passos.slice(0, -1).filter((x) => !palavras(x).some((w) => nome.has(w))).slice(0, 3); };
const legivel = (t) => primeiros(t).length >= 2;
const parecidas = (a, b) => {
  const x = new Set(a.passos.flatMap(palavras)), y = new Set(b.passos.flatMap(palavras));
  return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size)) > .34;
};

/** Vez do rival: escolhe pelo estilo dele e pela posição. Devolve null quando ele só respira. */
export function ataqueDoRival(p) {
  const deLa = posicao(p.pos)?.par;
  const aqui = posicao(deLa);
  const servem = base.tecnicas.filter((t) => podeSerCarta(t) && !ehResposta(t) && p.serve(t) && t.nivel <= 3);
  const todas = servem.filter((t) => inicioDe(t).id === deLa);
  // Poucas técnicas partem dali: as iscas vêm de posições vizinhas, do mesmo lado da luta.
  const vizinhas = servem.filter((t) => { const x = inicioDe(t); return x.id !== deLa && x.lado === aqui?.lado && zona(x) === zona(aqui); });
  const iscasDe = (t) => { const serve = (x) => x !== t && !parecidas(x, t); return [...p.s.misturar(todas.filter(serve)), ...p.s.misturar(vizinhas.filter(serve))].slice(0, 2); };
  const pesar = (t) => {
    let n = p.rival.gosta[t.objetivo_tipo] ?? .5;
    if (p.rival.nomes && t.objetivo_tipo === 'finalizar') n *= p.rival.nomes.test(palavras(t.nome).join(' ')) ? 3 : .3;
    if (p.rival.id === 'costas' && chegadaDe(t)?.id === 'costas-atacando') n *= 3;
    // Com você inteiro, ele prefere melhorar a posição; com você cansado, vai para a finalização.
    if (t.objetivo_tipo === 'finalizar') n *= p.eu.folego <= 3 + p.ele.forca ? 3 : .5;
    if (chegadaDe(t)?.id === deLa) n *= .5;
    return n;
  };
  const opcoes = todas.filter((t) => legivel(t) && !p.usadasRival.includes(t.id) && p.ele.folego > custo(t))
    .map((t) => ({ t, iscas: iscasDe(t) })).filter((x) => x.iscas.length === 2);
  if (!opcoes.length) { p.ele.folego = limitar(p.ele.folego + DESCANSO, tetoDele(p)); return null; }
  let alvo = p.s.acaso() * opcoes.reduce((n, x) => n + pesar(x.t), 0);
  const { t, iscas } = opcoes.find((x) => (alvo -= pesar(x.t)) <= 0) ?? opcoes.at(-1);
  return { t, sinais: primeiros(t), opcoes: p.s.misturar([t, ...iscas]) };
}

/** Você leu o ataque? Se leu, ele gasta à toa. Se não, o golpe entra, a menos que a carta de defesa (`salvou`) segure. */
export function defender(p, ataque, escolhida, salvou = null) {
  if (p.fim) throw Error('Partida encerrada.');
  const carta = salvou === null ? null : socorro(p, ataque);
  if (carta) {
    p.cartas.find((x) => x.id === carta.id).usada = true;
    p.eu.folego -= carta.custo;
    p.decisoes++;
    if (salvou) p.acertos++;
    else if (!p.erros.includes(carta.id)) p.erros.push(carta.id);
  }
  p.usadasRival.push(ataque.t.id);
  p.decisoes++;
  const acertou = escolhida === ataque.t.id;
  p.ele.folego = Math.max(1, p.ele.folego - custo(ataque.t) - (acertou ? 1 : 0));
  if (acertou) { p.acertos++; return { acertou, efeito: null }; }
  if (!p.erros.includes(ataque.t.id)) p.erros.push(ataque.t.id);
  if (carta && salvou) return { acertou, salvou: true, efeito: null };
  return { acertou, efeito: aplicar(p, ataque.t, p.ele, p.eu, p.ele.forca) };
}

/** Fecha a rodada. No fim valem os pontos; no empate, quem tem mais fôlego. */
export function virarRodada(p) {
  if (p.fim) return p.fim;
  if (p.rodada < RODADAS) { p.rodada++; return null; }
  const pontos = p.eu.pontos - p.ele.pontos, folego = p.eu.folego - p.ele.folego;
  p.fim = pontos ? { venceu: pontos > 0, motivo: 'pontos' } : { venceu: folego > 0, motivo: 'folego' };
  return p.fim;
}

export const resumo = (p, semana = null) => ({ rival: p.rival.id, ...(semana ? { semana } : {}), venceu: p.fim.venceu, motivo: p.fim.motivo,
  pontos: [p.eu.pontos, p.ele.pontos], acertos: p.acertos, decisoes: p.decisoes, erros: p.erros.slice(0, 8) });
