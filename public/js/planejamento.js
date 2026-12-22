// Agenda de estudo local. Não cria treinos nem altera o roteiro oficial do exame.
import { deChave, diferencaDias, inicioSemana, somarDias } from './datas.js';
import { FAIXAS, finalizacoesSofridas } from './rolas.js';
import { serveNoFoco } from './dados.js';
import { focoDoDia } from './foco.js';
import { orientarAluno } from './treinador.js';

export const metas = { semana:'Rotina de estudo', exame:'Exame de faixa', campeonato:'Campeonato' };
export const chavePlano = uid => 'tatame.agenda.v1.' + (uid ? 'conta.' + uid : 'visitante');

export function preferencias(p, estado) {
  const faixa = Object.hasOwn(FAIXAS,p?.faixa) ? p.faixa : estado.perfil?.faixa;
  const foco = ['todas','gi','nogi'].includes(p?.foco) ? p.foco : estado.config?.foco;
  const dias = Array.isArray(p?.dias) ? [...new Set(p.dias.filter(d => Number.isInteger(d) && d >= 0 && d < 7))] : [];
  return {
    meta: Object.hasOwn(metas,p?.meta) && typeof p.meta === 'string' ? p.meta : 'semana',
    data: typeof p?.data === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.data) && somarDias(p.data,0) === p.data ? p.data : '',
    faixa: typeof faixa === 'string' && Object.hasOwn(FAIXAS,faixa) ? faixa : 'branca',
    foco: ['gi','nogi'].includes(foco) ? foco : 'todas',
    dias: dias.length ? dias : [1,3,5],
  };
}

function etapa(meta, faltam) {
  if (meta === 'semana') return 'Prática da semana';
  if (faltam === 0) return metas[meta];
  if (faltam <= 7) return 'Revisão final';
  if (meta === 'exame') return faltam > 14 ? 'Cobrir o roteiro' : 'Revisar obrigatórias';
  return faltam > 21 ? 'Fundamentos' : faltam > 14 ? 'Reação e defesa' : 'Ensaio de decisões';
}

export function agendaSemanal(estado, tecnicas, hoje, preferenciasSalvas) {
  const p = preferencias(preferenciasSalvas, estado);
  const evento = p.meta !== 'semana';
  const prazo = evento && p.data ? diferencaDias(hoje,p.data) : 6;
  if (evento && (!p.data || prazo < 0 || prazo > 366))
    return {erro:'Escolha uma data de hoje até os próximos 366 dias.', semanas:[]};

  const candidatas = tecnicas.filter(t => serveNoFoco(t,p.foco) && (p.meta !== 'exame' || t.bloco <= 10));
  const indice = new Map(candidatas.map(t => [t.id,t]));
  const progresso = t => estado.progresso?.[t.id] ?? {};
  const conhecidas = t => !!(progresso(t).tentativas || progresso(t).dominada);
  const perfil = {...estado, config:{...estado.config,foco:p.foco}};
  const prioridades = orientarAluno(perfil,tecnicas,hoje,Infinity).sugestoes.filter(s => s.tipo !== 'orientacao');
  const prioridade = new Map(prioridades.map((s,i) => [s.id,i]));
  const nivel = Object.keys(FAIXAS).indexOf(p.faixa)+1;
  const obrigatorias = candidatas.filter(t => t.obrigatoria);
  const faltantes = obrigatorias.filter(t => !progresso(t).dominada);
  const semanas = [];
  const vistos = new Map();
  const foco = focoDoDia(estado,tecnicas,hoje);
  for (let i = 0; i <= prazo; i++) {
    const data = somarDias(hoje,i), faltam = prazo-i;
    const fase = etapa(p.meta,faltam);
    if (i%7 === 0) semanas.push({inicio:data,dias:[]});
    const dia = {data,fase};
    semanas.at(-1).dias.push(dia);
    if (evento && faltam === 0) { dia.tipo = 'evento'; continue; }
    if (estado.pausas?.[inicioSemana(data)]?.ativa) { dia.tipo = 'pausa'; continue; }
    if (!p.dias.includes(deChave(data).getDay())) { dia.tipo = 'livre'; continue; }

    const escolhido = estado.planos?.[data]?.tecnicaId;
    const fixo = escolhido || (i === 0 && foco?.id);
    if (fixo && (!indice.has(fixo) || (!escolhido && foco.tipo === 'orientacao'))) {
      dia.tipo = 'hoje';
      dia.acao = escolhido ? 'Dia reservado no seu plano original.' : 'Consulte a orientação em Hoje.';
      continue;
    }
    // Dentro de cada etapa, preferir material ainda não alocado e alternar as revisões.
    const final = evento && faltam <= 7;
    const base = final ? candidatas.filter(conhecidas) : candidatas;
    const peso = t => {
      const revisao = progresso(t).revisao?.proxima;
      if (p.meta === 'exame' && t.obrigatoria && !progresso(t).dominada) return 0;
      if (revisao && revisao <= data && !progresso(t).dominada) return 1;
      if (prioridade.has(t.id)) return 2;
      if (p.meta === 'campeonato' && faltam <= 14 && conhecidas(t)) return 3;
      if (p.meta === 'campeonato' && faltam <= 21 && ['sair','proteger'].includes(t.objetivo_tipo)) return 4;
      if (p.meta === 'exame' && t.obrigatoria) return 5;
      return progresso(t).dominada ? 7 : 6;
    };
    const t = indice.get(fixo) ?? [...base].sort((a,b) =>
      (vistos.get(a.id) ?? -1) - (vistos.get(b.id) ?? -1) ||
      peso(a) - peso(b) || (prioridade.get(a.id) ?? 999) - (prioridade.get(b.id) ?? 999) ||
      Math.abs(a.nivel-nivel) - Math.abs(b.nivel-nivel))[0];
    if (!t) { dia.tipo='livre'; dia.acao='Sem ficha compatível nesta etapa.'; continue; }
    vistos.set(t.id,i);
    dia.tecnica = t;
    dia.tipo = fixo ? 'Seu foco' : p.meta === 'exame' && t.obrigatoria ? 'Obrigatória' :
      final ? 'Revisão' : prioridade.has(t.id) ? 'Do seu histórico' : 'Estudo';
    dia.acao = p.meta === 'campeonato' ? (final ? 'Recorde a primeira ação antes de rever a ficha.' :
      'Escolha uma reação no laboratório e explique a decisão.') :
      p.meta === 'exame' ? 'Tente acertar 4 de 5 e confira os detalhes.' :
        prioridades.find(s => s.id === t.id)?.acao ?? 'Revise o erro comum e faça o quiz.';
    dia.destino = (p.meta === 'campeonato' && !final ? '#/laboratorio/' : '#/tecnica/') + t.id;
  }
  return {semanas,prazo,obrigatorias:obrigatorias.length,faltantes:faltantes.length};
}

// A zona representa o alvo usual da técnica identificada, não uma lesão.
// Não inferir o alvo de sequências com mais de uma finalização possível.
const zonas = {
  Pescoço:'G01 G05 G07 G08 G10 G12 G17 G19 G25 L04 L05 L06 L07 L08 L09 L10 L12 L13 L14 L16 M05 M08 M09 M12 M14 C06 C07 C08 Q12 CA02 CA07 FA01 FA02 FA03 FA04 FA05 FA06 FA07 FA08 FA09 NC05 NC06 NC07 NC08 NC09 NC10',
  Ombro:'G04 G06 G14 G22 L01 L02 M06 CA05 FA10 FA11 FA13',
  Braço:'R16 G02 G03 G13 G18 G20 G21 G24 L03 L15 L17 M07 M13 C09',
  Punho:'G09 FA12',
  'Joelho e perna':'PE03 PE05 PE06 PE07',
  'Pé e tornozelo':'G11 PE02 PE04 PE09',
};
const zonaDe = new Map(Object.entries(zonas).flatMap(([nome,ids]) => ids.split(' ').map(id => [id,nome])));

export function mapaVulneravel(treinos, tecnicas, hoje) {
  const inicio = somarDias(hoje,-29);
  const indice = new Map(tecnicas.filter(t => t.objetivo_tipo === 'finalizar').map(t => [t.id,t]));
  const grupos = new Map(Object.keys(zonas).map(nome => [nome,{nome,total:0,golpes:new Map()}]));
  let total = 0, indefinidas = 0;
  for (const t of treinos ?? []) {
    if (!(t.data >= inicio && t.data <= hoje)) continue;
    for (const {tecnicaId:id} of finalizacoesSofridas(t)) {
      total++;
      const grupo = grupos.get(zonaDe.get(id));
      if (!indice.has(id) || !grupo) { indefinidas++; continue; }
      grupo.total++;
      grupo.golpes.set(id, (grupo.golpes.get(id) ?? 0) + 1);
    }
  }
  return {total,indefinidas,zonas:[...grupos.values()].map(({nome,total,golpes}) => ({
    nome,total,golpes:[...golpes].map(([id,n]) => ({id,n,nome:indice.get(id).nome})).sort((a,b)=>b.n-a.n),
  }))};
}
