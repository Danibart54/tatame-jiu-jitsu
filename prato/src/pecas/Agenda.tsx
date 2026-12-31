// Os dias e o horário de treino. A mesma folha serve ao Prato e à Jornada; o Perfil usa só os campos.
import type { FormEvent } from 'react';
import * as E from '../nucleo/estado.ts';
import { treinosDoTatame } from '../nucleo/contexto.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { diasDeCostume, listaDeDias, NOME_DIA } from '../regras/agenda.ts';
import { Campo } from './base.tsx';
import { abrirFolha, fecharFolha, toast } from './loja.ts';

const caixas = (form: HTMLFormElement) => [...form.querySelectorAll<HTMLInputElement>('[name=diasTreino]')];
/** Marcar os dias acerta o número de treinos; quem treina duas vezes no mesmo dia aumenta o número depois. */
const contar = (form: HTMLFormElement) => { const n = caixas(form).filter((c) => c.checked).length, campo = form.querySelector<HTMLInputElement>('[name=treinosSemana]'); if (n && campo) campo.value = String(n); };
export function CamposAgenda() {
  const p = E.obter().perfil, costume = diasDeCostume(treinosDoTatame(), hoje()), igual = costume.join() === p.diasTreino.join();
  return <><fieldset onChange={(e) => contar(e.currentTarget.form!)}><legend>Dias de treino</legend><div className="chips dias-treino">{NOME_DIA.map((nome, i) => <label key={i} className="chip opcao"><input type="checkbox" name="diasTreino" value={i} aria-label={nome} defaultChecked={p.diasTreino.includes(i)} /><span aria-hidden="true">{nome.slice(0, 3)}</span></label>)}</div>
    {costume.length > 0 && !igual && <button type="button" className="botao texto" data-costume onClick={(e) => { const f = e.currentTarget.form!; for (const c of caixas(f)) c.checked = costume.includes(+c.value); contar(f); }}>Usar os dias do Tatame: {listaDeDias(costume)}</button>}</fieldset>
    <Campo id="horaTreino" nome="Horário da aula" type="time" defaultValue={p.horaTreino} dica="Opcional. Serve para saber qual refeição vem antes e qual vem depois." /><OutrosHorarios /></>;
}
/** Sábado de manhã, resto à noite: só preenche quem precisa. */
function OutrosHorarios() {
  const p = E.obter().perfil, n = Object.keys(p.horasDia).length;
  return <details className="outros-horarios" open={n > 0}><summary>Horário diferente em algum dia</summary><div className="horas-dia">{NOME_DIA.map((nome, i) => <label key={i}>{nome.slice(0, 3)}<input type="time" name={`hora${i}`} aria-label={`Horário de ${nome}`} defaultValue={p.horasDia[i] ?? ''} /></label>)}</div><p className="apoio">Em branco, vale o horário de cima.</p></details>;
}
export function lerAgenda(d: FormData) {
  const diasTreino = d.getAll('diasTreino').map(Number), n = Number(String(d.get('treinosSemana') ?? '').replace(',', '.')) || 0;
  const horasDia = Object.fromEntries(NOME_DIA.flatMap((_, i) => { const h = String(d.get(`hora${i}`) ?? ''); return h ? [[String(i), h]] : []; }));
  return { diasTreino, horaTreino: String(d.get('horaTreino') ?? ''), horasDia, treinosSemana: Math.min(14, Math.max(n, diasTreino.length)) };
}
function Formulario() {
  const p = E.obter().perfil;
  const salvar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nova = lerAgenda(new FormData(e.currentTarget)), antes = { diasTreino: p.diasTreino, horaTreino: p.horaTreino, horasDia: p.horasDia, treinosSemana: p.treinosSemana };
    if (!nova.diasTreino.length) { toast('Marque pelo menos um dia.'); return; }
    E.definirPerfil(nova);
    fecharFolha();
    toast('Semana guardada. O cardápio já acompanha.', { texto: 'Desfazer', fazer: () => E.definirPerfil(antes) });
  };
  return <form data-agenda noValidate onSubmit={salvar}><p className="apoio">No dia de treino a comida aumenta, e a refeição depois da aula fica maior.</p><CamposAgenda />
    <Campo id="treinosSemana" nome="Treinos por semana" type="number" inputMode="numeric" min="1" max="14" defaultValue={p.treinosSemana} dica="Aumente se treina duas vezes no mesmo dia." /><button className="botao largo mt-3">Guardar</button></form>;
}
export const folhaAgenda = () => abrirFolha('Sua semana de treino', <Formulario />);
