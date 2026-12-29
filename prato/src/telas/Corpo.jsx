// Corpo: peso, fita e fotos. As fotos ficam só neste aparelho; a leitura por IA é a pedido, a cada vez.
import { useEffect, useMemo, useState } from 'react';
import * as E from '../nucleo/estado.js';
import * as F from '../nucleo/fotos.js';
import * as IA from '../nucleo/ia.js';
import { hoje, dataCurta, dataLonga, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { escolherFoto, lerNumero, n1 } from '../nucleo/util.js';
import { ERRO_FITA, gorduraFita, massaMagra, ritmoPeso, serieGordura, tendencia } from '../regras/corpo.js';
import { abrirFolha, fecharFolha, toast } from '../pecas/loja.js';
import { Aviso, Campo, confirmar, Icone, Redondo, Segmento } from '../pecas/base.jsx';

export const METODOS = { fita: 'fita métrica', balanca: 'balança de bioimpedância', dobras: 'dobras com adipômetro', dxa: 'exame DXA', outro: 'outro método' };
export const LIMITES = { peso: [30, 300, 'o peso'], cintura: [45, 200, 'a cintura'], pescoco: [25, 70, 'o pescoço'], quadril: [60, 200, 'o quadril'], gordura: [3, 65, 'a gordura'] };
/** Primeira medida fora do possível, ou undefined. */
export const medidaTorta = (d) => Object.entries(d).find(([k, v]) => v < LIMITES[k][0] || v > LIMITES[k][1]);

function Medir({ fita }) {
  const pf = E.obter().perfil, h = hoje(), v = E.medidas().find((m) => m.data === h) ?? {}, c = (k, nome, dica) => <Campo id={k} nome={nome} dica={dica} inputMode="decimal" defaultValue={v[k] ? n1(v[k]) : ''} />;
  return <form onSubmit={(e) => {
    e.preventDefault();
    const f = new FormData(e.target), data = f.get('data'), d = Object.fromEntries(Object.keys(LIMITES).map((k) => [k, lerNumero(f.get(k))]).filter(([, x]) => x > 0)), torta = medidaTorta(d);
    if (!Object.keys(d).length) { toast('Escreva ao menos uma medida.'); return; }
    if (torta) { toast(`Confira ${LIMITES[torta[0]][2]}: ${n1(torta[1])} parece errado.`); return; }
    if (!data || data > hoje()) { toast('Escolha uma data até hoje.'); return; }
    fecharFolha(); E.medir(data, { ...d, ...(d.gordura ? { metodo: f.get('metodo') } : {}) }); toast('Medida guardada.');
  }}><Campo id="data" nome="Data" type="date" max={h} defaultValue={h} />{c('peso', 'Peso (kg)', 'Ao acordar, depois do banheiro, sem roupa.')}
    <details open={fita}><summary>Fita métrica (cm)</summary><p className="apoio">Fita justa, sem apertar a pele, no fim de uma respiração normal.</p>{c('cintura', 'Cintura', pf.sexo === 'm' ? 'Na parte mais fina.' : 'Na altura do umbigo.')}{c('pescoco', 'Pescoço', 'Logo abaixo do pomo de adão.')}{pf.sexo !== 'h' && c('quadril', 'Quadril', 'Na parte mais larga.')}</details>
    <details><summary>Já tenho a gordura medida</summary><div className="grade-2">{c('gordura', 'Gordura (%)')}<div><label className="campo" htmlFor="metodo">Como mediu</label><select id="metodo" name="metodo" defaultValue={v.metodo}>{Object.entries(METODOS).filter(([k]) => k !== 'fita').map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div></div></details>
    <button className="botao largo mt-3">Salvar</button></form>;
}
const folhaMedir = (fita) => abrirFolha('Medir', <Medir fita={fita} />);
const mudanca = (l, campo, un) => { const a = l.filter((m) => m[campo] > 0); if (a.length < 2) return ''; const d = a.at(-1)[campo] - a[0][campo]; return `${Math.abs(d) < 0.05 ? 'igual' : `${d > 0 ? '+' : '−'}${n1(Math.abs(d))} ${un}`} desde ${dataCurta(a[0].data)}`; };
const Medida = ({ nome, valor, un, extra }) => <div className="medida"><p className="apoio sem-margem">{nome}</p><p className="num num-m">{valor ? <>{n1(valor)}{un !== '%' && ' '}<span className="de">{un}</span></> : '—'}</p><span className="apoio">{extra}</span></div>;

export default function Corpo() {
  const pf = E.obter().perfil, ms = E.medidas(), pesos = ms.filter((m) => m.peso), peso = pesos.at(-1), t = tendencia(pesos).at(-1), g = serieGordura(ms, pf)[0], uG = g?.pontos.at(-1), r = ritmoPeso(pesos, hoje()), cintura = E.ultima('cintura')?.cintura, magra = peso && uG && massaMagra(peso.peso, uG.valor);
  const linha = (m) => { const f = gorduraFita({ ...pf, ...m }); return [m.peso && `${n1(m.peso)} kg`, m.cintura && `cintura ${n1(m.cintura)}`, m.pescoco && `pescoço ${n1(m.pescoco)}`, m.quadril && `quadril ${n1(m.quadril)}`, f && `${n1(f)}% pela fita`, m.gordura && `${n1(m.gordura)}% (${METODOS[m.metodo] ?? 'outro'})`].filter(Boolean).join(' · '); };
  return <><div className="cabeca-tela"><h2 className="titulo-tela" tabIndex={-1}>Corpo</h2><span className="espaco" /><button type="button" className="botao" data-medir onClick={() => folhaMedir(false)}><Icone n="balanca" /> Medir</button></div>
    <div className="colunas"><div><section className="cartao"><div className="medidas"><Medida nome="Peso" valor={peso?.peso} un="kg" extra={peso ? `em ${dataCurta(peso.data)}` : 'sem registro'} /><Medida nome="Tendência" valor={t?.media} un="kg" extra={r ? `${r.semana > 0 ? '+' : '−'}${n1(Math.abs(r.semana))} kg por semana` : 'precisa de 4 pesagens em 10 dias'} /><Medida nome="Gordura" valor={uG?.valor} un="%" extra={uG ? `${METODOS[g.metodo] ?? 'outro método'}, ${dataCurta(uG.data)}` : 'meça com a fita'} /><Medida nome="Cintura" valor={cintura} un="cm" extra={mudanca(ms, 'cintura', 'cm')} /></div>
      {magra ? <><div className="composicao" role="img" aria-label={`Massa magra ${n1(magra)} quilos, gordura ${n1(peso.peso - magra)} quilos`}><span className="magra" style={{ flex: 100 - uG.valor }}>Massa magra {n1(magra)} kg</span><span className="gorda" style={{ flex: uG.valor }}>{n1(peso.peso - magra)} kg</span></div><p className="apoio">O resto é gordura. Suas metas saem da massa magra. {g.metodo === 'fita' && `A fita erra cerca de ${n1(ERRO_FITA[pf.sexo] ?? 3.6)} pontos: olhe a direção, e não o número de um dia.`}</p></> : <p className="apoio">Sem a gordura medida, o peso não separa músculo de gordura. Meça com a fita para as metas usarem a sua massa magra.</p>}
      <button type="button" className="botao secundario largo" data-fita onClick={() => folhaMedir(true)}>Medir com a fita</button></section>
      <details className="cartao"><summary>Todas as medidas</summary>{ms.length ? <ul className="lista">{[...ms].reverse().slice(0, 60).map((m) => <li key={m.data} className="linha sem-quebra item-plano"><span className="corpo"><span className="nome">{dataCurta(m.data)}</span><br /><span className="meta">{linha(m)}</span></span><Redondo icone="lixo" nome={`Apagar medida de ${dataCurta(m.data)}`} onClick={async () => { if (await confirmar('Apagar medida?', `Some tudo o que foi medido em ${dataLonga(m.data)}.`, 'Apagar')) E.excluir('medidas', E.lista('medidas').filter((x) => x.data === m.data).map((x) => x.id)); }} /></li>)}</ul> : <p className="vazio">Nenhuma medida ainda.</p>}</details></div>
      <div><section className="cartao"><h3>Fotos</h3><p className="apoio">Ficam só neste aparelho: não vão para a nuvem nem para o backup. Tire a cada 2 ou 4 semanas, na mesma luz, mesma distância e mesma roupa. Enquadre do pescoço para baixo.</p><Galeria /></section></div></div></>;
}

const Foto = ({ f }) => { const url = useMemo(() => URL.createObjectURL(f.blob), [f.blob]); useEffect(() => () => URL.revokeObjectURL(url), [url]); return <img src={url} alt={`${F.POSES[f.pose]}, ${dataCurta(f.data)}`} />; };
function Galeria() {
  const [todas, setTodas] = useState(null), [pose, setPose] = useState('frente'), [par, setPar] = useState([null, null]), [leitura, setLeitura] = useState(null);
  const carregar = () => F.listar().then(setTodas, () => setTodas('bloqueado'));
  useEffect(() => { carregar(); }, []);
  if (!todas) return <p className="carregando">Abrindo…</p>;
  if (todas === 'bloqueado') return <p className="vazio">Este navegador não deixou guardar fotos (modo privado costuma bloquear).</p>;
  const l = todas.filter((f) => f.pose === pose), antes = l.find((f) => f.id === par[0]) ?? l[0], depois = l.find((f) => f.id === par[1]) ?? l.at(-1), fotos = l.length > 1 ? [...new Set([antes, depois])] : l;
  const irPara = (p) => { setPose(p); setPar([null, null]); setLeitura(null); };
  const tirar = async (p) => {
    const a = await escolherFoto(), h = hoje();
    if (!a || (todas.some((f) => f.data === h && f.pose === p) && !await confirmar('Trocar a foto de hoje?', `Já existe uma foto de ${F.POSES[p].toLowerCase()} de hoje.`, 'Trocar'))) return;
    try { await F.guardar(h, p, await F.reduzir(a, 1280), E.ultima('peso')?.peso); toast('Foto guardada neste aparelho.'); irPara(p); carregar(); } catch (e) { toast(e.message || 'Não consegui guardar a foto.'); }
  };
  const pedir = async () => {
    const varias = fotos.length > 1;
    if (!await confirmar('Enviar para a IA?', `${varias ? 'As duas fotos saem' : 'A foto sai'} deste aparelho e ${varias ? 'vão' : 'vai'} para a IA da Cloudflare, junto com peso, altura e cintura. A Cloudflare diz que não guarda nem usa para treinar. Seu nome e seu e-mail não vão na mensagem.`, 'Enviar')) return;
    setLeitura({ lendo: true });
    try {
      const pf = E.obter().perfil, ms = E.medidas(), perto = (d) => ms.filter((m) => Math.abs(diferencaDias(m.data, d)) <= 7), g = serieGordura(ms, pf)[0]?.pontos.at(-1);
      setLeitura(await IA.lerCorpo(await Promise.all(fotos.map(async (f) => ({ data: f.data, pose: F.POSES[f.pose], foto: await F.paraTexto(await F.reduzir(f.blob, 900)) }))), { sexo: pf.sexo === 'h' ? 'homem' : pf.sexo === 'm' ? 'mulher' : '', altura_cm: pf.altura, objetivo: pf.objetivo, gordura_pela_fita: g?.valor, treinos_por_semana: pf.treinosSemana, medidas: fotos.flatMap((f) => perto(f.data).slice(-1).map((m) => ({ data: m.data, peso: m.peso, cintura: m.cintura }))) }));
    } catch (e) { setLeitura({ erro: e.message }); }
  };
  const Lista = ({ titulo, l: x }) => x?.length > 0 && <><h4>{titulo}</h4><ul>{x.map((y) => <li key={y}>{y}</li>)}</ul></>;
  const escolha = (i, nome) => <label className="campo">{nome}<select value={(i ? depois : antes).id} onChange={(e) => setPar(i ? [antes.id, e.target.value] : [e.target.value, depois.id])}>{l.map((f) => <option key={f.id} value={f.id}>{dataCurta(f.data)}</option>)}</select></label>;
  return <><div className="poses">{Object.entries(F.POSES).map(([k, n]) => <button key={k} type="button" className="botao discreto" data-tirar={k} onClick={() => tirar(k)}><Icone n="camera" /> {n}</button>)}</div>
    {todas.length > 0 && <Segmento className="mt-3" rotulo="Pose" opcoes={Object.entries(F.POSES)} valor={pose} aoEscolher={irPara} />}
    {l.length > 1 ? <div><div className="grade-2">{escolha(0, 'Antes')}{escolha(1, 'Depois')}</div><div className="lado-a-lado">{[antes, depois].map((f, i) => <figure key={i}><Foto f={f} /><figcaption>{dataCurta(f.data)}{f.peso && ` · ${n1(f.peso)} kg`}</figcaption></figure>)}</div></div> : l.length ? <figure className="foto-unica"><Foto f={l[0]} /><figcaption>{dataCurta(l[0].data)}. Com a próxima foto desta pose, aparece a comparação.</figcaption></figure> : <p className="vazio">Nenhuma foto {todas.length ? 'desta pose' : 'ainda'}. A primeira é o seu ponto de partida.</p>}
    {l.length > 0 && <div className="linha mt-3"><button type="button" className="botao" data-ler disabled={leitura?.lendo} onClick={pedir}>{leitura?.lendo ? 'Lendo…' : 'Pedir leitura da IA'}</button><button type="button" className="botao perigo" onClick={async () => { const x = fotos.at(-1); if (await confirmar('Apagar foto?', `A foto de ${dataLonga(x.data)} some deste aparelho e não tem como voltar.`, 'Apagar')) { await F.excluir(x.id); carregar(); } }}>Apagar foto</button></div>}
    <div aria-live="polite">{leitura?.erro && <Aviso>{leitura.erro}</Aviso>}{leitura && !leitura.lendo && !leitura.erro && <div className="leitura"><p><strong>{leitura.faixa ? `Faixa de gordura pela foto: ${leitura.faixa[0]} a ${leitura.faixa[1]}%` : 'Não deu para estimar a gordura por esta foto.'}</strong></p><Lista titulo="O que aparece" l={leitura.observacoes} /><Lista titulo="O que mudou" l={leitura.mudancas} /><Lista titulo="O que tentar" l={leitura.sugestoes} /><p className="apoio">{leitura.limites} Leitura de IA, com margem grande: não entra nos gráficos nem muda o plano. A fita é mais confiável.</p></div>}</div></>;
}
