// Peças que se repetem: ícones, folha, avisos, prato do dia, barras e campos.
import { useEffect, useRef } from 'react';
import { avisos, fecharFolha, folha, tirarAviso, usar, abrirFolha } from './loja.js';
import { n0 } from '../nucleo/util.js';

const TRACOS = {
  hoje: 'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10', conversa: 'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12.500h5', plano: 'M6 5H5v16h14V5h-1M9 3h6v4H9zM8.500 12h7M8.500 16h5', corpo: 'M12 3a2 2 0 1 0 .01 0M4 11l8-1.500 8 1.500M12 9.500V15M12 15l-5 6M12 15l5 6', evolucao: 'M3 20h18M4 15l5-5 4 3 7-8M15 5h5v5',
  mais: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 1 0 .01 0', enviar: 'M4 12l16-8-6 16-3-7z', lixo: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', agua: 'M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z', seta: 'M9 6l6 6-6 6', voltar: 'M15 6l-6 6 6 6',
  trocar: 'M4 8h13l-3-3M20 16H7l3 3', check: 'M5 12.500l4.500 4.500L19 7.500', codigo: 'M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14', balanca: 'M4 5h16v15H4zM8 9q4-3 8 0l-3 3h-2z', compras: 'M3 4h3l2 11h10l2-8H7M9 19.500v.01M17 19.500v.01', alerta: 'M12 4L2.500 20h19zM12 10v5M12 17.500v.01', pessoa: 'M12 4a4 4 0 1 0 .01 0M4 21q1-7 8-7t8 7',
};
export const Icone = ({ n }) => <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d={TRACOS[n]} /></svg>;

/** Botão redondo só com ícone: o nome é obrigatório, para quem usa leitor de tela. */
export const Redondo = ({ icone, nome, href, className = '', ...r }) => {
  const p = { className: `icone-botao ${className}`.trim(), 'aria-label': nome, ...r };
  return href ? <a href={href} {...p}><Icone n={icone} /></a> : <button type="button" {...p}><Icone n={icone} /></button>;
};
export const Item = ({ nome, meta, fim, ...r }) => <button type="button" className="item" {...r}><span className="corpo"><span className="nome">{nome}</span>{meta && <><br /><span className="meta">{meta}</span></>}</span>{fim}</button>;
export const Campo = ({ id, nome, dica, ...r }) => <div><label className="campo" htmlFor={id}>{nome}</label><input id={id} name={id} type="text" autoComplete="off" aria-describedby={dica ? `${id}-d` : undefined} {...r} />{dica && <p className="apoio" id={`${id}-d`}>{dica}</p>}</div>;
/** Escolha entre poucas opções, sempre à vista. */
export const Segmento = ({ rotulo, opcoes, valor, aoEscolher, dado, className = '' }) => <div className={`segmento ${className}`.trim()} role="group" aria-label={rotulo}>{opcoes.map(([v, n]) => <button key={v} type="button" className="chip" aria-pressed={v === valor} {...(dado ? { [`data-${dado}`]: v } : {})} onClick={() => aoEscolher(v)}>{n}</button>)}</div>;
export const Aviso = ({ children }) => <p className="aviso-caixa"><Icone n="alerta" /><span>{children}</span></p>;

export function Folha() {
  const f = usar(folha), ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (f && !d.open) d.showModal();
    if (!f && d.open) d.close();
    if (f) d.scrollTop = 0;
  }, [f]);
  return <dialog className="folha" id="folha" ref={ref} aria-labelledby={f ? 'folha-titulo' : undefined} onCancel={(e) => { e.preventDefault(); fecharFolha(); }} onClick={(e) => { if (e.target === ref.current) fecharFolha(); }}>
    {f && <div key={f.id}><div className="folha-topo"><h2 id="folha-titulo">{f.titulo}</h2><Redondo icone="x" nome="Fechar" data-fechar onClick={fecharFolha} /></div><div className="folha-conteudo">{f.conteudo}</div></div>}
  </dialog>;
}
export const Avisos = () => <div className="toasts" role="status" aria-live="polite">{usar(avisos).map((a) => <div className="toast" key={a.id}>{a.texto}{a.acao && <button type="button" className="toast-acao" onClick={() => { tirarAviso(a.id); a.acao.fazer(); }}>{a.acao.texto}</button>}</div>)}</div>;

/** Pergunta de sim ou não. */
export const confirmar = (titulo, texto, sim) => new Promise((ok) => {
  let r = false;
  abrirFolha(titulo, <><p>{texto}</p><div className="linha"><button type="button" className="botao" data-sim onClick={() => { r = true; fecharFolha(); }}>{sim}</button><button type="button" className="botao discreto" onClick={fecharFolha}>Cancelar</button></div></>, () => ok(r));
});

// ---------- o prato do dia ----------
export const MACROS = [['p', 'Proteína'], ['c', 'Carboidrato'], ['g', 'Gordura']];
const ponto = (r, g) => { const a = (g - 90) * Math.PI / 180; return `${(120 + r * Math.cos(a)).toFixed(1)} ${(120 + r * Math.sin(a)).toFixed(1)}`; };
/** Fatia de uma rosca, de `r0` até `r1`, entre dois ângulos. */
const fatia = (r0, r1, a, b) => `M${ponto(r0, a)}L${ponto(r1, a)}A${r1} ${r1} 0 0 1 ${ponto(r1, b)}L${ponto(r0, b)}A${r0} ${r0} 0 0 0 ${ponto(r0, a)}Z`;
/**
 * O prato visto de cima. A borda conta as calorias; cada terço enche do meio para fora com um nutriente
 * (a área pintada é proporcional). O número do meio diz o que falta ou o que passou.
 */
export function PratoDoDia({ tem, metas }) {
  const f = Math.min(1, tem.kcal / metas.kcal), r = 107, c = 2 * Math.PI * r, r0 = 45, r1 = 90;
  return <svg className={`prato${tem.kcal > metas.kcal * 1.05 ? ' passou' : ''}`} viewBox="0 0 240 240" role="img" aria-label={`Prato do dia: ${n0(tem.kcal)} de ${n0(metas.kcal)} quilocalorias`}>
    <circle className="louca" cx="120" cy="120" r="118" /><circle className="borda" cx="120" cy="120" r={r} />
    <circle className="cheio" cx="120" cy="120" r={r} strokeDasharray={`${(c * f).toFixed(1)} ${c.toFixed(1)}`} strokeOpacity={f > 0.005 ? 1 : 0} transform="rotate(-90 120 120)" /><circle className="vinco" cx="120" cy="120" r="96" />
    {MACROS.map(([k], i) => { const x = Math.min(1, tem[k] / metas[k] || 0), a = i * 120 + 1.5, b = (i + 1) * 120 - 1.5; return <g key={k}><path className="vaga" data-k={k} d={fatia(r0, r1, a, b)} />{x > 0.02 && <path data-k={k} d={fatia(r0, Math.sqrt(r0 ** 2 + x * (r1 ** 2 - r0 ** 2)), a, b)} />}</g>; })}
    <text x="120" y="126" className="prato-num">{n0(Math.abs(metas.kcal - tem.kcal))}</text><text x="120" y="143" className="prato-rot">{tem.kcal > metas.kcal ? 'kcal acima' : 'kcal faltam'}</text>
  </svg>;
}
export const Trilho = ({ f }) => <span className="trilho" aria-hidden="true"><i style={{ width: `${Math.min(100, f * 100).toFixed(1)}%` }} /></span>;
export const Macro = ({ k, nome, tem, meta }) => <div className="macro" data-k={k}><div className="macro-nomes"><span>{nome}</span><span><strong>{n0(tem)}</strong> / {n0(meta)} g</span></div><Trilho f={tem / meta} /></div>;
export const MarcaPrato = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 12V4.500a7.500 7.500 0 0 1 6.500 11.250z" fill="var(--m-p)" /><path d="M12 12l6.500 3.750a7.500 7.500 0 0 1-13 0z" fill="var(--m-c)" /><path d="M12 12L5.500 15.750A7.500 7.500 0 0 1 12 4.500z" fill="var(--m-g)" /></svg>;
