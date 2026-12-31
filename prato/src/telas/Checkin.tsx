// Check-in: medir, fotografar e entender, em três passos curtos.
import { useEffect, useState, type FormEvent } from 'react';
import * as E from '../nucleo/estado.ts';
import * as F from '../nucleo/fotos.ts';
import { dataCurta, hoje } from '../../../public/js/nucleo/datas.js';
import { escolherFoto, lerNumero, n1 } from '../nucleo/util.ts';
import { resultado } from '../regras/checkin.ts';
import { Camera, temCamera } from '../pecas/Camera.tsx';
import { Campo, Icone } from '../pecas/base.tsx';
import { toast } from '../pecas/loja.ts';
import { LIMITES, medidaTorta } from './Corpo.tsx';
import { folhaRever } from './Rever.tsx';

const POSES = Object.entries(F.POSES) as [F.Pose, string][], CAMPOS = ['peso', 'cintura', 'pescoco', 'quadril'] as const;
export default function Checkin() {
  const pf = E.obter().perfil, h = hoje(), [passo, setPasso] = useState(1), [fotos, setFotos] = useState<F.FotoCorpo[]>([]), [camera, setCamera] = useState<F.Pose | null>(null), v = E.medidas().find((m) => m.data === h) ?? {} as Partial<Record<typeof CAMPOS[number], number>>;
  const carregar = () => F.listar().then(setFotos, () => setFotos([]));
  useEffect(() => { carregar(); }, []);
  const deHoje = (p: F.Pose) => fotos.find((f) => f.data === h && f.pose === p), anterior = (p: F.Pose) => fotos.filter((f) => f.pose === p && f.data < h).at(-1);
  const guardar = async (p: F.Pose, b: Blob) => { try { await F.guardar(h, p, await F.reduzir(b, 1280), E.ultima('peso')?.peso); await carregar(); } catch (e) { toast((e as Error).message || 'Não consegui guardar a foto.'); } };
  const doAparelho = async (p: F.Pose) => { const a = await escolherFoto(); if (a) await guardar(p, a); };
  const medir = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), d = Object.fromEntries(CAMPOS.map((k) => [k, lerNumero(f.get(k))] as const).filter(([, x]) => x > 0)), torta = medidaTorta(d);
    if (!d.cintura || !d.pescoco) { toast('Meça a cintura e o pescoço: é o que separa gordura de músculo.'); return; }
    if (torta) { toast(`Confira ${LIMITES[torta[0]][2]}: ${n1(torta[1])} parece errado.`); return; }
    E.medir(h, d); setPasso(2);
  };
  const campo = (k: typeof CAMPOS[number], nome: string, dica: string) => <Campo id={k} nome={nome} dica={dica} inputMode="decimal" defaultValue={v[k] ? n1(v[k]) : ''} />, r = passo === 3 ? resultado({ medidas: E.medidas(), hoje: h, objetivo: pf.objetivo, sexo: pf.sexo, altura: pf.altura }) : null;
  if (camera) return <Camera nome={F.POSES[camera]} fantasma={anterior(camera)?.blob ?? null} aoSair={(erro) => { const p = camera; setCamera(null); if (erro) { toast(erro, { texto: 'Escolher', fazer: () => { void doAparelho(p); } }); } }} aoTirar={(b) => { const p = camera; setCamera(null); void guardar(p, b); }} />;
  return <><a className="voltar" href="#/corpo"><Icone n="voltar" /> Corpo</a><h2 className="titulo-tela" tabIndex={-1}>Check-in</h2><ol className="passos" aria-label="Passos">{['Medir', 'Fotos', 'Resultado'].map((x, i) => <li key={x} aria-current={i + 1 === passo ? 'step' : undefined} data-feito={i + 1 < passo ? '' : undefined}>{x}</li>)}</ol>
    {passo === 1 && <form className="cartao" data-checkin noValidate onSubmit={medir}><p className="apoio">De manhã, em jejum e do mesmo jeito que da última vez.</p>{campo('peso', 'Peso (kg)', 'Depois do banheiro, com pouca roupa.')}{campo('cintura', 'Cintura (cm)', pf.sexo === 'm' ? 'Na parte mais fina, sem apertar.' : 'Na altura do umbigo, sem apertar.')}{campo('pescoco', 'Pescoço (cm)', 'Logo abaixo do pomo de adão.')}{pf.sexo !== 'h' && campo('quadril', 'Quadril (cm)', 'Na parte mais larga.')}<button className="botao largo mt-3">Seguir para as fotos</button></form>}
    {passo === 2 && <section className="cartao"><h3>Três fotos, se quiser</h3><p className="apoio">Ficam só neste aparelho. Mesma luz, mesma distância, do pescoço para baixo. Apoie o celular e use os 10 segundos. A foto anterior aparece por cima, para você repetir a posição.</p>
      <ul className="lista">{POSES.map(([p, nome]) => <li key={p} className="linha sem-quebra item-plano"><span className="corpo"><span className="nome">{deHoje(p) && <Icone n="check" />} {nome}</span><br /><span className="meta">{deHoje(p) ? 'feita hoje' : anterior(p) ? `última em ${dataCurta(anterior(p)!.data)}` : 'primeira'}</span></span><button type="button" className="botao secundario" data-pose={p} onClick={() => { if (temCamera()) setCamera(p); else void doAparelho(p); }}>{deHoje(p) ? 'Refazer' : 'Tirar'}</button></li>)}</ul>
      <button type="button" className="botao largo mt-3" data-resultado onClick={() => setPasso(3)}>{POSES.some(([p]) => deHoje(p)) ? 'Ver o resultado' : 'Pular e ver o resultado'}</button></section>}
    {r && <section className="cartao painel-plano" data-resultado-final><h3>{r.titulo}</h3><p>{r.texto}</p>{r.linhas.length > 0 && <dl className="soma">{r.linhas.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{x}</dd></div>)}</dl>}{r.desde && <p className="apoio">Comparado com {dataCurta(r.desde)}. A fita erra cerca de 1 cm: olhe a direção.</p>}
      <div className="linha">{r.ponto && <button type="button" className="botao" onClick={() => folhaRever([r.ponto!])}>Rever o plano</button>}<a className={r.ponto ? 'botao texto' : 'botao'} href="#/corpo">Ver as fotos lado a lado</a></div></section>}</>;
}
