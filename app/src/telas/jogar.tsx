import {Arbitro} from '../pecas/Competir'
// Área Jogar: o tatame de encaixe, com um jogo em cada peça. Tudo é treino livre.
import * as B from '@tatame/jogos/baralho.js';
import { DECISOES } from '@tatame/jogos/cena.js';
import { baralhoAtual, tipoCarta } from '@tatame/jogos/meu-baralho.js';
import { descobertas } from '@tatame/jogos/regra-do-dia.js';
import { base, posicaoDoTexto, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { lazy, Suspense, useState } from 'react';
import { useEstado } from '../base/estado';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, cx, ItemTecnica, Peca, Selo } from '../pecas/pecas';
import { RegraDoDia } from './regra';

const Simulado3D = lazy(() => import('./exame3d'));
export const Forca = ({ n }: { n: number }) => <span className="forca" role="img" aria-label={`Força ${n} de 3`}>{[1, 2, 3].map((i) => <i key={i} className={cx(i <= n && 'cheia')} />)}</span>;

export function Chefao({ comBotao }: { comBotao?: boolean }) {
  const { chefe, aberto, semana }: any = B.chefeDaSemana(hoje()), { jogos, progresso }: any = E.obter();
  const lutas = jogos.partidas.filter((p: any) => p.semana === semana && p.rival === chefe.id), venceu = lutas.some((p: any) => p.venceu);
  return (
    <Peca titulo="Chefão da semana" ao_lado={<Selo tom={venceu ? 'certo' : 'sol'}>{venceu ? 'Vencido' : aberto ? 'Aberto até domingo' : 'Abre na sexta'}</Selo>}>
      <p className="letreiro mb-3 text-[1.75rem]">{chefe.nome}</p><p>{chefe.plano}</p><p className="apoio">{chefe.dica}</p>
      <h4>Estude antes</h4><ul className="lista">{chefe.estudo.map((id: string) => <li key={id}><ItemTecnica t={tecnica(id)} meta={(progresso[id]?.aprovacoes ?? 0) > 0 ? 'Aprovada no quiz' : 'Ainda não aprovada no quiz'} /></li>)}</ul>
      {!!lutas.length && <p className="apoio">{lutas.length === 1 ? '1 luta' : `${lutas.length} lutas`} nesta semana. Perder não tira nada.</p>}
      {comBotao && (aberto ? <Atalho largo alto className="mt-3" href="#/luta/chefe">Enfrentar</Atalho> : <p className="mt-3 mb-0"><strong>A luta abre na sexta-feira.</strong> Até lá, treine com o baralho.</p>)}
    </Peca>
  );
}

const CORES = { azul: 'bg-[#1440C4] text-white', sol: 'bg-[#FFC72E] text-[#0B1E46]', fita: 'bg-[#C41522] text-white', branco: 'bg-white text-[#0B1E46]' };
type Jogo = { href: string; icone: string; nome: string; desc: string; cor: keyof typeof CORES; feito?: string };
/** Uma peça do tatame de encaixe: a cor dela entra na de baixo. */
const PecaJogo = ({ href, icone, nome, desc, cor, feito, morde }: Jogo & { morde: boolean }) => (
  <a href={href} className={cx('group relative flex min-h-[168px] flex-col justify-between gap-3 p-4 no-underline', morde && 'encaixe', CORES[cor])}>
    <span className="flex items-start justify-between"><Icone nome={icone} className="size-9 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-6" grosso={2.2} />{feito && <span className="rounded-[3px] bg-current/12 px-1.5 py-0.5 text-xs font-semibold">{feito}</span>}</span>
    <span><strong className="block text-[1.1875rem] leading-[1.08] font-extrabold tracking-[-.02em]">{nome}</strong><span className="mt-1.5 block text-sm leading-snug">{desc}</span></span>
  </a>
);

export default function Jogar() {
  const { jogos, treinos }: any = useEstado(), { cartas, automatico }: any = baralhoAtual(), [exame, setExame] = useState(false);
  const cansadas = cartas.filter((c: any) => c.cansada).length, principio = jogos.principios[hoje()], notas = descobertas(treinos).slice(0, 5);
  const consertados = Object.values(jogos.consertos).filter((x: any) => x.resultado !== 'viu').length, vencidas = jogos.partidas.filter((p: any) => p.venceu).length;
  const lidas = (jogo: string) => { const n = Object.entries(jogos.leitura).filter(([id, x]: any) => id.startsWith(`${jogo}:`) && x.resultado === 'acertou').length; return n ? `${n} ${n === 1 ? 'certa' : 'certas'}` : ''; };
  const lista: Jogo[] = [
    { href: '#/cadeia', icone: 'elos', nome: 'Cena a cena', desc: 'O parceiro reage e você escolhe o próximo golpe.', cor: 'azul', feito: `Recorde ${E.recordeCadeia()} de ${DECISOES}` },
    { href: '#/antes', icone: 'relogio', nome: 'Três segundos antes', desc: 'O movimento congela. O que vem agora?', cor: 'sol', feito: lidas('antes') },
    { href: '#/domino', icone: 'domino', nome: 'Efeito dominó', desc: 'Cada técnica começa onde a outra terminou.', cor: 'branco', feito: jogos.domino ? `Recorde ${jogos.domino.pontos}` : '' },
    { href: '#/sombra', icone: 'olho', nome: 'Sombra', desc: 'Dois segundos de silhueta. Que posição é?', cor: 'fita', feito: lidas('sombra') },
    { href: '#/contato', icone: 'alvo', nome: 'Acerte o contato', desc: 'Gire e toque no ponto que segura.', cor: 'sol', feito: lidas('contato') },
    { href: '#/conserta', icone: 'ferramenta', nome: 'Congela e conserta', desc: 'Ache a parte errada e arraste até o certo.', cor: 'azul', feito: consertados ? `${consertados} ${consertados === 1 ? 'consertado' : 'consertados'}` : '' },
    { href: '#/roleta', icone: 'roleta', nome: 'Roleta do professor', desc: 'Uma técnica, 60 segundos, uma chance.', cor: 'fita' },
    { href: '#/peso', icone: 'balanca', nome: 'Onde está o peso?', desc: 'Toque no ponto que prende ou solta.', cor: 'branco', feito: lidas('peso') },
    { href: '#/principio', icone: 'ideia', nome: 'Princípio secreto', desc: 'Três técnicas, uma ideia em comum.', cor: 'branco', feito: principio ? `Hoje: ${principio.acertos} de 2` : '' },
    { href: '#/filmar', icone: 'camera', nome: 'Filme-se e compare', desc: 'Seu vídeo ao lado da aula, em câmera lenta.', cor: 'fita' },
    { href: '#/simulador', icone: 'alvo', nome: 'Simulador de combate', desc: 'Um lance por vez, com ou sem relógio.', cor: 'azul' },
    { href: '#/sinta', icone: 'coracao', nome: 'Assista e sinta', desc: 'Repita o golpe só na cabeça.', cor: 'sol' },
  ];
  return (
    <Tela className="grid gap-7">
      <Cabeca titulo="Jogar"><p>Treino livre: nada aqui conta para a meta do dia nem para as sequências.</p></Cabeca>
      <Arbitro/>
      <div className="-mt-4 grid gap-4 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="t-baralho" className="flex flex-col justify-between gap-6 overflow-hidden rounded-peca bg-[#0B1E46] p-5 text-white [--foco:#FFC72E] sm:p-7 lg:sticky lg:top-6">
          <div><h3 id="t-baralho" className="letreiro mb-3 text-[2.25rem]">Baralho de luta</h3><p className="m-0 max-w-[44ch]">Suas técnicas aprovadas viram cartas. Escolha a certa para a posição, responda sobre ela e leia o ataque dele.</p></div>
          {/* A mão de cartas é a sua: as primeiras do baralho atual. */}
          <div className="mb-2 flex h-36 items-end justify-center" aria-hidden="true">{cartas.slice(0, 5).map((c: any, i: number, l: any[]) => { const k = i - (l.length - 1) / 2; return <span key={c.id} style={{ transform: `translateY(${k * k * 5}px) rotate(${k * 7}deg)` }} className={cx('-mx-4.5 flex h-30 w-21 sm:-mx-3 sm:h-34 sm:w-25 shrink-0 flex-col justify-between rounded-[6px] p-2.5 text-xs leading-tight font-bold shadow-[0_2px_10px_rgb(0_0_0/.4)]', i % 2 ? 'bg-sol text-sobre-sol' : 'bg-white text-[#0B1E46]')}><span>{tecnica(c.id).nome}</span><Forca n={c.forca} /></span>; })}</div>
          <div><p className="mb-3 text-sm">{cartas.length} cartas{automatico ? ', escolhidas pelo app' : ''}{cansadas ? `. ${cansadas} ${cansadas === 1 ? 'cansada, esperando' : 'cansadas, esperando'} revisão` : ''}{jogos.partidas.length ? `. ${vencidas} de ${jogos.partidas.length} lutas vencidas` : ''}.</p>
            <div className="flex flex-wrap gap-2"><Atalho tom="sol" alto className="flex-[1_1_180px]" href="#/luta">Lutar</Atalho><a className="botao alto flex-[1_1_180px] !bg-white/15 !text-white" href="#/baralho">Ver e montar</a></div></div>
        </section>
        <Chefao comBotao />
      </div>

      <section aria-labelledby="t-jogos"><h3 id="t-jogos" className="mb-3 text-2xl">Escolha uma peça</h3>
        <div className="grid grid-cols-2 overflow-hidden rounded-peca md:grid-cols-3 xl:grid-cols-4">{lista.map((j, i) => <PecaJogo key={j.href} {...j} morde={i < lista.length - 2} />)}</div></section>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div data-exame3d className={cx('rounded-peca bg-peca p-4 sm:p-5', exame && 'lg:col-span-2')}>{exame ? <Suspense fallback={<p role="status">Preparando cena…</p>}><Simulado3D /></Suspense>
          : <><h3>Simulado prático de graduação</h3><p>Gire o boneco e leia cinco situações do exame. Treino visual, sem alterar sua nota. Se uma chave já encaixou, bata e reinicie.</p><Botao onClick={() => setExame(true)}>Começar simulado 3D</Botao></>}</div>
        <RegraDoDia />
      </div>
      {!!notas.length && <Peca titulo="O que você descobriu"><ul className="descobertas">{notas.map((n: any, i: number) => <li key={i}><p>{n.texto}</p><p className="apoio">{dataCurta(n.data)} · {n.regra.texto}</p></li>)}</ul></Peca>}
    </Tela>
  );
}

export function Baralho() {
  useEstado();
  const { livres, cartas, automatico }: any = baralhoAtual(), ids: string[] = cartas.map((c: any) => c.id), grupos = new Map<string, any>();
  for (const c of livres) {
    const pos: any = posicaoDoTexto(tecnica(c.id).posicao_partida);
    if (!grupos.has(pos.id)) grupos.set(pos.id, { nome: pos.nome, ordem: base.posicoes.indexOf(pos), cartas: [] });
    grupos.get(pos.id).cartas.push(c);
  }
  const mudar = (id: string, tem: boolean) => {
    const lista = tem ? [...ids, id] : ids.filter((x) => x !== id);
    if (lista.length > B.TAMANHO) toast(`O baralho tem ${B.TAMANHO} cartas. Tire uma antes.`);
    else if (lista.length < B.MINIMO) toast(`Fique com pelo menos ${B.MINIMO} cartas.`);
    else E.salvarBaralho(lista);
  };
  return (
    <Tela estreita>
      <Cabeca titulo="Meu baralho" voltar={['#/jogar', 'Jogar']}><p>Aprove uma técnica no quiz e ela vira carta. Passar de novo deixa a carta mais forte. Quando o quiz volta e você não faz, ela fica cansada e gasta mais fôlego.</p></Cabeca>
      <div className="mb-3 flex flex-wrap items-center gap-3 rounded-peca bg-placa p-4 text-white"><span className="digito pt-1 text-5xl">{ids.length}<span className="text-[.5em] opacity-75">/{B.TAMANHO}</span></span><span className="flex-1 text-sm leading-snug">cartas{automatico ? ' escolhidas pelo app' : ''}</span><Botao tom="sol" className="!px-3 whitespace-nowrap" data-auto onClick={() => { E.salvarBaralho(B.montarSozinho(livres)); toast('Baralho montado.'); }}>Montar para mim</Botao></div>
      <p className="apoio">Faltou carta para uma posição? O parceiro empresta uma básica na hora. O mínimo são {B.MINIMO} cartas.</p>
      {[...grupos.values()].sort((a, b) => a.ordem - b.ordem).map((g) => <fieldset key={g.nome} className="cartas-grupo"><legend>{g.nome}</legend>{g.cartas.map((c: any) => { const t = tecnica(c.id); return (
        <label key={c.id} className="carta-linha"><input type="checkbox" checked={ids.includes(c.id)} onChange={(e) => mudar(c.id, e.target.checked)} /><span className="corpo"><strong>{t.nome}</strong><span className="apoio">{[tipoCarta(t), B.ehDefesa(t) && 'entra quando ele atacar', c.emprestada && 'emprestada', c.cansada && 'cansada'].filter(Boolean).join(' · ')}</span></span><Forca n={c.forca} /></label>); })}</fieldset>)}
      <Atalho largo alto className="mt-4" href="#/luta">Lutar com este baralho</Atalho>
    </Tela>
  );
}
