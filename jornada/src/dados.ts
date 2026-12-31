// Junta os dois apps para as telas: uma leitura só, com as regras de cada um.
import * as E from '../../prato/src/nucleo/estado.ts';
import { gorduraAtual, planoAtual } from '../../prato/src/nucleo/contexto.ts';
import { idade, repouso, ritmoPeso, serieGordura } from '../../prato/src/regras/corpo.ts';
import { entender } from '../../prato/src/regras/conversa.ts';
import type { Dia } from '../../prato/src/tipos.ts';
import { hoje, somarDias } from '../../public/js/nucleo/datas.js';
import { guardarCardio, resumoCardio } from '../../prato/src/pecas/Cardio.tsx';
import { semanaCardio } from '../../prato/src/regras/cardio.ts';
import * as T from './tatame.ts';
import { juntarDias, juntarPesos, juntarSemanas, type DiaJunto } from './regras/dias.ts';
import { ligar, type Ligacao } from './regras/ligacoes.ts';
import { lerRecado } from './regras/recado.ts';

export const pesagens = () => juntarPesos(E.medidas(), T.pesos());
/** O plano é o do Prato, sem outra conta: os dois apps mostram sempre as mesmas metas. */
export const planoPronto = () => { const p = planoAtual(); return p && !p.impedido ? p : null; };
function repousoAtual() {
  const pf = E.obter().perfil, peso = pesagens().at(-1)?.peso;
  return peso && pf.sexo && pf.altura ? repouso({ sexo: pf.sexo, peso, altura: pf.altura, anos: idade(pf.nascimento, hoje()), gordura: gorduraAtual() }) : 1500;
}
export const dias = (inicio: Dia, fim: Dia): DiaJunto[] => juntarDias({ meta:d=>{const m=E.obter().metas[d];return m && !m.excluido ? m : undefined;}, treinos: T.treinos(), analises: T.analisesDoDia, contou: T.contou, corpo: T.corpoDoDia, comidas: E.lista('comidas'), agua: E.aguaDoDia, repouso: repousoAtual() }, inicio, fim);
export const semanas = (n = 12) => { const s = T.series(n); const c = E.lista('cardios'); return juntarSemanas(s, dias(s[0].seg, hoje()), pesagens(), E.medidas(), E.obter().perfil).map((x) => ({ ...x, cardio: semanaCardio(c, x.seg).minutos })); };

export function ligacoes(): Ligacao[] {
  const h = hoje(), pf = E.obter().perfil, pesos = pesagens(), ts = T.treinos().map((t) => t.data).sort(), desde = somarDias(h, -14);
  const doeu = new Set(T.treinos().filter((t) => t.dor === 'sim' && t.data > desde).map((t) => t.data));
  for (let i = 0; i < 14; i++) { const d = somarDias(h, -i); if (T.corpoDoDia(d).dor === 2) doeu.add(d); }
  return ligar({ dias: dias(somarDias(h, -90), h), treinosDesde: ts[0] ?? null, plano: planoPronto(), perfil: pf, peso: pesos.at(-1)?.peso ?? 0, ritmo: ritmoPeso(pesos, h), exame: T.exame()?.data ?? null, gordura: serieGordura(E.medidas(), pf).find((s) => s.metodo !== 'estimativa')?.pontos ?? [], hoje: h, diasComDor: doeu.size });
}

const FORCA = { leve: 'leve', media: 'ritmo médio', forte: 'forte' }, SONO = ['mal', 'mais ou menos', 'bem'], ENERGIA = ['baixa', 'média', 'alta'], DOR = ['sem dor', 'incômodo', 'dor que atrapalha'];
type Resposta = { texto: string; desfazer?: () => void; href?: string };
/** O campo que entende tudo: treino, sono, energia e dor vão para o Tatame; comida, água, peso e cardio, para o Prato. */
export function anotar(texto: string): Resposta {
  const h = hoje(), { treino, corpo, resto } = lerRecado(texto), feitos: Resposta[] = [];
  if (treino) {
    const minutos = treino.minutos ?? (E.obter().perfil.minutosTreino || 60), t = T.salvarTreino({ data: h, tipos: treino.tipos, duracaoMin: String(minutos), intensidade: treino.intensidade, dor: treino.dor, kimono: treino.kimono });
    feitos.push({ texto: `Treino de ${minutos} min${treino.minutos ? '' : ' (a sua duração de costume)'}, ${FORCA[treino.intensidade]}${treino.kimono === 'nogi' ? ', sem kimono' : ''}.`, desfazer: () => T.apagarTreino(t.id) });
  }
  if (corpo) {
    const antes = T.corpoDoDia(h), partes = [corpo.sono != null && `sono ${SONO[corpo.sono]}`, corpo.energia != null && `energia ${ENERGIA[corpo.energia]}`, corpo.dor != null && DOR[corpo.dor]].filter(Boolean).join(', ');
    T.responderCorpo(h, corpo);
    feitos.push({ texto: `Anotei: ${partes}.`, desfazer: () => T.responderCorpo(h, { sono: antes.sono, energia: antes.energia, dor: antes.dor }) });
  }
  for (const r of resto) feitos.push(anotarNoPrato(r));
  return { texto: feitos.map((x) => x.texto).join(' '), href: feitos.find((x) => x.href)?.href, desfazer: feitos.every((x) => x.desfazer) ? () => feitos.slice().reverse().forEach((x) => x.desfazer?.()) : undefined };
}
/** Comida, peso, água e cardio; o resto é conversa do Prato. */
function anotarNoPrato(texto: string): { texto: string; desfazer?: () => void; href?: string } {
  const d = new Date(), h = hoje(), r = entender(texto, { hora: d.getHours() + d.getMinutes() / 60 }), n = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR');
  if (r.tipo === 'rever') return {texto:r.aviso};
  if (r.tipo === 'varios') {
    const resultados = r.partes.map(anotarNoPrato);
    return {texto:resultados.map(x=>x.texto).join(' '), href:resultados.find(x=>x.href)?.href,
      desfazer:resultados.every(x=>x.desfazer) ? ()=>resultados.slice().reverse().forEach(x=>x.desfazer?.()) : undefined};
  }
  if (r.tipo === 'peso') { const antes = E.medidas().find((m) => m.data === h)?.peso; E.medir(h, { peso: r.kg }); return { texto: `Peso de ${n(r.kg)} kg guardado.`, ...(antes ? { desfazer: () => E.medir(h, { peso: antes }) } : {}) }; }
  if (r.tipo === 'cardio') {
    if (!r.minutos) return { texto: 'Quantos minutos? Escreva, por exemplo, “corri 30 min”.' };
    const id = guardarCardio(h, r.atividade, r.nivel, r.minutos), c = E.lista('cardios').find((x) => x.id === id);
    return { texto: c ? `${resumoCardio(c)}.` : 'Cardio registrado.', desfazer: () => E.excluir('cardios', id) };
  }
  if (r.tipo === 'agua') { E.beber(r.ml, h); return { texto: `Mais ${r.ml} ml de água.`, desfazer: () => E.beber(-r.ml, h) }; }
  if (r.tipo === 'comida') {
    const certos = r.itens.filter((i) => i.alimento !== null), faltam = r.itens.length - certos.length;
    if (!certos.length) return { texto: `Não achei “${r.itens[0].texto}” na tabela. No Prato dá para buscar ou cadastrar.`, href: '/prato/#/conversa' };
    const ids = E.guardarVarios('comidas', certos.map((i) => ({ ...i, estimada:i.estimada || i.medida !== "g", data: h, refeicao: r.refeicao, origem: 'jornada' })));
    if (!ids.length) return { texto: "Mantive o registro anterior." };
    return { texto: `${E.nomeRefeicao(r.refeicao)}: ${Math.round(E.somar(certos).kcal).toLocaleString('pt-BR')} kcal.${faltam ? ` Faltou ${faltam === 1 ? 'um item' : `${faltam} itens`} que não achei.` : ''}`, desfazer: () => E.excluir('comidas', ids), ...(faltam ? { href: '/prato/#/conversa' } : {}) };
  }
  return { texto: 'Isso eu deixo para a conversa do Prato.', href: '/prato/#/conversa' };
}
