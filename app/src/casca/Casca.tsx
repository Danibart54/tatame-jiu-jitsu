import * as E from '@tatame/nucleo/estado.js';
import { ROTAS } from '@tatame/nucleo/rotas.js';
import * as S from '@tatame/nucleo/sincronizacao.js';
import { toast } from '@tatame/nucleo/ui.js';
import { aoChegarVersao, temVersaoNova } from '@tatame/nucleo/versao.js';
import { useSyncExternalStore, type ReactNode } from 'react';
import { useEstado } from '../base/estado';
import { irPara, useRota } from '../base/rota';
import { Icone } from '../pecas/Icone';
import { cx } from '../pecas/pecas';
import { abrirBusca, Busca } from './Busca';

const ABAS = [['hoje', 'Hoje'], ['estudar', 'Estudar'], ['jogar', 'Jogar'], ['calendario', 'Calendário'], ['progresso', 'Progresso']];

// ---------- conta ----------
let situacao = { n: 0, sit: null as any };
const ouvintes = new Set<() => void>();
export const avisarConta = (sit: any) => { situacao = { n: situacao.n + 1, sit }; ouvintes.forEach((f) => f()); };
export function useConta() {
  const { sit } = useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => situacao);
  return { ligada: S.configurada(), usuario: S.usuarioAtual() as any, situacao: sit };
}
export async function entrarComGoogle() {
  try { await S.entrar(); } catch (e) { toast((e as Error).message); }
}

const Marca = () => (
  <a href="#/hoje" aria-label="Tatame, ir para Hoje" onClick={() => { if (location.hash === '#/hoje') scrollTo(0, 0); }} className="flex min-h-11 items-center gap-2.5 text-inherit no-underline">
    {/* A mesma faixa com nó do ícone instalado no celular. */}
    <svg viewBox="0 0 80 50" aria-hidden="true" className="w-11 shrink-0"><g fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeWidth="2"><path d="M4 8Q21 14 38 13Q58 13 76 7L78 19Q61 24 41 23Q18 25 2 20Z" /><path d="M36 16Q19 25 7 40L17 47Q26 33 44 23L64 46L74 39Q65 25 45 16Z" /><path d="M28 11L44 7L53 16L45 28L31 25Z" stroke="#0B1E46" /><path d="M32 23L44 9M38 26L50 13M6 11L24 15M56 16L74 11M19 35L27 28" fill="none" stroke="#0B1E46" strokeWidth="1.3" /><path d="M57.7 38.8L68.1 31.5Q70.2 33.7 72.1 36.2L61.8 43.4Z" fill="#E5323E" stroke="none" /></g></svg>
    <span className="letreiro text-[1.375rem]">Tatame</span>
  </a>
);

function Seguidos({ className }: { className?: string }) {
  const s = E.sequenciaDias();
  return (
    <a id="ofensiva" href="#/progresso" data-feito={String(s.hojeFeito)} aria-label={`Ofensiva: ${s.atual} ${s.atual === 1 ? 'dia' : 'dias'}${s.hojeFeito ? ', hoje já conta' : s.atual ? ', faça hoje para não perder um' : ''}`}
      className={cx('flex min-h-11 items-center gap-1.5 rounded-controle px-2.5 no-underline', s.hojeFeito ? 'bg-sol text-sobre-sol' : 'text-inherit shadow-[inset_0_0_0_1.5px_rgb(255_255_255/.45)]', className)}>
      <Icone nome="chama" className="size-5" grosso={2.4} /><span className="digito pt-1 text-[1.625rem]">{s.atual}</span>
    </a>
  );
}

function Conta({ inteira }: { inteira?: boolean }) {
  const { ligada, usuario } = useConta();
  if (!ligada) return null;
  const nome = usuario?.nome ?? usuario?.email ?? '';
  return (
    <button type="button" title={usuario?.email ?? 'Entrar com Google para salvar o progresso na nuvem'} aria-label={usuario ? `Conta: ${nome}. Abrir ajustes da conta` : 'Entrar com Google'}
      onClick={() => (usuario ? irPara('#/progresso#ajustes') : entrarComGoogle())}
      className={cx('flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-controle font-semibold hover:bg-white/15', inteira && 'justify-start px-3')}>
      {usuario ? <span className="letreiro grid size-8 place-items-center rounded-[4px] bg-white text-base text-[#0B1E46]">{nome.trim().charAt(0).toUpperCase()}</span> : <Icone nome="pessoa" />}
      {inteira && <span className="truncate">{usuario ? nome.split(' ')[0] : 'Entrar com Google'}</span>}
    </button>
  );
}

const Recado = () => {
  const { situacao: sit } = useConta();
  const mostra = sit && !['desligado', 'saiu'].includes(sit.estado);
  return <span id="sync-info" role="status" data-estado={sit?.estado} className={cx(sit?.estado === 'erro' ? 'block bg-erro-suave px-4 py-2 text-sm text-erro' : 'visual-oculto')}>{mostra ? S.textoSituacao(sit) : ''}</span>;
};

const NAVE = 'bg-[#0B1E46] text-white [--foco:#FFC72E]';

/** A versão nova já está no aparelho; entra na troca de tela ou neste botão. */
function VersaoNova() {
  const pronta = useSyncExternalStore(aoChegarVersao as (f: () => void) => () => void, temVersaoNova);
  return <div role="status">{pronta && <p className="fixed inset-x-2 bottom-[calc(var(--altura-abas)+env(safe-area-inset-bottom)+8px)] z-30 m-0 flex items-center justify-between gap-x-3 rounded-peca bg-sol px-4 py-1 font-semibold text-sobre-sol shadow-lg lg:right-6 lg:bottom-6 lg:left-auto" data-versao-nova>Versão nova pronta.<button type="button" className="min-h-11 cursor-pointer font-bold underline underline-offset-4" onClick={() => location.reload()}>Atualizar agora</button></p>}</div>;
}

export function Casca({ children }: { children: ReactNode }) {
  useEstado();
  const { rota } = useRota(), aba = (ROTAS as Record<string, string>)[rota];
  const s = E.resumoSemana();
  const abas = (deitada: boolean) => ABAS.map(([id, nome]) => {
    const aqui = id === aba;
    return (
      <a key={id} href={`#/${id}`} data-aba={id} aria-current={aqui ? 'page' : undefined}
        className={cx('relative flex items-center no-underline', deitada ? 'min-h-0 flex-1 flex-col justify-center gap-1 text-[.6875rem] font-semibold min-[375px]:text-xs' : 'min-h-12 gap-3 rounded-controle px-3 text-[1.0625rem] font-semibold',
          aqui ? (deitada ? 'text-white' : 'bg-sol text-sobre-sol') : 'text-[#C9D5F2] hover:text-white')}>
        <span className={cx('grid place-items-center', deitada && 'h-8 w-13 rounded-[5px] transition-colors', deitada && aqui && 'bg-sol text-sobre-sol')}><Icone nome={id} className="size-[22px]" /></span>{nome}
      </a>
    );
  });
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[236px_minmax(0,1fr)]">
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')!.focus(); }}>Pular para o conteúdo</a>
      <header className={cx(NAVE, 'sticky top-0 z-30 flex items-center gap-1 px-3 pt-[env(safe-area-inset-top)] lg:h-dvh lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-y-auto lg:p-4')}>
        <h1 className="m-0 flex-1 py-1.5 lg:mb-5 lg:flex-none"><Marca /></h1>
        <button type="button" onClick={abrirBusca} aria-label="Buscar técnica ou tela" className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-3 rounded-controle hover:bg-white/15 lg:mb-4 lg:justify-start lg:bg-white/12 lg:px-3">
          <Icone nome="busca" className="size-[22px]" /><span className="hidden flex-1 text-left font-medium text-[#DCE5FA] lg:block">Buscar</span><kbd className="hidden rounded-[3px] bg-white/15 px-1.5 py-0.5 font-sans text-xs lg:block">Ctrl K</kbd>
        </button>
        <nav aria-label="Seções" className="hidden flex-col gap-1 lg:flex">{abas(false)}</nav>
        <div className="flex items-center gap-1 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-3 lg:pt-6">
          <div className="hidden lg:grid lg:gap-1 lg:text-[#DCE5FA]" aria-label="Sua semana" role="group">
            {([['Treinos', s.treinos, s.metaTreinos], ['Estudos', s.estudos, s.metaEstudos], ...(s.metaMobilidade ? [['Mobilidade', s.mobilidade, s.metaMobilidade]] : [])] as [string, number, number][]).map(([nome, n, meta]) => (
              <p key={nome} className="m-0 flex items-baseline justify-between px-1 text-sm">{nome}<span className="digito text-xl text-white">{n}/{meta}</span></p>
            ))}
          </div>
          <Seguidos className="lg:justify-center" />
          <span className="lg:hidden"><Conta /></span><span className="hidden lg:block"><Conta inteira /></span>
        </div>
      </header>
      <div className="min-w-0 pb-[calc(var(--altura-abas)+env(safe-area-inset-bottom)+32px)]">
        <VersaoNova />
        <Recado />
        {children}
      </div>
      <nav aria-label="Seções do app" className={cx(NAVE, 'fixed inset-x-0 bottom-0 z-30 flex h-[calc(var(--altura-abas)+env(safe-area-inset-bottom))] px-1 pb-[env(safe-area-inset-bottom)] lg:hidden')}>{abas(true)}</nav>
      <Busca />
    </div>
  );
}
