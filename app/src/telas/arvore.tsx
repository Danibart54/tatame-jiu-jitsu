import {Sequencia} from '../pecas/Sequencia';
import { guiasDefesa, NOMES_MODALIDADE } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { useState } from 'react';
import { desafioArvore, caminhoArvore, enderecoArvore, planoB, RAMOS, ramosArvore } from '@tatame/regras/arvore.js';
import { pedirTecnica } from '../base/folha';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, Modalidade, Nivel, Peca } from '../pecas/pecas';
import type { Props } from './indice';

export function PlanoB({ t, ramos }: { t: any; ramos: any[] }) {
  const x: any = planoB(t, ramos, E.obter().progresso);
  if (!x) return null;
  return <div className="mt-4 rounded-controle bg-sol-suave p-4"><strong>Plano B</strong><p className="my-1">{x.motivo}</p><a href={`#/laboratorio/${x.alvo.id}`}>Ensaiar {x.alvo.nome}</a><p className="apoio mt-2 mb-0">Só antes do encaixe final. Pare ao primeiro sinal de desistência ou desconforto.</p></div>;
}

const No = ({ href, nome, meta, reacao, volta }: { href: string; nome: string; meta: string; reacao?: string; volta?: boolean }) => (
  <a className="group relative flex items-center gap-3 rounded-[6px] bg-peca p-4 text-tinta no-underline before:absolute before:top-1/2 before:-left-5 before:h-1 before:w-5 before:bg-sol hover:bg-sol hover:text-sobre-sol" href={href}>
    <span className="min-w-0 flex-1">{reacao && <span className="mb-1 block text-sm leading-snug font-semibold text-[var(--coral-texto)] group-hover:text-inherit">Se ele {reacao.charAt(0).toLowerCase() + reacao.slice(1).replace(/\.$/, '')}</span>}<strong className="block text-lg leading-tight font-bold">{nome}</strong><span className="text-sm">{meta}{volta && ' · Retomar neste ponto'}</span></span><Icone nome={volta ? 'trocar' : 'seta'} /></a>
);

import {PalcoVivo} from '../pecas/PalcoVivo';
function Decisao({ atual, ramos, endereco }: { atual:any; ramos:any[]; endereco:(t:any)=>{href:string;volta:boolean} }) {
  const [semente] = useState(() => Date.now());
  const [escolha, escolher] = useState('');
  const desafio = desafioArvore(atual, ramos, semente);
  if (!desafio) return null;
  const { certo, opcoes } = desafio;
  const escolhido = opcoes.find((r:any) => r.alvo.id === escolha);
  const proximo = endereco(certo.alvo);
  return <details className="mb-4 rounded-peca border border-costura p-4" data-decisao>
    <summary className="min-h-11 cursor-pointer font-bold">Treinar uma decisão sem nota</summary>
    <p><strong>{atual.nome}</strong> · O parceiro reage assim</p>
    <p className="text-lg font-bold">{certo.reacao}</p>
    <p>Qual é a continuação indicada na ficha?</p>
    <div className="grid gap-2">{opcoes.map((r:any) =>
      <Botao key={r.alvo.id} data-opcao={r.alvo.id} aria-pressed={escolha===r.alvo.id}
        tom={escolha===r.alvo.id ? 'sol' : 'contorno'} onClick={() => escolher(r.alvo.id)}>{r.alvo.nome}</Botao>)}</div>
    <div aria-live="polite">{escolhido && (escolhido===certo
      ? <><p>A ficha indica {certo.alvo.nome}. {certo.alvo.objetivo}</p>
        <Atalho href={proximo.href}>{proximo.volta ? 'Voltar a essa etapa' : 'Seguir pela árvore'}</Atalho></>
      : <p>Esse caminho serve para {String((RAMOS as any)[escolhido.tipo]).toLowerCase()}. Procure a resposta prevista para essa reação.</p>)}</div>
  </details>;
}

export default function Arvore({ param = 'G02' }: Props) {
  const foco = E.obter().config?.foco ?? 'todas', caminho: any[] = caminhoArvore(param, foco), atual = caminho.at(-1), ramos: any[] = atual ? ramosArvore(atual, foco) : [], guias: any[] = atual ? guiasDefesa(atual.id) : [];
  const grupo = (tipo: string, titulo: string, nos: React.ReactNode) => <section key={tipo} data-ramo={tipo} className="mb-6"><h4 className="mb-2">{titulo}</h4><div className="ml-2 grid gap-1.5 border-l-4 border-sol pl-5">{nos}</div></section>;
  const endereco = (t: any) => { const antes = caminho.findIndex((x) => x.id === t.id); return { volta: antes >= 0, href: enderecoArvore(antes < 0 ? [...caminho, t] : caminho.slice(0, antes + 1)) }; };
  return (
    <Tela>
      <Cabeca titulo="Árvore de decisões" voltar={['#/estudar', 'Estudar']}><Botao tom="contorno" className="mt-2" data-arv-busca onClick={async () => { const id = await pedirTecnica('Novo ponto de partida'); if (id) irPara(`#/arvore/${encodeURIComponent(id)}`); }}><Icone nome="busca" />Escolher outra técnica</Botao></Cabeca>
      {!atual ? <p role="status">Técnica não encontrada. Escolha um novo ponto de partida.</p> : <>
        {caminho.length !== param.split('~').length && <p role="status">O caminho mudou ou saiu do seu foco. Exibindo a última etapa disponível.</p>}
        {caminho.length>1&&<details><summary>Reproduzir caminho em 3D</summary><Sequencia key={param} lista={caminho}/></details>}
        {caminho.length > 1 && <nav aria-label="Caminho explorado" className="mb-4 flex flex-wrap items-center gap-2"><Atalho tom="leve" href={enderecoArvore(caminho.slice(0, -1))}><Icone nome="voltar" />Voltar um passo</Atalho>{caminho.map((t, i) => i === caminho.length - 1 ? <strong key={t.id} aria-current="page">{t.nome}</strong> : <span key={t.id} className="flex items-center gap-2"><a className="inline-flex min-h-11 items-center" href={enderecoArvore(caminho.slice(0, i + 1))}>{t.nome}</a><span aria-hidden="true">›</span></span>)}</nav>}
        <Decisao key={param+foco} atual={atual} ramos={ramos} endereco={endereco}/>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-start">
          <article className="lg:sticky lg:top-6"><Peca fundo="placa"><div className="mb-3 flex flex-wrap items-center gap-3 [&_.nivel]:text-white"><Nivel n={atual.nivel} /><Modalidade t={atual} /></div>
            <PalcoVivo t={atual} key={atual.id} className="mb-8 palco-contido" />
            <h3 className="letreiro mb-2 text-[1.875rem]">{atual.nome}</h3><p className="text-apoio">{atual.posicao_partida} → {atual.posicao_chegada}</p><p>{atual.objetivo}</p><p><strong className="block text-sol">Atenção ao detalhe</strong>{atual.pontos_atencao[0]}</p>{atual.seguranca && <p className="text-sm">{atual.seguranca}</p>}
            <div className="flex flex-wrap gap-2"><Atalho tom="sol" href={`#/laboratorio/${atual.id}`}>Praticar no laboratório</Atalho><Atalho tom="texto" href={`#/tecnica/${atual.id}`}>Estudar técnica</Atalho></div></Peca><PlanoB t={atual} ramos={ramos} /></article>
          <div>{!!guias.length && grupo('guia', 'Defesa em três passos', guias.map((g) => <No key={g.id} href={`#/guia/${g.id}`} nome={g.nome} meta={g.posicao_partida} />))}
            {Object.entries(RAMOS).map(([tipo, titulo]) => { const nos = ramos.filter((r) => r.tipo === tipo); return nos.length ? grupo(tipo, titulo as string, nos.map((r) => <No key={r.alvo.id} nome={r.alvo.nome} reacao={r.reacao} meta={`${r.alvo.posicao_partida} · ${(NOMES_MODALIDADE as any)[r.alvo.modalidade]}`} {...endereco(r.alvo)} />)) : null; })}
            {!ramos.length && !guias.length && <p>Sem ramificações verificadas neste foco. Busque outra técnica para explorar.</p>}</div></div></>}
    </Tela>
  );
}
