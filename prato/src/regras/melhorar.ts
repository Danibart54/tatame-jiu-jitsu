// O que melhorar, a partir do que você registrou. No máximo três pontos, do que mais pesa para o que menos pesa.
// Cada ponto diz o motivo em números seus e uma ação pequena. Sem registro suficiente, não inventa conclusão.
import type { ComId, Comida, Dia, Estado, GastoReal, Impedido, Melhora, Nutrientes, Pesagem, Plano, RitmoPeso } from '../tipos.ts';
import { somarDias, inicioSemana, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { aguaDoDia, lista, medidas, somar } from '../nucleo/estado.ts';
import { limitarGasto } from './plano.ts';
import { alimento } from './alimentos.ts';
import { devolver, semanaCardio } from './cardio.ts';
import { FICA, gastoMedido, idade, repouso, ritmoPeso, serieGordura } from './corpo.ts';

// Ultraprocessados da base (classificação NOVA): refrigerante, biscoito, embutido, instantâneo, salgadinho e doce de pacote.
const ULTRA = new Set(['t9', 't10', 't11', 't12', 't8', 't13', 't39', 't90', 't26', 't25', 't323', 't324', 't325', 't415', 't416', 't418', 't419', 't420', 't421', 't422', 't423', 't424', 't438', 't439', 't443', 't451', 't452', 't455', 't466', 't470', 't479', 't480', 't481', 't482', 't483', 't491', 't495', 't496', 't497', 't522', 't524', 't263', 't264', 't265', 't266', 't167', 'u18', 'u20', 'u25', 'u27', 'u29']);
export const ehUltra = (id: string) => ULTRA.has(id);
export const ehFrutaOuVerdura = (id: string) => /frutas|verduras/i.test(alimento(id)?.cat ?? '') && !/batata|mandioca|farinha|f[eé]cula|farofa|polvilho|biscoito|nhoque|p[aã]o|doce|calda|suco|car[aá]\b|inhame|mandioquinha/i.test(`${alimento(id)?.n} ${alimento(id)?.t ?? ''}`);
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length, n0 = (x: number) => Math.round(x).toLocaleString('pt-BR'), n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR');

/** Dias com registro que parece completo: mais da metade do repouso. Dia pela metade não entra na conta. */
export function diasCheios(estado: Estado, repousoKcal: number, inicio: Dia, fim: Dia): (Nutrientes & { data: Dia; itens: ComId<Comida>[] })[] {
  const dias: Record<Dia, ComId<Comida>[]> = {};
  for (const x of lista('comidas', estado)) if (x.data >= inicio && x.data <= fim) (dias[x.data] ??= []).push(x);
  return Object.entries(dias).map(([data, itens]) => ({ data, itens, ...somar(itens) })).filter((d) => d.kcal > repousoKcal / 2).sort((a, b) => (a.data < b.data ? -1 : 1));
}

export interface Analise { pontos: Melhora[]; dias: number; ritmo: RitmoPeso | null; gasto: GastoReal; boas: string[]; medias: Nutrientes | null }
export function analisar(estado: Estado, plano: Plano | Impedido | null, data: Dia): Analise {
  const pf = estado.perfil, ms = medidas(estado), pesos = ms.flatMap((m): Pesagem[] => (m.peso ? [{ data: m.data, peso: m.peso }] : [])), peso = pesos.at(-1)?.peso ?? 0;
  const r = peso ? repouso({ sexo: pf.sexo, peso, altura: pf.altura, anos: idade(pf.nascimento, data), gordura: serieGordura(ms, pf)[0]?.pontos.at(-1)?.valor }) : 1500;
  const ontem = somarDias(data, -1), dias = diasCheios(estado, r, somarDias(data, -14), ontem), pontos: Melhora[] = [], boas: string[] = [];
  const add = (forca: number, id: string, titulo: string, motivo: string, acao: string, extra: Partial<Melhora> = {}) => pontos.push({ forca, id, titulo, motivo, acao, ...extra });
  const ritmo = ritmoPeso(pesos, data), kcalPorDia = Object.fromEntries(diasCheios(estado, r, somarDias(data, -28), ontem).map((d) => [d.data, d.kcal]));
  const gasto: GastoReal = peso ? gastoMedido({ kcalPorDia, pesos, data, repouso: r }) : { falta: { dias: 10, pesagens: 4 } };
  const resumo = { dias: dias.length, ritmo, gasto, boas, medias: dias.length ? Object.fromEntries((['kcal', 'p', 'c', 'g', 'fibra'] as const).map((k) => [k, media(dias.map((d) => d[k]))])) as unknown as Nutrientes : null };

  // 1. Segurança vem antes de tudo.
  if (ritmo && ritmo.semana < -peso * 0.01) add(100, 'rapido', 'Você está emagrecendo rápido demais', `O peso cai ${n1(-ritmo.semana)} kg por semana, mais de 1% do seu corpo. Parte disso costuma ser músculo.`, `Some uma porção de arroz ou pão por dia (perto de ${n0(Math.min(500, (-ritmo.semana - peso * 0.007) * 1100 + 100))} kcal) e confira em duas semanas.`);
  if (!plano || plano.impedido) return { pontos: pontos.slice(0, 3), ...resumo };
  // O cardio muda a meta do dia e o gasto real: as comparações levam os dois em conta.
  const cardios = lista('cardios', estado), kcalCardio = (d: Dia) => cardios.reduce((s, c) => s + (c.data === d ? c.kcal : 0), 0);
  const cardioPorDia = cardios.reduce((s, c) => s + (c.data > somarDias(data, -28) && c.data <= ontem ? c.kcal : 0), 0) * FICA / 28, gastoDoPlano = plano.gasto + (plano.medido ? 0 : cardioPorDia);
  const metas = dias.map(d => {
    const m = estado.metas?.[d.data];
    return m && !m.excluido ? m : { ...plano.media, kcal:plano.media.kcal + devolver(plano,kcalCardio(d.data),peso) };
  });
  const alvo = metas.length ? { kcal:media(metas.map(m=>m.kcal)), p:media(metas.map(m=>m.p)) } : plano.media;
  if (dias.length >= 3 && resumo.medias && resumo.medias.kcal < plano.estimado.repouso * 0.95) add(95, 'pouco', 'Você está comendo menos do que o corpo gasta parado', `Média de ${n0(resumo.medias.kcal)} kcal nos dias anotados, e o seu repouso é ${n0(plano.estimado.repouso)}.`, 'Se anotou tudo, coma mais já hoje. Se esqueceu algo, anote óleo, bebida e beliscos.');
  if (dias.length < 5 || !resumo.medias) {
    add(80, 'anotar', 'Anote mais alguns dias', `${dias.length ? `Só ${dias.length} dos últimos 14 dias ${dias.length === 1 ? 'tem' : 'têm'}` : 'Nenhum dos últimos 14 dias tem'} registro completo. Com menos de 5, qualquer conclusão seria chute.`, 'Escreva no chat logo depois de comer. Uma frase por refeição basta.', { href: '#/conversa' });
  } else {
    const m = resumo.medias, frutas = media(dias.map((d) => d.itens.filter((i) => ehFrutaOuVerdura(i.alimentoId)).reduce((s, i) => s + i.gramas, 0)));
    const ultra = dias.reduce((s, d) => s + d.itens.filter((i) => ehUltra(i.alimentoId)).reduce((a, i) => a + i.kcal, 0), 0) / dias.reduce((s, d) => s + d.kcal, 0);
    if (m.p < alvo.p * 0.85) add(Math.min(79, 64 + (1 - m.p / alvo.p) * 40), 'proteina', 'Falta proteína', `Média de ${n0(m.p)} g por dia, e a meta é ${alvo.p} g.`, `Faltam ${n0(alvo.p - m.p)} g, o mesmo que ${n0(Math.round((alvo.p - m.p) / 3.2) * 10)} g de frango grelhado. Dá para dividir: mais um ovo no café (6 g), iogurte grego no lanche (17 g) e uma porção maior de carne no almoço.`);
    else boas.push(`Proteína em dia: ${n0(m.p)} g de média.`);
    if (plano.objetivo === 'perder' && m.kcal > alvo.kcal * 1.08) {
      const maior: Record<string, number> = {};
      for (const d of dias) for (const i of d.itens) maior[i.nome] = (maior[i.nome] ?? 0) + i.kcal / dias.length;
      const [nome, k] = Object.entries(maior).filter(([x]) => !/frango|ovo|feijão|tilápia/i.test(x)).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
      add(68 + Math.min(20, (m.kcal / alvo.kcal - 1) * 100), 'sobra', 'As calorias estão acima do plano', `Média de ${n0(m.kcal)} kcal, e o plano é ${n0(alvo.kcal)}.`, nome ? `O que mais pesou foi ${nome.toLowerCase()} (${n0(k)} kcal por dia). Comece diminuindo um terço dessa porção.` : 'Comece pela bebida com açúcar e pelo óleo da panela.');
    } else if (plano.objetivo !== 'perder' && m.kcal < alvo.kcal * 0.9) add(66, 'subir', 'Falta comida para o seu objetivo', `Média de ${n0(m.kcal)} kcal, e o plano é ${n0(alvo.kcal)}.`, 'Aumente o arroz do almoço e do jantar, ou some um lanche com pão e pasta de amendoim.');
    else if (Math.abs(m.kcal / alvo.kcal - 1) < 0.08) boas.push(`Calorias no alvo: ${n0(m.kcal)} de média.`);
    if (m.fibra < plano.fibra * 0.75) add(50, 'fibra', 'Pouca fibra', `Média de ${n0(m.fibra)} g, e o mínimo é ${plano.fibra} g.`, 'Uma concha de feijão a mais e uma fruta com casca já somam perto de 14 g.');
    if (frutas < 300) add(48, 'frutas', 'Poucas frutas e verduras', `Perto de ${n0(frutas)} g por dia. A recomendação é 400 g.`, 'Coloque uma fruta no café e metade do prato de salada e legumes no almoço.');
    else if (frutas >= 400) boas.push(`Frutas e verduras: ${n0(frutas)} g por dia.`);
    if (ultra > 0.2) add(Math.min(78, 46 + ultra * 30), 'ultra', 'Muito ultraprocessado', `${n0(ultra * 100)}% das suas calorias vieram de refrigerante, embutido, biscoito ou lanche pronto.`, 'Troque um deles por dia por fruta, iogurte natural ou sanduíche de frango.');
    const fds = dias.filter((d) => diferencaDias(inicioSemana(d.data), d.data) >= 5), sem = dias.filter((d) => !fds.includes(d));
    if (fds.length >= 2 && sem.length >= 3 && media(fds.map((d) => d.kcal)) > media(sem.map((d) => d.kcal)) + 400) add(52, 'fds', 'O fim de semana desfaz parte da semana', `Sábado e domingo têm ${n0(media(fds.map((d) => d.kcal)) - media(sem.map((d) => d.kcal)))} kcal a mais por dia.`, 'Escolha uma refeição livre no fim de semana e mantenha as outras do cardápio.');
    const agua = dias.map((d) => aguaDoDia(d.data, estado)).filter(Boolean);
    if (agua.length >= 4 && media(agua) < plano.agua.descanso * 0.7) add(35, 'agua', 'Pouca água', `Média de ${n1(media(agua) / 1000)} litro por dia, e a meta é ${n1(plano.agua.descanso / 1000)}.`, 'Deixe uma garrafa de 500 ml por perto e encha quatro vezes.');
  }
  if (plano.faltaFita) add(90, 'fita', 'Falta medir a gordura', 'O peso sozinho não diz quanto é músculo, então o plano ainda não corta calorias.', 'Meça cintura e pescoço com uma fita métrica. Leva um minuto.', { href: '#/corpo' });
  // Peso parado: só com pesagem e anotação suficientes, e já com o gasto medido em você.
  const ajustado = gasto.kcal ? Math.round(limitarGasto(plano.estimado.media,gasto.kcal)) : 0;
  if (ajustado && Math.abs(ajustado - plano.gasto)>120 && Math.abs(gasto.kcal! - gastoDoPlano) > 120) add(60, 'ajuste', 'Seu gasto real parece diferente da conta', `Você comeu ${n0(gasto.comeu ?? 0)} kcal por dia em ${gasto.dias} dias e o peso mudou ${n1(gasto.ritmo ?? 0)} kg por semana. Isso aponta para ${n0(gasto.kcal!)} kcal de gasto, e o plano usa ${n0(gastoDoPlano)}${cardioPorDia > 5 && !plano.medido ? ', com o seu cardio' : ''}.`, 'Use o gasto medido para refazer as metas. Se deixou de anotar coisas, ignore este aviso.', { usarGasto: ajustado });
  if (pesos.filter((p) => p.data > somarDias(data, -14)).length < 3) add(40, 'pesar', 'Pese-se mais vezes', 'O peso sobe e desce até 2 kg só com água. Com poucas pesagens não dá para ver a direção.', 'Suba na balança 3 vezes por semana, ao acordar, e escreva “peso 80,5” no chat.', { href: '#/corpo' });
  if (pf.metaCardio) {
    const s = [7, 14].map((n) => semanaCardio(cardios, somarDias(data, -n)).vale);
    if (s.every((v) => v >= pf.metaCardio)) boas.push(`Meta de cardio cumprida nas duas últimas semanas (${n0(pf.metaCardio)} min).`);
    else if (cardios.length && s.every((v) => v < pf.metaCardio / 2)) add(38, 'cardio', 'A meta de cardio está longe', `Foram ${n0(s[1])} e ${n0(s[0])} min nas duas últimas semanas, e a meta é ${n0(pf.metaCardio)}.`, 'Diminua a meta para algo que caiba na semana, ou marque dia e hora para duas caminhadas.', { href: '#/perfil' });
  }
  // A fita conta o que a balança esconde.
  const g = serieGordura(ms, pf).find((s) => s.metodo !== 'estimativa')?.pontos.filter((x) => x.data > somarDias(data, -60)) ?? [];
  const cintura = ms.flatMap((m) => (m.cintura && m.data > somarDias(data, -60) ? [{ data: m.data, cintura: m.cintura }] : [])), fim = cintura.at(-1), ultimaG = g.at(-1);
  if (g.length >= 2 && ultimaG && ritmo && Math.abs(ritmo.semana) < 0.15 && ultimaG.valor <= g[0].valor - 1) boas.push(`Peso igual e gordura caindo (${n1(g[0].valor)}% para ${n1(ultimaG.valor)}%): sinal de troca de gordura por músculo.`);
  if (cintura.length >= 2 && fim && fim.cintura <= cintura[0].cintura - 1) boas.push(`Cintura ${n1(cintura[0].cintura - fim.cintura)} cm menor em ${diferencaDias(cintura[0].data, fim.data)} dias.`);
  return { pontos: pontos.sort((a, b) => b.forca - a.forca).slice(0, 3), ...resumo };
}
