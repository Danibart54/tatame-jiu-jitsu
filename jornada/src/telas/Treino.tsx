// Registrar treino em poucos toques. O formulário completo, com posições e placar, continua no Tatame.
import { useState, type FormEvent } from 'react';
import { Segmento } from '../../../prato/src/pecas/base.tsx';
import { abrirFolha, fecharFolha, toast } from '../../../prato/src/pecas/loja.ts';
import type { Dia } from '../../../prato/src/tipos.ts';
import { dataLonga, hoje } from '../../../public/js/nucleo/datas.js';
import * as T from '../tatame.ts';

const TIPOS = [['aula', 'Aula'], ['rola', 'Rola'], ['drill', 'Drill']] as const;
function Formulario({ data }: { data: Dia }) {
  const [tipos, setTipos] = useState<string[]>(['aula', 'rola']), [duracaoMin, setDuracao] = useState('60'), [intensidade, setIntensidade] = useState('media'), [kimono, setKimono] = useState('gi'), [dor, setDor] = useState('nao');
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const t = T.salvarTreino({ data, tipos, duracaoMin, intensidade, dor, kimono });
    fecharFolha();
    toast('Treino registrado.', { texto: 'Desfazer', fazer: () => T.apagarTreino(t.id) });
  };
  return <form data-form-treino onSubmit={salvar}>
    <p className="apoio">{dataLonga(data)}</p>
    <fieldset><legend>O que teve</legend><div className="chips">{TIPOS.map(([v, n]) => <button key={v} type="button" className="chip" aria-pressed={tipos.includes(v)} onClick={() => setTipos((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]))}>{n}</button>)}</div></fieldset>
    <fieldset><legend>Duração</legend><Segmento rotulo="Duração" opcoes={[['45', '45 min'], ['60', '1 h'], ['90', '1h30'], ['120', '2 h']]} valor={duracaoMin} aoEscolher={setDuracao} /></fieldset>
    <fieldset><legend>Intensidade</legend><Segmento rotulo="Intensidade" opcoes={[['leve', 'Leve'], ['media', 'Média'], ['forte', 'Forte']]} valor={intensidade} aoEscolher={setIntensidade} /></fieldset>
    <fieldset><legend>Kimono</legend><Segmento rotulo="Kimono" opcoes={[['gi', 'Com kimono'], ['nogi', 'Sem kimono']]} valor={kimono} aoEscolher={setKimono} /></fieldset>
    <fieldset><legend>Dor ou lesão?</legend><Segmento rotulo="Dor ou lesão" opcoes={[['nao', 'Sem dor'], ['sim', 'Com dor']]} valor={dor} aoEscolher={setDor} /></fieldset>
    <button className="botao largo mt-4" disabled={!tipos.length}>Salvar treino</button>
    <p className="apoio mt-3">Posições, finalizações e o que o professor ensinou ficam no Tatame: abra este treino no <a href="/#/calendario">Calendário</a>.</p>
  </form>;
}
export const registrarTreino = (data: Dia = hoje()) => abrirFolha('Registrar treino', <Formulario data={data} />);
