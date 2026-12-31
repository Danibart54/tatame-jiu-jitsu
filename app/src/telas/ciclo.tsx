// Ciclo de duas semanas: escolher o tema e acompanhar as seis técnicas.
import { base, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { toast } from '@tatame/nucleo/ui.js';
import { cicloAtivo, DIAS, fechamentoDoCiclo, montarCiclo, TEMAS } from '@tatame/regras/ciclo.js';
import { useState } from 'react';
import { useEstado } from '../base/estado';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Barra, Botao, Cabeca, cx, Peca, Selo } from '../pecas/pecas';

export default function Ciclo({ param = '' }: { param?: string }) {
  const estado: any = useEstado(), data = hoje(), f: any = fechamentoDoCiclo(estado, base.tecnicas, data), c: any = f ? null : cicloAtivo(estado, base.tecnicas, data), [tema, setTema] = useState(TEMAS.some((t) => t.id === param) ? param : ''), ids: string[] = tema ? montarCiclo(estado, base.tecnicas, tema) : [];
  const comecar = () => { E.definirConfig({ ciclo: { tema, desde: data, ids } }); setTema(''); scrollTo(0, 0); toast('Ciclo começou. O foco de Hoje já acompanha.'); };
  const encerrar = () => { if (!confirm('Encerrar o ciclo? O que você já estudou continua guardado.')) return; E.definirConfig({ ciclo: null }); toast('Ciclo encerrado.'); };
  const Situacao = ({ feito, nome }: { feito: boolean; nome: string }) => <span className={cx('flex items-center gap-1 text-sm', feito ? 'font-semibold' : 'text-apoio')}>{feito && <Icone nome="check" className="size-4" grosso={3} />}{feito ? nome : `falta ${nome === 'quiz' ? 'o quiz' : 'treinar'}`}</span>;
  return <Tela estreita><Cabeca titulo="Ciclo de duas semanas" voltar={['#/estudar', 'Estudar']}><p>Um tema por vez. São seis técnicas, dois dias em cada, e os dois últimos para fechar o que faltou.</p></Cabeca>
    {f && <Peca fundo="placa" className="mb-4" titulo={`${f.tema.nome}: fechou`} ao_lado={<Selo tom="sol">{DIAS} dias</Selo>}><div data-fechamento><p>{[`${f.quiz} de ${f.itens.length} passaram no quiz`, `${f.treino} foram ao treino`, f.saiu ? `${f.saiu} ${f.saiu === 1 ? 'saiu' : 'saíram'} no rola` : 'nenhuma saiu no rola ainda'].join(', ')}.</p>
      <ol className="m-0 list-none divide-y divide-white/20 p-0">{f.itens.map((x: any) => <li key={x.id} className="py-2"><a className="block font-semibold text-white" href={`#/tecnica/${x.id}`}>{tecnica(x.id).nome}</a><span className="flex gap-4"><Situacao feito={x.quiz} nome="quiz" />{x.saiu ? <Situacao feito nome={x.saiu === 1 ? 'saiu 1 vez' : `saiu ${x.saiu} vezes`} /> : <Situacao feito={x.treino} nome="no treino" />}</span></li>)}</ol>
      {!!f.faltam.length && <p className="mt-3 mb-0 text-sm">O que faltou não se perde: as revisões e o foco continuam trazendo.</p>}
      <h4 className="mt-4 mb-1 text-lg">Próximo: {f.proximo.tema.nome}</h4><p>{f.proximo.motivo}</p><div className="flex flex-wrap gap-2"><Botao tom="sol" data-proximo onClick={() => { setTema(f.proximo.tema.id); setTimeout(() => document.querySelector('[data-comecar]')?.scrollIntoView({ block: 'center' }), 50); }}>Ver as técnicas</Botao><Botao tom="texto" data-dispensar onClick={() => E.definirConfig({ ciclo: { ...estado.config.ciclo, visto: true } })}>Agora não</Botao></div></div></Peca>}
    {c && <Peca fundo="placa" className="mb-4" titulo={c.tema.nome} ao_lado={<Selo tom="sol">dia {c.dia} de {DIAS}</Selo>}><Barra parte={c.dia / DIAS} cheia /><p className="mt-3">Até {dataCurta(c.ate)}. {c.revendo ? 'Agora é fechar o que falta.' : <>Hoje: <strong>{tecnica(c.idDeHoje).nome}</strong>.</>}</p>
      <ol className="m-0 list-none divide-y divide-white/20 p-0">{c.itens.map((x: any) => <li key={x.id} className="py-2"><a className="block font-semibold text-white" href={`#/tecnica/${x.id}`} aria-current={x.id === c.idDeHoje ? 'true' : undefined}>{tecnica(x.id).nome}</a><span className="flex gap-4"><Situacao feito={x.quiz} nome="quiz" /><Situacao feito={x.treino} nome="no treino" /></span></li>)}</ol>
      <div className="mt-3 flex flex-wrap gap-2"><Botao tom="sol" onClick={() => estudar('avulsa', { tecnicaId: c.idDeHoje }, irPara)}>Fazer o quiz de hoje</Botao><Botao tom="texto" data-encerrar onClick={encerrar}>Encerrar o ciclo</Botao></div></Peca>}
    <h3>{c ? 'Trocar de tema' : 'Escolha o tema'}</h3><p className="apoio">Golpe que você vem sofrendo continua vindo antes: o ciclo entra quando não há nada mais urgente.</p>
    <div className="grid grid-cols-2 gap-1.5">{TEMAS.map((t) => <button key={t.id} type="button" data-tema={t.id} aria-pressed={t.id === tema} onClick={() => setTema(t.id === tema ? '' : t.id)} className={cx('min-h-14 cursor-pointer rounded-peca p-3 text-left font-bold', t.id === tema ? 'bg-sol text-sobre-sol' : 'bg-peca')}>{t.nome}</button>)}</div>
    {tema && <Peca className="mt-4" titulo="As seis técnicas"><ol className="m-0 pl-5">{ids.map((id) => <li key={id} className="py-0.5"><a href={`#/tecnica/${id}`}>{tecnica(id).nome}</a></li>)}</ol><Botao largo className="mt-3" data-comecar onClick={comecar}>{c ? 'Trocar e começar hoje' : 'Começar hoje'}</Botao></Peca>}</Tela>;
}
