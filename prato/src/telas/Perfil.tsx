// Perfil: seus dados em partes que se abrem, conta, backup e privacidade.
import { useEffect, type FormEvent, type ReactNode } from 'react';
import type { Colecao, Objetivo, Ritmo, Rotina, Sexo } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import * as N from '../nucleo/nuvem.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { baixar, lerNumero, n0, n1 } from '../nucleo/util.ts';
import { idade, ROTINAS, serieGordura } from '../regras/corpo.ts';
import { CONDICOES, OBJETIVOS, RITMOS } from '../regras/plano.ts';
import { EVITAR } from '../regras/cardapio.ts';
import { toast } from '../pecas/loja.ts';
import { Campo, confirmar, Icone, Item, Redondo } from '../pecas/base.tsx';
import { folhaReceita } from './Receita.tsx';
import { folhaCadastro, refazerIndice } from './Comida.tsx';
import { apagarTodas } from '../nucleo/fotos.ts';
import { limparConversa } from './Conversa.tsx';
import { LIMITES, medidaTorta } from './Corpo.tsx';
import { CamposAgenda, lerAgenda } from '../pecas/Agenda.tsx';

const Opcoes = ({ nome, titulo, de, sel, varios, juntas }: { nome: string; titulo: string; de: [string | number, string][]; sel: string | number | string[]; varios?: boolean; juntas?: boolean }) => <fieldset><legend>{titulo}</legend><div className={juntas ? 'segmento' : 'chips'}>{de.map(([v, t]) => <label key={v} className="chip opcao"><input type={varios ? 'checkbox' : 'radio'} name={nome} value={v} defaultChecked={Array.isArray(sel) ? sel.includes(String(v)) : String(v) === String(sel)} /><span>{t}</span></label>)}</div></fieldset>;
/** Uma parte do formulário: abre com um toque e mostra o resumo quando está fechada. */
const Parte = ({ titulo, resumo, aberta, children }: { titulo: string; resumo?: string; aberta?: boolean; children: ReactNode }) => <details className="cartao" open={aberta}><summary>{titulo}<span className="apoio">{resumo}</span></summary>{children}</details>;
const marcados = (l: string[]) => (l.length ? `${l.length} ${l.length === 1 ? 'marcado' : 'marcados'}` : 'nada marcado');

/** A gordura que a pessoa disse ter, sem medir. */
const estimada = () => serieGordura(E.medidas(), E.obter().perfil).find((s) => s.metodo === 'estimativa')?.pontos.at(-1)?.valor;
function salvar(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const form = e.currentTarget, d = new FormData(form), alt = lerNumero(d.get('altura')), altura = alt > 0 && alt < 3 ? alt * 100 : alt, peso = lerNumero(d.get('peso')), nasc = String(d.get('nascimento') ?? '');
  const FITA = ['cintura', 'pescoco', 'quadril'] as const, fita: Partial<Record<typeof FITA[number], number>> = Object.fromEntries(FITA.map((k): [string, number] => [k, lerNumero(d.get(k))]).filter(([, v]) => v > 0)), torta = medidaTorta(fita), gordura = lerNumero(d.get('gordura'));
  const [onde, erro]: string[] = !d.get('sexo') ? ['sexo', 'Escolha o sexo biológico.'] : !nasc || nasc > hoje() || nasc < '1915-01-01' ? ['nascimento', 'Confira a data de nascimento.'] : altura < 120 || altura > 230 ? ['altura', 'Confira a altura, em centímetros.'] : peso < 30 || peso > 300 ? ['peso', 'Confira o peso.'] : torta ? [torta[0], `Confira ${LIMITES[torta[0]][2]}, em centímetros.`] : gordura && (gordura < LIMITES.gordura[0] || gordura > LIMITES.gordura[1]) ? ['gordura', 'Confira a gordura do corpo, em porcentagem.'] : !d.get('objetivo') ? ['objetivo', 'Escolha o objetivo.'] : [];
  if (erro) { toast(erro); const c = form.querySelector<HTMLInputElement>(`[name=${onde}]`); c?.closest('details')?.setAttribute('open', ''); c?.focus(); return; }
  const ultimo = (k: E.CampoMedida) => E.ultima(k)?.[k];
  // Uma medida nova leva a fita inteira para hoje: a conta precisa de cintura e pescoço do mesmo dia.
  const mudou = (Object.entries(fita) as [E.CampoMedida, number][]).some(([k, v]) => n1(v) !== n1(ultimo(k)));
  if (n1(peso) !== n1(ultimo('peso')) || mudou) E.medir(hoje(), { peso, ...(mudou ? fita : {}) });
  if (gordura && n1(gordura) !== n1(estimada())) E.medir(hoje(), { gordura, metodo: 'estimativa' });
  if (!E.definirPerfil({ sexo: d.get('sexo') as Sexo, nascimento: nasc, altura: Math.round(altura), metaPeso: lerNumero(d.get('metaPeso')), objetivo: d.get('objetivo') as Objetivo, ritmo: (d.get('ritmo') ?? 'normal') as Ritmo, rotina: (d.get('rotina') ?? 'sentado') as Rotina, ...lerAgenda(d), minutosTreino: Math.min(240, lerNumero(d.get('minutosTreino'))), metaCardio: Math.min(1000, lerNumero(d.get('metaCardio'))), refeicoesDia: (Number(d.get('refeicoesDia')) || 4) as 3 | 4 | 5, evitar: [...d.getAll('evitar').map(String), ...E.obter().perfil.evitar.filter((x) => !EVITAR[x])], condicoes: d.getAll('condicoes').map(String) })) toast('Sem espaço neste aparelho para salvar.');
  location.hash = '#/plano';
}
function importar() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  i.onchange = async () => { const f = i.files?.[0]; if (!f) return; try { E.importar(await f.text()); toast('Backup juntado ao que já estava aqui.'); } catch (e) { toast((e as Error).message); } };
  i.click();
}
const apagar = async (colecao: Colecao, id: string) => { if (await confirmar('Apagar?', 'O que já entrou no diário continua lá.', 'Apagar')) { E.excluir(colecao, id); refazerIndice(); } };

export default function Perfil() {
  const p = E.obter().perfil, medida = (k: E.CampoMedida) => { const v = E.ultima(k)?.[k]; return v ? n1(v) : ''; }, peso = medida('peso'), u = N.usuarioAtual(), meus = E.lista('alimentos'), prontas = E.lista('prontas'), novo = !p.objetivo;
  useEffect(refazerIndice);
  return <><h2 className="titulo-tela" tabIndex={-1}>Perfil</h2><div className="colunas"><div>
    <form key={p.editadoEm} data-perfil noValidate onSubmit={salvar}>
      <Parte titulo="Você" aberta={novo} resumo={p.sexo && [`${idade(p.nascimento, hoje())} anos`, `${p.altura} cm`, peso && `${peso} kg`].filter(Boolean).join(', ')}><Opcoes nome="sexo" titulo="Sexo biológico (muda a conta do gasto)" de={[['h', 'Homem'], ['m', 'Mulher']]} sel={p.sexo} juntas />
        <div className="grade-2"><Campo id="nascimento" nome="Nascimento" type="date" max={hoje()} defaultValue={p.nascimento} /><Campo id="altura" nome="Altura (cm)" inputMode="numeric" placeholder="175" defaultValue={p.altura || ''} /><Campo id="peso" nome="Peso (kg)" inputMode="decimal" placeholder="80,5" defaultValue={peso} /><Campo id="metaPeso" nome="Meta (kg)" inputMode="decimal" placeholder="opcional" defaultValue={p.metaPeso ? n1(p.metaPeso) : ''} /></div></Parte>
      <Parte titulo="Gordura do corpo" aberta={novo || !(medida('cintura') || estimada())} resumo={medida('cintura') ? `cintura ${medida('cintura')}, pescoço ${medida('pescoco')}` : estimada() ? `${n1(estimada())}%, estimativa sua` : 'falta medir'}><p className="apoio">Mostra quanto do seu peso é músculo. As metas usam isso, e não só o peso.</p><div className="grade-2"><Campo id="cintura" nome="Cintura (cm)" inputMode="decimal" placeholder="no umbigo" defaultValue={medida('cintura')} /><Campo id="pescoco" nome="Pescoço (cm)" inputMode="decimal" defaultValue={medida('pescoco')} /><Campo id="quadril" nome="Quadril, só mulher" inputMode="decimal" defaultValue={medida('quadril')} /></div><Campo id="gordura" nome="Sem fita? Quanto você acha que tem (%)" inputMode="decimal" placeholder="18" dica="Vale só enquanto não houver medida." defaultValue={estimada() ? n1(estimada()) : ''} /></Parte>
      <Parte titulo="Objetivo" aberta={novo} resumo={p.objetivo && OBJETIVOS[p.objetivo]}><Opcoes nome="objetivo" titulo="O que você quer" de={Object.entries(OBJETIVOS)} sel={p.objetivo} /><Opcoes nome="ritmo" titulo="Ritmo para perder gordura, em parte do peso por semana" de={Object.entries(RITMOS).map(([k, [n, v]]) => [k, `${n} ${(v * 100).toLocaleString('pt-BR')}%`])} sel={p.ritmo} juntas /></Parte>
      <Parte titulo="Rotina e treino" aberta={novo} resumo={p.sexo && `${p.treinosSemana} treinos por semana${p.metaCardio ? ` e ${n0(p.metaCardio)} min de cardio` : ''}`}><Opcoes nome="rotina" titulo="Fora do treino, seu dia é" de={Object.entries(ROTINAS).map(([k, [n]]) => [k, n])} sel={p.rotina} /><p className="apoio mt-2">Não conte o jiu-jitsu aqui: ele entra logo abaixo.</p><CamposAgenda /><div className="grade-2"><Campo id="treinosSemana" nome="Treinos por semana" type="number" inputMode="numeric" min="0" max="14" defaultValue={p.treinosSemana} /><Campo id="minutosTreino" nome="Minutos cada" type="number" inputMode="numeric" min="0" max="240" step="15" defaultValue={p.minutosTreino} /></div><Campo id="metaCardio" nome="Meta de cardio (min por semana)" type="number" inputMode="numeric" min="0" max="1000" step="5" placeholder="sem meta" defaultValue={p.metaCardio || ''} dica="Fora o jiu-jitsu. Minuto forte vale dois. A OMS pede 150 ou mais por semana, e o jiu-jitsu já conta nesse total." /><Opcoes nome="refeicoesDia" titulo="Refeições no cardápio" de={[[3, '3'], [4, '4'], [5, '5']]} sel={p.refeicoesDia} juntas /></Parte>
      <Parte titulo="O que você não come" resumo={marcados(p.evitar.filter((x) => EVITAR[x]))}><Opcoes nome="evitar" titulo="Fica fora do cardápio" de={Object.entries(EVITAR)} sel={p.evitar} varios /></Parte>
      <Parte titulo="Saúde" aberta={novo} resumo={marcados(p.condicoes)}><Opcoes nome="condicoes" titulo="Marque se tiver" de={Object.entries(CONDICOES)} sel={p.condicoes} varios /><p className="apoio mt-3">Com qualquer um destes, o app só registra e não monta dieta. É para a sua segurança.</p></Parte>
      {p.gastoMedido > 0 && <p className="aviso-caixa"><span>As metas usam o gasto medido em você: {n0(p.gastoMedido)} kcal.</span><button type="button" className="botao texto" onClick={() => { E.definirPerfil({ gastoMedido: 0 }); toast('Metas de volta para a fórmula.'); }}>Voltar para a fórmula</button></p>}
      <button className="botao largo alto salvar-perfil">Salvar e ver o plano</button></form>
  </div><div>
    <section className="cartao mt-3"><h3>Conta</h3><p role="status">{N.textoSituacao(N.obterSituacao())}</p>{u ? <><p className="apoio">{u.nome ?? u.email ?? ''}</p><div className="linha"><button type="button" className="botao secundario" onClick={() => N.sincronizar()}>Sincronizar agora</button><button type="button" className="botao texto" onClick={() => N.sair()}>Sair</button></div></> : <><button type="button" className="botao" onClick={() => N.entrar().catch((e) => toast((e as Error).message))}>Entrar com Google</button><p className="apoio mt-2">É a mesma conta do Tatame.</p></>}</section>
    <section className="cartao"><h3>Backup</h3><p className="apoio">Um arquivo com perfil, diário, medidas e alimentos seus. As fotos não entram.</p><div className="linha"><button type="button" className="botao secundario" onClick={() => baixar(`prato-${hoje()}.json`, E.exportar())}>Baixar backup</button><button type="button" className="botao texto" onClick={importar}>Trazer backup</button></div><a href="/jornada/#/copia">Cópia dos três apps, com as fotos se você quiser</a></section>
    <details className="cartao"><summary>Seus alimentos<span className="apoio">{meus.length + prontas.length}</span></summary><button className="botao secundario" type="button" onClick={()=>folhaReceita()}>Nova receita</button>{meus.length + prontas.length ? <ul className="lista">{meus.map((m) => <li key={m.id} className="linha sem-quebra"><Item nome={m.nome} meta={`${n0(m.kcal)} kcal em 100 g`} onClick={() => m.preparo ? folhaReceita({existente:m}) : folhaCadastro({ ...m, ...Object.fromEntries((['kcal', 'p', 'c', 'g', 'fibra'] as const).map((k) => [k, m[k] * m.porcao / 100])) }, () => toast('Alimento salvo. O que já está no diário não muda.'))} /><Redondo icone="lixo" nome={`Apagar ${m.nome}`} onClick={() => apagar('alimentos', m.id)} /></li>)}{prontas.map((m) => <li key={m.id} className="linha sem-quebra item-plano"><span className="corpo"><span className="nome">{m.nome}</span><br /><span className="meta">Refeição pronta · {n0(E.somar(m.itens).kcal)} kcal</span></span><Redondo icone="lixo" nome={`Apagar ${m.nome}`} onClick={() => apagar('prontas', m.id)} /></li>)}</ul> : <p className="vazio">Nada cadastrado.</p>}<button type="button" className="botao texto" onClick={() => folhaCadastro({}, () => toast('Alimento salvo.'))}>Cadastrar alimento</button></details>
    <details className="cartao"><summary>Seus dados</summary><ul className="dicas"><li>Diário, medidas e perfil ficam neste aparelho e, com login, na sua conta. Use um dispositivo de confiança. Os dados locais não são criptografados pelo Prato.</li><li>Fotos do corpo ficam só neste aparelho.</li><li>Foto de comida, de rótulo ou do corpo só sai daqui quando você pede uma leitura. Vai para a IA da Cloudflare, que diz não guardar nem usar para treinar.</li><li>A busca de produto manda só o código ou o nome digitado.</li></ul><button type="button" className="botao texto" onClick={() => { limparConversa(); toast('Conversa apagada. O diário continua igual.'); }}>Apagar a conversa deste aparelho</button>
      <button type="button" className="botao texto" onClick={async () => {
        if (!await confirmar('Apagar dados locais deste perfil?', 'Apaga diário, perfil, conversa e fotos do Prato deste aparelho e encerra a sessão ativa. Dados sem sincronização serão perdidos. A cópia na nuvem permanece.', 'Apagar')) return;
        try { await apagarTodas(); limparConversa(); await N.apagarLocal(); }
        catch { toast('Não foi possível concluir a limpeza. Confira o armazenamento e tente novamente.'); }
      }}>Apagar dados locais deste perfil</button></details>
    <a className="entrada" href="#/fontes"><span className="marca-ic"><Icone n="plano" /></span><span><strong>Fontes</strong><span className="desc">Os estudos por trás de cada número.</span></span><Icone n="seta" /></a>
  </div></div></>;
}
