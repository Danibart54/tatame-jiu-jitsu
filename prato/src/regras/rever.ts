// Rever o plano: cada coisa que incomodou vira uma mudança concreta, com motivo. Funções puras; nada muda sem o toque da pessoa,
// e as travas continuam no plano.ts: daqui só saem escolhas que o perfil já aceita.
import type { GastoReal, Perfil, Plano, PontoRevisto, Ritmo } from '../tipos.ts';
import { limitarGasto, DEFICIT_MAXIMO, RITMOS } from './plano.ts';

export const PONTOS: Record<PontoRevisto, string> = {
  fome: 'Fico com fome', muita: 'É comida demais', enjoei: 'Enjoei das comidas', trabalho: 'Dá trabalho cozinhar', caro: 'Está saindo caro',
  refeicoes: 'São refeições demais', energia: 'Falta energia no treino', parado: 'O peso não muda', rapido: 'Emagreci rápido demais',
};
/** `mudar` vai para o perfil; `href` leva para onde a pessoa resolve. */
export interface Proposta { id: string; de: PontoRevisto; titulo: string; motivo: string; mudar?: Partial<Perfil>; href?: string }
export interface Situacao { perfil: Perfil; plano: Plano; gasto: GastoReal; ritmo: { semana: number } | null }

const ORDEM: Ritmo[] = ['leve', 'normal', 'firme'], n0 = (x: number) => Math.round(x).toLocaleString('pt-BR');
const vizinho = (r: Ritmo, passo: 1 | -1) => ORDEM[ORDEM.indexOf(r) + passo] as Ritmo | undefined;

export function propor(pontos: PontoRevisto[], { perfil: pf, plano: p, gasto, ritmo }: Situacao): Proposta[] {
  const l: Proposta[] = [], corta = p.objetivo === 'perder', com = (j: string) => [...new Set([...pf.jeito, j])], sem = (j: string) => pf.jeito.filter((x) => x !== j);
  const add = (x: Proposta) => { if (!l.some((y) => y.id === x.id)) l.push(x); };
  const maisLeve = (de: PontoRevisto, motivo: string) => { const r = vizinho(pf.ritmo, -1); if (!corta) return; if (r) add({ id: `ritmo-${r}`, de, titulo: `Cortar menos: ritmo ${RITMOS[r][0]}`, motivo, mudar: { ritmo: r } }); else add({ id: 'manter', de, titulo: 'Pausar o corte e manter o peso', motivo: 'Você já está no ritmo mais leve. Umas semanas comendo o que gasta ajudam a recuperar.', mudar: { objetivo: 'manter' } }); };
  const refeicoes = (de: PontoRevisto, passo: 1 | -1, motivo: string) => { const n = pf.refeicoesDia + passo; if (n >= 3 && n <= 5) add({ id: `refeicoes-${n}`, de, titulo: `Passar para ${n} refeições`, motivo, mudar: { refeicoesDia: n as 3 | 4 | 5 } }); };
  const ajustado = gasto.kcal ? Math.round(limitarGasto(p.estimado.media,gasto.kcal)) : 0;
  const usarGasto = (de: PontoRevisto) => { if (ajustado && Math.abs(ajustado - p.gasto) > 120) { add({ id: 'gasto', de, titulo: `Usar gasto ajustado de ${n0(ajustado)} kcal`, motivo: `Sai do que você anotou e do peso em ${gasto.dias} dias. O plano usa ${n0(p.gasto)}. Só aceite se anotou quase tudo.`, mudar: { gastoMedido: ajustado } }); return true; } return false; };

  for (const de of pontos) {
    if (de === 'fome') {
      if (!pf.jeito.includes('volume')) add({ id: 'volume', de, titulo: 'Dobrar a salada e os legumes', motivo: 'Enche o prato com poucas calorias. O resto se ajusta para o dia fechar igual.', mudar: { jeito: com('volume') } });
      refeicoes(de, 1, 'A mesma comida do dia, dividida em mais uma vez, encurta o tempo com fome.');
      maisLeve(de, 'Fome todo dia derruba qualquer plano. A perda fica mais lenta, e mais fácil de manter.');
    } else if (de === 'muita') {
      if (pf.jeito.includes('volume')) add({ id: 'sem-volume', de, titulo: 'Voltar a salada e os legumes ao normal', motivo: 'Eles estão dobrados desde a última revisão.', mudar: { jeito: sem('volume') } });
      refeicoes(de, 1, 'As calorias são as mesmas, mas cada prato fica menor.');
      if (gasto.kcal && gasto.kcal < p.gasto) usarGasto(de);
      add({ id: 'conferir', de, titulo: 'Conferir rotina, treino e gordura', motivo: 'São eles que mais aumentam as calorias. Uma opção acima da sua vida real já pesa no prato.', href: '#/perfil' });
    } else if (de === 'enjoei') add({ id: 'variar', de, titulo: 'Montar a semana com outras comidas', motivo: 'Troca carnes, grãos, frutas e legumes de uma vez. Suas trocas à mão saem, e as metas continuam iguais.', mudar: { variacao: pf.variacao + 1 } });
    else if (de === 'trabalho') {
      if (!pf.jeito.includes('poucas')) add({ id: 'poucas', de, titulo: 'Repetir mais e cozinhar menos', motivo: 'A semana passa a usar duas carnes, um grão e um feijão. Menos panela e lista de compras menor.', mudar: { jeito: com('poucas') } });
      refeicoes(de, -1, 'Uma refeição a menos para preparar. As outras crescem um pouco.');
    } else if (de === 'caro') {
      if (!pf.jeito.includes('conta')) add({ id: 'conta', de, titulo: 'Usar proteínas mais simples', motivo: 'Frango, sobrecoxa, carne moída, porco, sardinha e ovo no lugar de cortes e peixes que costumam custar mais.', mudar: { jeito: com('conta') } });
      if (!pf.jeito.includes('poucas')) add({ id: 'poucas', de, titulo: 'Repetir mais e cozinhar menos', motivo: 'Comprar menos tipos de comida diminui a sobra que estraga.', mudar: { jeito: com('poucas') } });
    } else if (de === 'refeicoes') refeicoes(de, -1, 'As calorias são as mesmas em menos pratos, um pouco maiores.');
    else if (de === 'energia') {
      maisLeve(de, 'Cortar calorias tira energia do treino. Com um corte menor, sobra mais carboidrato.');
      add({ id: 'antes', de, titulo: 'Registrar o treino e o cardio do dia', motivo: 'No dia de treino o plano dá mais carboidrato. Se o dia ficar como descanso, essa comida não aparece.', href: '#/hoje' });
    } else if (de === 'parado') {
      if (p.faltaFita) add({ id: 'fita', de, titulo: 'Informar a gordura do corpo', motivo: 'Sem ela o plano não corta calorias, então o peso fica parado de propósito.', href: '#/perfil' });
      else if (!usarGasto(de)) {
        const f = gasto.falta, r = vizinho(pf.ritmo, 1);
        if (gasto.aviso) add({ id:'dados', de, titulo:'Confira seus registros', motivo:gasto.aviso, href:'#/evolucao' });
        else if (f) add({ id: 'dados', de, titulo: 'Anotar mais antes de mexer', motivo: `Faltam ${[f.dias > 0 && `${f.dias} ${f.dias === 1 ? 'dia' : 'dias'} de comida`, f.pesagens > 0 && `${f.pesagens} ${f.pesagens === 1 ? 'pesagem' : 'pesagens'}`].filter(Boolean).join(' e ') || 'alguns dias entre as pesagens'} para o app calcular o seu gasto de verdade. O peso sobe e desce até 2 kg só com água.`, href: '#/conversa' });
        else if (corta && r && -p.mudanca < DEFICIT_MAXIMO - 20) add({ id: `ritmo-${r}`, de, titulo: `Acelerar um pouco: ritmo ${RITMOS[r][0]}`, motivo: 'O seu gasto bate com a conta, e ainda cabe um corte maior dentro do limite seguro.', mudar: { ritmo: r } });
        else add({ id: 'cardio', de, titulo: 'Colocar ou aumentar a meta de cardio', motivo: corta ? 'O corte de comida já está no limite seguro. O cardio ajuda a gastar mais sem tirar comida.' : 'Mexer mais ajuda no fôlego e na saúde sem mudar o objetivo.', href: '#/perfil' });
      }
    } else if (de === 'rapido') maisLeve(de, ritmo && ritmo.semana < 0 ? `São ${(Math.round(-ritmo.semana * 10) / 10).toLocaleString('pt-BR')} kg por semana. Mais devagar, você protege o músculo.` : 'Mais devagar, você protege o músculo.');
  }
  return l;
}
