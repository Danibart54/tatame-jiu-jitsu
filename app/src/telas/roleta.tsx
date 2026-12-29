// Roleta do professor: gira, sai uma técnica do exame e o aluno tem 60 segundos e uma chance.
import { base, nomeBloco, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { avisar } from '@tatame/nucleo/leitor.js';
import * as S from '@tatame/regras/simulado.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Tela } from '../casca/Tela';
import { Conferir } from '../pecas/Conferir';
import { parado, TopoJogo, TreinoLivre } from '../pecas/Jogo';
import { Atalho, Barra, Botao, Chip, cx, Selo } from '../pecas/pecas';

const FILTROS = { tudo: 'Roteiro todo', obrigatorias: 'Só obrigatórias', faltaram: 'Onde travei' };
type Vez = { id: string; fase: 'girando' | 'pronta' | 'valendo' | 'conferir'; acabou?: boolean; r?: string };
const recentes: string[] = [];
let ultima: Vez | null = null;

// Setores de 36 graus, um por bloco do exame. O ponteiro fica em cima.
const ponto = (g: number, r: number) => [100 + r * Math.sin((g * Math.PI) / 180), 100 - r * Math.cos((g * Math.PI) / 180)].map((x) => x.toFixed(2)).join(' ');
const Roda = ({ giro }: { giro: number }) => (
  <div className="roleta" aria-hidden="true"><svg viewBox="0 0 200 200" style={{ transform: `rotate(${giro}deg)` }}>
    {Array.from({ length: 10 }, (_, i) => <g key={i}><path className={`setor s${i % 2}`} d={`M100 100 L${ponto(i * 36 - 18, 96)} A96 96 0 0 1 ${ponto(i * 36 + 18, 96)} Z`} /><text x="100" y="26" textAnchor="middle" transform={`rotate(${i * 36} 100 100)`} style={{ fill: i % 2 ? 'var(--sobre-sol)' : 'var(--sobre-placa)' }}>{i + 1}</text></g>)}
    <circle className="miolo" cx="100" cy="100" r="20" /></svg><span className="ponteiro" /></div>
);

function Relogio({ acabar }: { acabar: () => void }) {
  const [falta, setFalta] = useState(S.SEGUNDOS_ROLETA), fim = useRef(acabar);
  fim.current = acabar;
  useEffect(() => {
    const ate = Date.now() + S.SEGUNDOS_ROLETA * 1000;
    let trava: any = null, vivo = true, antes = S.SEGUNDOS_ROLETA;
    // Com o celular no chão, a tela não pode apagar no meio.
    (navigator as any).wakeLock?.request('screen').then((x: any) => { if (vivo) trava = x; else x.release(); }).catch(() => {});
    const id = setInterval(() => {
      const f = Math.max(0, Math.ceil((ate - Date.now()) / 1000));
      if (f === 10 && antes !== 10) avisar('10 segundos');
      antes = f;
      setFalta(f);
      if (!f) { clearInterval(id); navigator.vibrate?.([200, 100, 200]); fim.current(); avisar('Tempo!'); }
    }, 250);
    return () => { vivo = false; clearInterval(id); trava?.release().catch(() => {}); };
  }, []);
  return <><p className={cx('relogio', falta <= 10 && 'fim')} role="timer" aria-label="Segundos restantes">{falta}</p><Barra parte={falta / S.SEGUNDOS_ROLETA} /></>;
}

export default function Roleta() {
  // Quem saiu no meio perdeu a vez: a chance é uma só.
  const [vez, setVez] = useState<Vez | null>(() => (ultima?.fase === 'conferir' ? ultima : null)), [giro, setGiro] = useState(0), [filtro, setFiltro] = useState<keyof typeof FILTROS>('tudo'), casa = useRef<HTMLDivElement>(null), primeira = useRef(true);
  ultima = vez;
  const simulados: any[] = E.obter().jogos.simulados, faltam = S.faltaram(simulados, base.tecnicas).length, giradas = simulados.filter((s) => s.roleta), usa = filtro === 'faltaram' && !faltam ? 'tudo' : filtro;
  useLayoutEffect(() => { if (primeira.current) { primeira.current = false; return; } scrollTo(0, 0); casa.current!.querySelector<HTMLElement>(vez?.r ? '[data-girar]' : '[data-foco]')?.focus({ preventScroll: true }); }, [vez?.fase, vez?.r]);
  useEffect(() => { if (vez?.fase !== 'girando') return; const id = setTimeout(() => setVez({ ...vez, fase: 'pronta' }), parado() ? 300 : 2900); return () => clearTimeout(id); }, [vez]);
  const girar = () => {
    const id: string = S.girar(base.tecnicas, simulados, usa, Date.now(), recentes) ?? S.girar(base.tecnicas, simulados, 'tudo', Date.now(), recentes);
    recentes.push(id); if (recentes.length > 5) recentes.shift();
    setVez({ id, fase: 'girando' });
    const alvo = -(tecnica(id).bloco - 1) * 36;
    // A roda aparece parada e só então gira, senão não há transição.
    requestAnimationFrame(() => requestAnimationFrame(() => setGiro((g) => g - ((((g - alvo) % 360) + 360) % 360) + (parado() ? 0 : 1800))));
  };
  const casca = (conteudo: React.ReactNode) => <Tela estreita><div ref={casa} className="simulado"><TopoJogo />{conteudo}</div></Tela>;
  if (!vez) return casca(<>
    <h2 className="titulo-tela" tabIndex={-1} data-foco>Roleta do professor</h2><p>Sai uma técnica do exame. Você tem {S.SEGUNDOS_ROLETA} segundos e uma chance de demonstrar.</p><Roda giro={giro} />
    <div className="chips" role="group" aria-label="O que pode sair">{(Object.entries(FILTROS) as any).filter(([k]: any) => k !== 'faltaram' || faltam).map(([k, r]: any) => <Chip key={k} data-filtro={k} marcado={k === usa} onClick={() => setFiltro(k)}>{r}</Chip>)}</div>
    <Botao largo alto className="mt-4" data-girar onClick={girar}>Girar</Botao>
    {!!giradas.length && <p className="apoio">{giradas.length === 1 ? 'Última girada' : `Últimas ${giradas.length} giradas`}: {giradas.filter((s) => s.itens[0].r === 'fez').length} de {giradas.length} {giradas.length === 1 ? 'feita inteira' : 'feitas inteiras'}.</p>}
    <p className="apoio"><strong>Sozinho:</strong> faça devagar, no ar, e fale os passos. <strong>Com parceiro:</strong> solte ao primeiro sinal. Quedas, só no tatame e com parceiro.</p>
    <TreinoLivre>Treino livre: não conta para a meta. O que travar entra no reforço do plano do exame.</TreinoLivre></>);
  if (vez.fase === 'girando') return casca(<><h2 className="titulo-tela" tabIndex={-1} data-foco>Girando…</h2><Roda giro={giro} /></>);
  const t = tecnica(vez.id);
  return casca(<>
    {vez.acabou && <Selo tom="sol" className="mb-2">Tempo!</Selo>}
    <p className="apoio m-0">Bloco {t.bloco} · {nomeBloco(t.bloco)}{t.obrigatoria && <> · <strong>obrigatória</strong></>}</p><h2 className="titulo-tela !mt-2" tabIndex={-1} data-foco>{t.nome}</h2><p>Começa em: <strong>{t.posicao_partida}</strong></p>
    {t.seguranca && <p className="simulado-cuidado"><strong>Cuidado:</strong> {t.seguranca}</p>}
    {vez.fase === 'pronta' && <><p>Prepare o espaço ou o parceiro. O relógio só começa quando você tocar.</p><Botao largo alto data-valendo onClick={() => setVez({ ...vez, fase: 'valendo' })}>Valendo, {S.SEGUNDOS_ROLETA} segundos</Botao></>}
    {vez.fase === 'valendo' && <><Relogio acabar={() => setVez({ ...vez, fase: 'conferir', acabou: true })} /><Botao largo alto className="mt-4" data-terminei onClick={() => setVez({ ...vez, fase: 'conferir' })}>Terminei</Botao></>}
    {vez.fase === 'conferir' && <><Conferir t={t} />
      {vez.r ? <div className="mt-4"><p role="status"><strong>{(S.RESULTADOS as any)[vez.r]}.</strong> {vez.r === 'fez' ? 'Mais uma do exame na mão.' : 'Ela entra no reforço do plano do exame.'}</p><div className="flex flex-wrap gap-2"><Botao data-girar onClick={girar}>Girar de novo</Botao><Atalho tom="contorno" href={`#/tecnica/${t.id}`}>Ver a técnica</Atalho></div></div>
        : <><h3 id="q-como" className="mt-4">Como foi?</h3><div className="simulado-respostas" role="group" aria-labelledby="q-como">{Object.entries(S.RESULTADOS).map(([k, r]) => <Botao key={k} tom="contorno" alto data-r={k} onClick={() => { E.registrarSimulado([{ id: vez.id, r: k }], true); setVez({ ...vez, r: k }); }}>{r as string}</Botao>)}</div></>}</>}
  </>);
}
