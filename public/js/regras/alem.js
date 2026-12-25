// Além do tatame: corpo, cabeça, outras lutas e cultura. É apoio: não conta para meta, sequências, revisão ou domínio.
// Fontes dos textos de saúde, regras e história: decisions/2026-12-25.md.

/* ---------- respiração ---------- */
const ciclo = (partes, seg) => { const n = Math.max(1, Math.round(seg / partes.reduce((s, p) => s + p[1], 0))); return Array.from({ length: n }, () => partes.map(([nome, s, tipo]) => ({ nome, seg: s, tipo }))).flat(); };
export const RESPIRACOES = [
  { id: 'suspiro', nome: 'Suspiro duplo', quando: 'Para baixar a ansiedade', como: 'Encha o pulmão pelo nariz, puxe mais um pouquinho e solte bem devagar pela boca.', partes: [['Puxe o ar', 2, 'enche'], ['Mais um pouco', 1, 'enche'], ['Solte devagar', 6, 'solta']] },
  { id: 'longa', nome: 'Saída longa', quando: 'Para dormir ou soltar o corpo depois do treino', como: 'Puxe pelo nariz e solte no dobro do tempo.', partes: [['Puxe o ar', 4, 'enche'], ['Solte devagar', 8, 'solta']] },
  { id: 'quadrada', nome: 'Respiração quadrada', quando: 'Para focar antes do treino ou do exame', como: 'Quatro tempos iguais: puxa, segura, solta, segura.', partes: [['Puxe o ar', 4, 'enche'], ['Segure', 4, 'segura'], ['Solte', 4, 'solta'], ['Segure vazio', 4, 'segura']] },
];
export const fasesRespiracao = (r, minutos) => ciclo(r.partes, minutos * 60);

/* ---------- força em casa ---------- */
export const CIRCUITOS = [
  { id: 'pegada', nome: 'Pegada e puxada', para: 'Segurar a manga até o fim do rola', itens: [
    ['Remada com o kimono', 'Prenda o kimono em algo firme, incline o corpo e puxe o peito até as mãos.'], ['Segurar pendurado', 'Pendure na barra ou no kimono. Sem barra, torça uma toalha com força.'],
    ['Remada sentada com a faixa', 'Faixa nos pés, costas retas, puxe os cotovelos para trás e segure.'], ['Abrir e fechar as mãos', 'Braços à frente, dedos abertos e fechados bem rápido.']] },
  { id: 'quadril', nome: 'Quadril e centro', para: 'Ponte, fuga de quadril e guarda viva', itens: [
    ['Ponte com uma perna', 'Um pé no chão, suba o quadril e troque de lado na metade do tempo.'], ['Prancha lateral', 'Antebraço no chão, corpo reto. Troque de lado na metade.'],
    ['Braço e perna opostos', 'De costas, estenda um braço e a perna contrária sem tirar a lombar do chão.'], ['Tesoura no ar', 'De costas, pernas esticadas e baixas, cruzando uma sobre a outra.']] },
  { id: 'base', nome: 'Pernas e base', para: 'Não cair e levantar com alguém em cima', itens: [
    ['Agachamento', 'Pés na largura dos ombros, desça com o peito alto.'], ['Afundo para trás', 'Um passo atrás, joelho perto do chão, alternando.'],
    ['Levantada técnica', 'Mão e pé contrário no chão, passe a perna por baixo e fique em base.'], ['Cadeira na parede', 'Costas na parede, joelhos dobrados em 90 graus, parado.']] },
  { id: 'ombro', nome: 'Ombro e pescoço', para: 'Aguentar pressão e proteger a gola', itens: [
    ['Flexão', 'Corpo reto. Se pesar, apoie os joelhos.'], ['Prancha com toque no ombro', 'Na posição de flexão, toque um ombro de cada vez sem girar o quadril.'],
    ['Pescoço contra a mão', 'Mão na testa, empurre leve sem mexer a cabeça. Depois, cada lado. Nunca com força total.'], ['Braços em Y', 'De bruços, levante os braços em Y com o polegar para cima.']] },
];
export const RITMOS = [{ id: 'leve', nome: 'Leve', faz: 30, para: 30, voltas: 2 }, { id: 'normal', nome: 'Normal', faz: 40, para: 20, voltas: 3 }, { id: 'forte', nome: 'Forte', faz: 45, para: 15, voltas: 4 }];
export function fasesCircuito(c, ritmo) {
  const r = RITMOS.find((x) => x.id === ritmo) ?? RITMOS[1], fases = [{ nome: 'Prepare-se', seg: 10, tipo: 'preparo', dica: c.itens[0][0] }];
  for (let v = 0; v < r.voltas; v++) c.itens.forEach(([nome, dica], i) => {
    fases.push({ nome, seg: r.faz, tipo: 'faz', dica, volta: `Volta ${v + 1} de ${r.voltas}` });
    const depois = c.itens[(i + 1) % c.itens.length][0], ultimo = v === r.voltas - 1 && i === c.itens.length - 1;
    if (!ultimo) fases.push({ nome: 'Descanse', seg: r.para, tipo: 'descanso', dica: `Depois: ${depois}` });
  });
  return fases;
}

/* ---------- cronômetro do rola ---------- */
export function fasesRola({ rounds, minutos, descanso }) {
  const fases = [{ nome: 'Prepare-se', seg: 10, tipo: 'preparo' }];
  for (let i = 1; i <= rounds; i++) { fases.push({ nome: `Round ${i} de ${rounds}`, seg: minutos * 60, tipo: 'faz' }); if (i < rounds && descanso) fases.push({ nome: 'Descanso', seg: descanso, tipo: 'descanso' }); }
  return fases;
}
export const PONTOS = [['Queda', 2], ['Raspagem', 2], ['Joelho na barriga', 2], ['Passagem', 3], ['Montada', 4], ['Costas', 4]];

/** Em que fase o relógio está depois de tantos milissegundos. */
export function noInstante(fases, ms) {
  let inicio = 0;
  for (let i = 0; i < fases.length; i++) { const dur = fases[i].seg * 1000; if (ms < inicio + dur) return { i, resta: inicio + dur - ms, passou: ms - inicio, inicio }; inicio += dur; }
  return { i: fases.length, resta: 0, passou: 0, inicio };
}

/* ---------- como estou hoje ---------- */
export const PERGUNTAS_CORPO = [
  ['sono', 'Como você dormiu?', ['Mal', 'Mais ou menos', 'Bem']],
  ['energia', 'Como está a energia?', ['Baixa', 'Média', 'Alta']],
  ['dor', 'Alguma dor?', ['Nada', 'Incômodo', 'Dor que atrapalha']],
];
/** Sugestão do dia: dor manda em tudo; depois, a soma de sono e energia. */
export function leituraDoCorpo(d) {
  if (![d?.sono, d?.energia, d?.dor].every(Number.isInteger)) return null;
  if (d.dor === 2) return { tipo: 'parar', titulo: 'Hoje é dia de cuidar', texto: 'Dor que atrapalha não é para testar no rola. Assista à aula, estude aqui e, se for forte, inchar ou não melhorar, procure um profissional de saúde.' };
  const soma = d.sono + d.energia;
  if (soma <= 1 || (d.dor === 1 && soma <= 2)) return { tipo: 'leve', titulo: 'Dia de pegar leve', texto: 'Foque na técnica, escolha parceiros tranquilos e avise que hoje é leve. Dormir cedo rende mais do que um round a mais.' };
  if (soma === 4 && d.dor === 0) return { tipo: 'forte', titulo: 'Dia bom para apertar', texto: 'Corpo descansado: aproveite os rounds para testar o foco de hoje contra resistência.' };
  return { tipo: 'normal', titulo: 'Dia normal', texto: 'Aqueça com calma e siga o plano. Se cansar, troque força por posição.' };
}

/* ---------- hábito da semana ---------- */
export const HABITOS = [
  { id: 'sono', nome: 'Dormir pelo menos 7 horas', porque: 'É o mínimo recomendado para adultos, e quem treina costuma precisar de mais.' },
  { id: 'agua', nome: 'Levar uma garrafa de água', porque: 'Beber ao longo do dia, não só no treino.' },
  { id: 'tela', nome: 'Sem celular na última meia hora', porque: 'Ajuda a desligar a cabeça antes de dormir.' },
  { id: 'andar', nome: 'Caminhar 20 minutos', porque: 'Solta o corpo no dia sem treino.' },
  { id: 'soltar', nome: 'Alongar 5 minutos', porque: 'Quadril e ombro agradecem no dia seguinte.' },
  { id: 'kimono', nome: 'Lavar o kimono no mesmo dia', porque: 'Pano úmido guardado é o caminho mais curto para micose.' },
];

/* ---------- outras lutas ---------- */
export const LUTAS = [
  { id: 'judo', nome: 'Judô', resumo: 'A luta de kimono que decide em pé.', regra: ['Queda limpa de costas acaba a luta (ippon).', 'Segurar as costas do outro no chão por 20 segundos também acaba.', 'Agarrar a perna é punido na regra internacional desde 2013. Confira antes de competir, porque a regra muda.'],
    leva: ['L18', 'D05', 'C06', 'M07'], pega: ['Q05', 'Q08', 'Q17', 'F15'], roube: 'A briga de pegada: no judô ninguém deixa o outro escolher a manga.' },
  { id: 'wrestling', nome: 'Wrestling', resumo: 'Sem kimono, sem finalização e sem descanso.', regra: ['Encostar as duas escápulas do outro no chão acaba a luta.', 'No estilo livre, expor as costas do outro vale 2 pontos.', 'Ficar por baixo de costas é derrota: guarda não existe.'],
    leva: ['Q11', 'S04', 'C14'], pega: ['Q06', 'Q07', 'NE03', 'NE04'], roube: 'Levantar assim que cai. É a base do wrestle-up da guarda sentada.' },
  { id: 'sambo', nome: 'Sambo', resumo: 'Jaqueta, queda e chave de perna.', regra: ['No esportivo, chave de perna vale e estrangulamento não.', 'No de combate valem também estrangulamento, soco e chute.', 'A jaqueta tem alças no ombro, feitas para pegar.'],
    leva: ['G11', 'PE03', 'Q07'], pega: ['PE01', 'PE05', 'PE10'], roube: 'Entrar na perna direto da queda, sem parar na guarda.' },
  { id: 'mma', nome: 'MMA', resumo: 'O chão com socos.', regra: ['Golpe muda tudo: guarda aberta e longe vira alvo.', 'Sem kimono, some a pegada de gola e manga.', 'Levantar vale tanto quanto raspar.'],
    leva: ['F04', 'M03', 'C06', 'S01'], pega: ['G15', 'NE02', 'P01', 'C05'], roube: 'Controlar a postura dele antes de atacar: na guarda, cabeça colada é proteção.' },
  { id: 'grappling', nome: 'Submission sem kimono', resumo: 'O jiu-jitsu que escorrega.', regra: ['Sem pano, o controle vem de punho, nuca, axila e quadril.', 'Alguns eventos só contam pontos na segunda metade da luta.', 'Chave de calcanhar é liberada em vários eventos: treine a defesa primeiro.'],
    leva: ['G07', 'P04', 'L04'], pega: ['NE01', 'NC05', 'PE11', 'NC04'], roube: 'Gancho e corpo colado no lugar da pegada.' },
];

/* ---------- cultura ---------- */
export const HISTORIA = [
  ['1882', 'Jigoro Kano funda o Kodokan e organiza o judô a partir do jujutsu.'],
  ['1914–15', 'Mitsuyo Maeda, aluno do Kodokan e lutador viajante, chega ao Brasil e depois se fixa em Belém.'],
  ['Por volta de 1917', 'Carlos Gracie começa a aprender com Maeda. Outra linha vem de Luiz França, professor de Oswaldo Fadda.'],
  ['1925', 'A família Gracie abre academia no Rio de Janeiro.'],
  ['1951', 'As academias de Fadda e dos Gracie se enfrentam, e a chave de pé vira assunto. Jornais e livros discordam do placar.'],
  ['1993', 'Royce Gracie vence o primeiro UFC e o mundo passa a olhar para o chão.'],
];
export const ETIQUETA = ['Chegue antes, com unhas curtas e kimono limpo.', 'Chinelo fora do tatame, pé descalço só dentro.', 'Atrasou? Espere o professor chamar.', 'Bateu, soltou. Na hora, sem conferir.', 'Com parceiro mais leve ou mais novo, a força é sua responsabilidade.', 'Machucou ou cansou? Diga “hoje é leve” antes de começar.', 'Agradeça o rola. Os dois treinaram.'];
export const HIGIENE = ['Tome banho logo depois do treino, com sabonete.', 'Lave kimono, faixa e rashguard a cada treino e seque por completo.', 'Não divida toalha nem lâmina.', 'Corte ou ralado: limpe e cubra antes de entrar.', 'Mancha redonda, bolha ou ferida que não fecha: não treine e mostre a um profissional de saúde.'];

const P = { o: 'grande', ko: 'pequena', soto: 'por fora', uchi: 'por dentro', gari: 'ceifada', goshi: 'quadril', koshi: 'quadril', guruma: 'roda', hiza: 'joelho', harai: 'varrer', mata: 'coxa', nage: 'arremesso', ura: 'para trás', ashi: 'perna', garami: 'enrolar', ude: 'braço', gatame: 'prender', kata: 'ombro', juji: 'cruz', sankaku: 'triângulo', jime: 'estrangular', hadaka: 'nu', tani: 'vale', otoshi: 'derrubar', kesa: 'faixa de monge' };
/** [nome japonês, como a academia chama]. */
export const NOMES = [['O-soto-gari', 'a queda varrendo a perna por fora'], ['O-uchi-gari', 'a queda por dentro da perna'], ['Ko-uchi-gari', 'a rasteira por dentro, no pé'], ['Uchi-mata', 'a queda com a perna entre as dele'], ['Harai-goshi', 'a queda de quadril varrendo'], ['Koshi-guruma', 'a queda de quadril com o braço no pescoço'], ['Hiza-guruma', 'a queda travando o joelho'], ['Ura-nage', 'o arremesso para trás'],
  ['Tani-otoshi', 'a queda sentando atrás dele'], ['Juji-gatame', 'o armlock'], ['Sankaku-jime', 'o triângulo'], ['Hadaka-jime', 'o mata-leão'], ['Ude-garami', 'a americana e a kimura'], ['Ashi-garami', 'o controle de perna'], ['Kata-gatame', 'o katagatame'], ['Kesa-gatame', 'a gravata de lado no 100 kg']].map(([nome, uso]) => ({ nome, uso, partes: nome.toLowerCase().split('-').map((p) => [p, P[p]]) }));
export const traducao = (n) => n.partes.map((p) => p[1]).join(' + ');
/** Cinco nomes, cada um com quatro traduções diferentes; as erradas são de outros nomes da lista. */
export function rodadaNomes(s) {
  return s.misturar([...NOMES]).slice(0, 5).map((n) => {
    const certa = traducao(n), outras = [...new Set(NOMES.map(traducao))].filter((t) => t !== certa);
    return { ...n, certa, opcoes: s.misturar([certa, ...s.misturar(outras).slice(0, 3)]) };
  });
}

/* ---------- o que fica guardado ---------- */
const DIA = /^\d{4}-\d{2}-\d{2}$/, GUARDAR = 400;
const inteiro = (v) => (Number.isInteger(v) && v >= 0 && v <= 2 ? v : undefined);
const texto = (v) => (typeof v === 'string' ? v : '');
export function normalizarAlem(a) {
  const dias = Object.entries(a?.dias ?? {}).filter(([d, x]) => DIA.test(d) && x && typeof x === 'object').sort(([x], [y]) => x.localeCompare(y)).slice(-GUARDAR).map(([d, x]) => {
    const r = { em: texto(x.em) };
    for (const k of ['sono', 'energia', 'dor']) if (inteiro(x[k]) !== undefined) r[k] = x[k];
    if (HABITOS.some((h) => h.id === x.habito)) r.habito = x.habito;
    return [d, r];
  });
  return {
    dias: Object.fromEntries(dias),
    habito: HABITOS.some((h) => h.id === a?.habito?.id) ? { id: a.habito.id, em: texto(a.habito.em) } : null,
    planos: { lista: (Array.isArray(a?.planos?.lista) ? a.planos.lista : []).filter((p) => texto(p?.se).trim() && texto(p?.entao).trim()).slice(0, 5).map((p) => ({ se: p.se.trim().slice(0, 120), entao: p.entao.trim().slice(0, 120) })), em: texto(a?.planos?.em) },
  };
}
const novo = (a, b) => ((a?.em ?? '') > (b?.em ?? '') ? a : b);
/** Entre aparelhos vale a edição mais recente de cada dia, do hábito e dos planos. */
export function juntarAlem(a, b) {
  const x = normalizarAlem(a), y = normalizarAlem(b), dias = { ...x.dias };
  for (const [d, v] of Object.entries(y.dias)) dias[d] = dias[d] ? novo(dias[d], v) : v;
  return normalizarAlem({ dias, habito: x.habito && y.habito ? novo(x.habito, y.habito) : x.habito ?? y.habito, planos: novo(x.planos, y.planos) });
}
