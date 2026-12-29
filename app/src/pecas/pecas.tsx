import { grausTecnica, NIVEIS } from '@tatame/nucleo/ui.js';
import { NOMES_MODALIDADE } from '@tatame/nucleo/dados.js';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { Icone } from './Icone';

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');

type Tom = 'acao' | 'sol' | 'contorno' | 'leve' | 'texto' | 'perigo';
const TONS: Record<Tom, string> = { acao: '', sol: 'sol', contorno: 'secundario', leve: 'discreto', texto: 'texto', perigo: 'perigo' };
const classes = (tom: Tom, largo?: boolean, alto?: boolean, extra?: string) => cx('botao', TONS[tom], largo && 'largo', alto && 'alto', extra);

export function Botao({ tom = 'acao', largo, alto, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tom?: Tom; largo?: boolean; alto?: boolean }) {
  return <button type="button" {...p} className={classes(tom, largo, alto, className)} />;
}
/** Link com cara de botão. */
export function Atalho({ tom = 'acao', largo, alto, className, ...p }: ComponentProps<'a'> & { tom?: Tom; largo?: boolean; alto?: boolean }) {
  return <a {...p} className={classes(tom, largo, alto, className)} />;
}
export function Chip({ marcado, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { marcado?: boolean }) {
  return <button type="button" aria-pressed={marcado} {...p} className={cx('chip', className)} />;
}
export const Selo = ({ tom, children, className }: { tom?: 'sol' | 'certo' | 'obrigatoria' | 'modalidade'; children: ReactNode; className?: string }) => <span className={cx('selo', tom, className)}>{children}</span>;
export const Oculto = ({ children }: { children: ReactNode }) => <span className="visual-oculto">{children}</span>;
export const Nivel = ({ n }: { n: number }) => <span className="nivel" data-n={n}>{(NIVEIS as Record<number, string>)[n]}</span>;
export const Modalidade = ({ t }: { t: any }) => <span className="selo modalidade" data-m={t.modalidade}>{(NOMES_MODALIDADE as Record<string, string>)[t.modalidade] ?? ''}</span>;

/** Ponta da faixa: cheio = feito, vazado = falta, contorno amarelo = agora, x = errou, ouro = dominada. */
export function Ponta({ graus = 0, total = 3, estados, dominada, vazia, nova = -1, tamanho = 'm', rotulo, atual }: {
  graus?: number; total?: number; estados?: string[]; dominada?: boolean; vazia?: boolean; nova?: number; tamanho?: 'p' | 'm' | 'g' | 'quiz'; rotulo?: string; atual?: boolean;
}) {
  const lista = estados ?? Array.from({ length: total }, (_, i) => (i < graus ? 'c' : ''));
  return (
    <span className={cx('ponta', `ponta-${tamanho}`, dominada && 'ouro', vazia && 'vazia', atual && 'atual')} {...(rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true })}>
      {lista.map((e, i) => <i key={i} className={cx('g', e, i === nova && 'nova')} />)}
    </span>
  );
}
export function PontaTecnica({ p, atual, tamanho = 'p' }: { p: any; atual?: boolean; tamanho?: 'p' | 'm' }) {
  const graus = grausTecnica(p);
  const rotulo = p.dominada ? 'dominada, 4 de 4 graus' : p.aprovacoes ? `aprovada, ${graus} de 4 graus` : p.tentativas ? 'estudada, ainda não aprovada' : 'não estudada';
  return <Ponta graus={graus} total={4} dominada={!!p.dominada} vazia={!p.tentativas} tamanho={tamanho} atual={atual} rotulo={atual ? `${rotulo}; próxima da trilha` : rotulo} />;
}

export const Barra = ({ parte, cheia }: { parte: number; cheia?: boolean }) => <span className={cx('barra', cheia && 'cheia')} aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, parte * 100))}%` }} /></span>;

type Fundo = 'peca' | 'placa' | 'sol' | 'tapete' | 'suave';
const FUNDOS: Record<Fundo, string> = { peca: 'bg-peca text-tinta', placa: 'destaque bg-placa', sol: 'em-sol bg-sol text-sobre-sol', tapete: 'bg-tapete text-white', suave: 'bg-peca-2 text-tinta' };
/** Uma peça do tatame: o bloco que monta as telas. */
export function Peca({ fundo = 'peca', titulo, ao_lado, id, className, children, nivel = 3 }: { fundo?: Fundo; titulo?: ReactNode; ao_lado?: ReactNode; id?: string; className?: string; children?: ReactNode; nivel?: 3 | 4 }) {
  const T = `h${nivel}` as 'h3';
  return (
    <section id={id} className={cx('rounded-peca p-4 sm:p-5', FUNDOS[fundo], className)}>
      {titulo && <div className="mb-3 flex items-center gap-3"><T className="m-0 flex-1">{titulo}</T>{ao_lado}</div>}
      {children}
    </section>
  );
}

export const Voltar = ({ href, children }: { href: string; children: ReactNode }) => <a className="voltar" href={href}><Icone nome="voltar" />{children}</a>;

export function Cabeca({ titulo, children, voltar }: { titulo: ReactNode; children?: ReactNode; voltar?: [string, string] }) {
  return (
    <header className="mb-5">
      {voltar && <Voltar href={voltar[0]}>{voltar[1]}</Voltar>}
      <h2 className="titulo-tela">{titulo}</h2>
      {children && <div className="max-w-[62ch] text-apoio [&>p]:m-0">{children}</div>}
    </header>
  );
}

/** Linha de técnica nas listas. */
export function ItemTecnica({ t, meta, antes, depois, ...p }: { t: any; meta?: ReactNode; antes?: ReactNode; depois?: ReactNode } & Omit<ComponentProps<'a'>, 'children'>) {
  return (
    <a className="item" href={`#/tecnica/${t.id}`} {...p}>{antes}
      <span className="corpo"><span className="nome">{t.nome}</span>{meta != null && <><br /><span className="meta">{meta}</span></>}</span>
      {depois ?? <Icone nome="seta" className="size-5 text-apoio" />}
    </a>
  );
}

/** Placar de mesa: nome à esquerda, número grande à direita. */
export function LinhaPlacar({ nome, valor, de, feito }: { nome: ReactNode; valor: ReactNode; de?: ReactNode; feito?: boolean }) {
  return (
    <div className="flex items-stretch">
      <span className="flex flex-1 items-center gap-2 py-2 pr-3 text-[.9375rem] font-semibold">{nome}{feito && <Icone nome="check" className="size-4 text-sol" grosso={3.5} />}</span>
      <span className={cx('digito grid min-w-19 place-items-center rounded-[4px] px-2 pt-1 text-[2.5rem]', feito ? 'bg-sol text-sobre-sol' : 'bg-white/12 text-white')}><span>{valor}{de != null && <span className="text-[.55em] opacity-75">/{de}</span>}</span></span>
    </div>
  );
}
