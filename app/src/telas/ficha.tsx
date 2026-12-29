import { nomePrincipio, posicaoDoTexto, tecnica } from '@tatame/nucleo/dados.js';
import { Fragment, type ReactNode } from 'react';
import { Desenho } from '../pecas/Desenho';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { NaLuta } from './lutas';

/** De onde parte e aonde chega, com o desenho de cada posição. */
export function Rota({ t, links = true }: { t: any; links?: boolean }) {
  const lado = (texto: string, papel: string) => {
    const p: any = posicaoDoTexto(texto);
    return <div className="min-w-0 flex-1 text-center"><span className="block text-sm text-apoio">{papel}</span><Desenho pos={p?.id} />
      <span className="block text-[.9375rem] leading-tight font-semibold">{links && p && !p.especial ? <a href={`#/posicao/${p.id}`}>{texto}</a> : texto}</span></div>;
  };
  return <div className="flex items-center gap-2">{lado(t.posicao_partida, 'Parte de')}<Icone nome="seta" className="size-7 text-fita" grosso={3.4} />{lado(t.posicao_chegada, 'Chega em')}</div>;
}

/** A ficha. Os passos são a parte grande; o resto apoia. */
export function Ficha({ t, aberta, links, children }: { t: any; aberta?: boolean; links?: boolean; children?: ReactNode }) {
  const cont = tecnica(t.continuacao), conexoes = t.conexoes.map((id: string) => tecnica(id)).filter(Boolean);
  const nome = (x: any) => (links ? <a href={`#/tecnica/${x.id}`}>{x.nome}</a> : x.nome);
  const Parte = ({ titulo, children: c }: { titulo: string; children: ReactNode }) => <div className="border-t border-costura py-3"><dt className="mb-1 text-[1.0625rem] leading-tight font-bold">{titulo}</dt><dd className="m-0">{c}</dd></div>;
  return (
    <section className="ficha rounded-peca bg-peca px-4 sm:px-5">
      <Dobra aberta={aberta} titulo={<span className="text-xl">Ficha da técnica</span>} resumo={aberta ? undefined : 'Tente responder antes'}>
        <Rota t={t} links={links} />
        <p className="my-4">{t.objetivo}</p>
        <h4 className="mb-2">Passos</h4>
        <ol className="m-0 grid list-none gap-3 p-0 [counter-reset:passo]">
          {t.passos.map((p: string, i: number) => <li key={i} className="flex gap-3"><span aria-hidden="true" className="digito grid size-9 shrink-0 place-items-center rounded-[4px] bg-placa pt-1 text-2xl text-sobre-placa">{i + 1}</span><span className="pt-1">{p}</span></li>)}
        </ol>
        <dl className="mt-4 mb-0">
          <Parte titulo="Pontos de atenção"><ul className="m-0 pl-5">{t.pontos_atencao.map((p: string) => <li key={p}>{p}</li>)}</ul></Parte>
          <Parte titulo="Erro comum">{t.erro_comum}</Parte>
          {t.reacao_parceiro ? <Parte titulo="Se o parceiro…">{t.reacao_parceiro.replace(/\.$/, '')}.{cont && <> Continue com <strong>{nome(cont)}</strong>.</>}</Parte> : cont && <Parte titulo="Continuação">{nome(cont)}</Parte>}
          {t.seguranca && <Parte titulo="Segurança">{t.seguranca}</Parte>}
          {t.ancora_memoria && <Parte titulo="Para lembrar"><strong>{t.ancora_memoria}</strong></Parte>}
          {t.dica_drill && <Parte titulo="Drill de 1 minuto">{t.dica_drill}</Parte>}
          <Parte titulo="Pré-requisito">{t.prerequisito}</Parte>
          <Parte titulo="Princípios">{t.principios.map((p: any) => `${nomePrincipio(p.id)}${p.principal ? ' (principal)' : ''}`).join(' · ')}</Parte>
          {!!conexoes.length && <Parte titulo="Técnicas conectadas">{conexoes.map((c: any, i: number) => <Fragment key={c.id}>{i > 0 && ' · '}{nome(c)}</Fragment>)}</Parte>}
        </dl>
        <NaLuta t={t} />
      </Dobra>
      {children}
    </section>
  );
}
