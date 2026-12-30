// Cardio na tela: o cartão da semana e a folha de registrar. Servem ao Prato e à Jornada.
import { useState, type FormEvent } from 'react';
import type { Atividade, Dia, NivelCardio } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import { dataLonga, hoje } from '../../../public/js/nucleo/datas.js';
import { lerNumero, n0 } from '../nucleo/util.ts';
import { cardioDoDia, planoAtual } from '../nucleo/contexto.ts';
import { ATIVIDADES, dividir, gastoCardio, nivelDe, semanaCardio, vale } from '../regras/cardio.ts';
import { Campo, Icone, Item, Segmento, Trilho } from './base.tsx';
import { abrirFolha, fecharFolha, toast } from './loja.ts';

const pesoAtual = () => E.ultima('peso')?.peso ?? 0;
/** Guarda a sessão com o gasto calculado no peso de hoje. */
export function guardarCardio(data: Dia, atividade: Atividade, nivel: NivelCardio, minutos: number, id?: string) {
  return E.guardar('cardios', { data, atividade, nivel, minutos, kcal: gastoCardio(pesoAtual(), minutos, nivelDe(atividade, nivel)[2]) }, id);
}
export const resumoCardio = (c: { atividade: Atividade; nivel: NivelCardio; minutos: number; kcal: number }) => `${ATIVIDADES[c.atividade].nome}, ${n0(c.minutos)} min${c.kcal ? `: ${n0(c.kcal)} kcal` : ''}`;

function Formulario({ data, id }: { data: Dia; id?: string }) {
  const antes = id ? E.lista('cardios').find((c) => c.id === id) : undefined, ultimo = antes ?? E.lista('cardios').sort((a, b) => (a.editadoEm < b.editadoEm ? 1 : -1))[0];
  const [atividade, setAtividade] = useState<Atividade>(ultimo?.atividade ?? 'caminhada'), [nivel, setNivel] = useState<NivelCardio>(ultimo?.nivel ?? 'moderado'), [texto, setTexto] = useState(String(ultimo?.minutos ?? 30));
  const minutos = Math.round(lerNumero(texto)), certo = minutos >= 1 && minutos <= 600, escolhido = nivelDe(atividade, nivel), kcal = gastoCardio(pesoAtual(), certo ? minutos : 0, escolhido[2]);
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!certo) { toast('Confira os minutos.'); return; }
    const novo = guardarCardio(data, atividade, escolhido[0], minutos, id);
    fecharFolha();
    toast(id ? 'Cardio atualizado.' : 'Cardio registrado.', id ? undefined : { texto: 'Desfazer', fazer: () => E.excluir('cardios', novo) });
  };
  return <form data-form-cardio noValidate onSubmit={salvar}><p className="apoio">{dataLonga(data)}</p>
    <fieldset><legend>O que você fez</legend><div className="chips">{(Object.keys(ATIVIDADES) as Atividade[]).map((a) => <button key={a} type="button" className="chip" data-atividade={a} aria-pressed={a === atividade} onClick={() => setAtividade(a)}>{ATIVIDADES[a].nome}</button>)}</div></fieldset>
    {ATIVIDADES[atividade].niveis.length > 1 && <fieldset><legend>Ritmo</legend><Segmento rotulo="Ritmo" opcoes={ATIVIDADES[atividade].niveis.map(([k, n]): [NivelCardio, string] => [k, n])} valor={escolhido[0]} aoEscolher={setNivel} /></fieldset>}
    <Campo id="minutos" nome="Minutos" inputMode="numeric" value={texto} onChange={(e) => setTexto(e.target.value)} dica="Só o tempo em movimento, sem as pausas." />
    <p className="mt-3" role="status">{!pesoAtual() ? 'Sem o seu peso, conto só os minutos.' : certo && <><strong>Perto de {n0(kcal)} kcal</strong> além do que você gastaria parado.</>}</p>
    <button className="botao largo mt-3">{id ? 'Salvar' : 'Registrar cardio'}</button>
    {id && <button type="button" className="botao texto" data-apagar-cardio onClick={() => { E.excluir('cardios', id); fecharFolha(); toast('Cardio apagado.'); }}>Apagar</button>}</form>;
}
export const folhaCardio = (data: Dia = hoje(), id?: string) => abrirFolha(id ? 'Mudar cardio' : 'Registrar cardio', <Formulario data={data} id={id} />);

/** A semana e o dia. A meta fica no perfil; sem ela, o cartão oferece três. */
export function CartaoCardio({ data }: { data: Dia }) {
  const pf = E.obter().perfil, s = semanaCardio(E.lista('cardios'), data), l = E.cardiosDoDia(data), d = cardioDoDia(data), falta = pf.metaCardio - s.vale, p = planoAtual(), limite = !!p?.impedido, x = falta > 0 ? dividir(falta) : null;
  return <section className="cartao cardio" aria-labelledby="t-cardio"><div className="linha entre"><h3 id="t-cardio"><Icone n="cardio" /> Cardio</h3>{pf.metaCardio > 0 && <p className="sem-margem"><strong>{n0(s.vale)}</strong> de {n0(pf.metaCardio)} min na semana</p>}</div>
    {pf.metaCardio > 0 && <Trilho f={s.vale / pf.metaCardio} />}
    {l.length > 0 && <ul className="lista">{l.map((c) => <li key={c.id}><Item nome={ATIVIDADES[c.atividade].nome} meta={`${n0(c.minutos)} min, ${nivelDe(c.atividade, c.nivel)[1].toLowerCase()}${vale(c) > c.minutos ? ` · vale ${n0(vale(c))}` : ''}`} fim={<span className="num kcal">{n0(c.kcal)}</span>} data-cardio={c.id} onClick={() => folhaCardio(data, c.id)} /></li>)}</ul>}
    {d.kcal > 0 && p && !limite && <p className="apoio mt-2">{d.volta ? `${n0(d.volta)} kcal entraram na sua meta do dia${p.objetivo === 'perder' && d.volta < d.kcal ? '; o resto o corpo compensa ou vira perda de gordura' : ''}.` : p.medido ? 'Seu gasto medido já conta o cardio de costume, então a meta do dia não muda.' : 'Este gasto ajuda a perder gordura. A meta do dia não muda.'}</p>}
    {limite ? <p className="apoio mt-2">Pelo que você marcou em Saúde, combine o tipo e o tempo de cardio com o seu médico.</p>
      : pf.metaCardio > 0 ? <p className="apoio mt-2">{x ? `Faltam ${n0(falta)} min${x.vezes > 1 ? `: por exemplo, ${x.vezes} vezes de ${x.minutos}` : ''}, em ritmo em que dá para conversar, mas não cantar. Ritmo forte vale o dobro.` : 'Meta da semana cumprida.'}</p>
        : <><p className="apoio mt-2">Quer uma meta por semana, fora o jiu-jitsu?</p><div className="chips" role="group" aria-label="Meta de cardio por semana">{[60, 90, 150].map((m) => <button key={m} type="button" className="chip" data-meta-cardio={m} onClick={() => { E.definirPerfil({ metaCardio: m }); toast(`Meta de ${m} min por semana.`, { texto: 'Desfazer', fazer: () => { E.definirPerfil({ metaCardio: 0 }); } }); }}>{m} min</button>)}</div></>}
    <button type="button" className="botao secundario mt-3" data-novo-cardio onClick={() => folhaCardio(data)}><Icone n="mais" />Registrar cardio</button></section>;
}
