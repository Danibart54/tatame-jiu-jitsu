// "E se?": mexa nas escolhas e veja o plano mudar antes de aceitar.
import { useState } from 'react';
import * as E from '../../../prato/src/nucleo/estado.ts';
import { gorduraAtual } from '../../../prato/src/nucleo/contexto.ts';
import { n0, n1 } from '../../../prato/src/nucleo/util.ts';
import { folhaAgenda } from '../../../prato/src/pecas/Agenda.tsx';
import { Segmento } from '../../../prato/src/pecas/base.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { RITMOS } from '../../../prato/src/regras/plano.ts';
import type { Ritmo } from '../../../prato/src/tipos.ts';
import { dataLonga, hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { horizontes, escolhasDe, simularPlano, type Cenario, type Escolhas } from '../regras/ese.ts';

export default function ESe() {
  const pf = E.obter().perfil, peso = E.ultima('peso')?.peso ?? 0, corpo = { peso, gordura: gorduraAtual(), data: hoje() }, [e, setE] = useState<Escolhas>(() => escolhasDe(pf)), antes = simularPlano(pf, corpo, escolhasDe(pf)), depois = simularPlano(pf, corpo, e), mudou = JSON.stringify(e) !== JSON.stringify(escolhasDe(pf));
  const topo = <section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>E se?</h2><p className="palco-frase">Mude as escolhas e veja o que acontece. Nada muda no plano até você aceitar.</p></div></section>;
  if (!antes || !depois) return <>{topo}<section className="cartao"><h3>Falta o seu perfil no Prato</h3><p>Com altura, peso, idade e objetivo, dá para simular.</p><a className="botao" href="/prato/#/perfil">Abrir o perfil</a></section></>;
  const mais = (k: 'treinosSemana' | 'minutosTreino' | 'metaCardio', passo: number, min: number, max: number) => (d: 1 | -1) => setE({ ...e, [k]: Math.min(max, Math.max(min, e[k] + d * passo)) });
  const Passo = ({ nome, valor, mudar, id }: { nome: string; valor: string; mudar: (d: 1 | -1) => void; id: string }) => <div className="passo" data-passo-ese={id}><span>{nome}</span><button type="button" className="icone-botao" aria-label={`Menos: ${nome}`} onClick={() => mudar(-1)}>−</button><strong role="status">{valor}</strong><button type="button" className="icone-botao" aria-label={`Mais: ${nome}`} onClick={() => mudar(1)}>+</button></div>;
  const data = (c: Cenario) => (c.semanas == null ? '—' : dataLonga(somarDias(hoje(), c.semanas * 7)).split(', ')[1]), ritmo = (c: Cenario) => (Math.abs(c.porSemana) < 0.05 ? 'peso estável' : `${c.porSemana > 0 ? '+' : '−'}${n1(Math.abs(c.porSemana))} kg por semana`);
  const linhas: [string, (c: Cenario) => string][] = [['Média do dia', (c) => `${n0(c.kcal)} kcal`], ['Dia de treino', (c) => `${n0(c.treino)} kcal`], ['Descanso', (c) => `${n0(c.descanso)} kcal`], ['Ritmo esperado', ritmo], ...(pf.metaPeso ? [[`Chegar a ${n1(pf.metaPeso)} kg`, data] as [string, (c: Cenario) => string]] : [])];
  const usar = () => {
    const velho = escolhasDe(pf), dias = pf.diasTreino.length > 0 && e.treinosSemana !== pf.treinosSemana;
    E.definirPerfil({ ritmo: e.ritmo, minutosTreino: e.minutosTreino, metaCardio: e.metaCardio, ...(dias ? {} : { treinosSemana: e.treinosSemana }) });
    toast('Plano do Prato atualizado.', { texto: 'Desfazer', fazer: () => { E.definirPerfil(velho); setE(velho); } });
    // Quem marcou os dias precisa dizer quais mudam: o número sozinho não basta.
    if (dias) folhaAgenda();
  };
  return <>{topo}<section className="cartao"><Passo id="treinos" nome="Treinos por semana" valor={String(e.treinosSemana)} mudar={mais('treinosSemana', 1, 0, 7)} /><Passo id="minutos" nome="Minutos por treino" valor={`${e.minutosTreino} min`} mudar={mais('minutosTreino', 15, 30, 180)} /><Passo id="cardio" nome="Cardio por semana" valor={`${e.metaCardio} min`} mudar={mais('metaCardio', 30, 0, 300)} />
      {pf.objetivo === 'perder' && <fieldset><legend>Ritmo para perder gordura</legend><Segmento rotulo="Ritmo" opcoes={Object.entries(RITMOS).map(([k, [n]]) => [k as Ritmo, n] as [Ritmo, string])} valor={e.ritmo} aoEscolher={(r) => setE({ ...e, ritmo: r })} /></fieldset>}</section>
    <section className="cartao" aria-live="polite" data-ese><table className="comparar"><thead><tr><th></th><th>Hoje</th><th>E se</th></tr></thead><tbody>{linhas.map(([n, f]) => <tr key={n}><th scope="row">{n}</th><td>{f(antes)}</td><td><b>{f(depois)}</b></td></tr>)}</tbody></table>{depois.avisos.filter((a) => !antes.avisos.includes(a)).map((a) => <p key={a}>{a}</p>)}{e.metaCardio !== pf.metaCardio && pf.objetivo === 'perder' && Math.abs(depois.porSemana - antes.porSemana) < 0.02 && <p>O cardio não acelera aqui: o plano já corta o máximo seguro, então o que você gasta a mais volta como comida no dia. Para o fôlego, ele vale do mesmo jeito.</p>}<p className="apoio">Estimativa. O cardio é contado como caminhada em ritmo normal, e as travas de segurança do Prato valem aqui também.</p>
      <details data-horizontes><summary>Daqui a 30, 60 e 90 dias</summary>
        <p className="apoio">Dois cenários com o ritmo simulado, a partir da última pesagem. São exemplos, sem garantia de resultado. A projeção para na meta cadastrada quando ela está na direção do plano.</p>
        <table className="comparar"><thead><tr><th>Prazo</th><th>Metade do ritmo</th><th>Ritmo previsto</th></tr></thead><tbody>
        {horizontes(peso,depois.porSemana,pf.metaPeso).map(x=><tr key={x.dias}><th>{x.dias} dias</th><td>{n1(x.metade)} kg</td><td>{n1(x.previsto)} kg</td></tr>)}
        </tbody></table>
      </details>
      <div className="linha"><button type="button" className="botao" data-usar-ese disabled={!mudou} onClick={usar}>Usar no meu plano</button>{mudou && <button type="button" className="botao texto" onClick={() => setE(escolhasDe(pf))}>Voltar ao de hoje</button>}</div></section></>;
}
