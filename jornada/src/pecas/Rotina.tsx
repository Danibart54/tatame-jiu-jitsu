import { useState } from 'react';
import { hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { n0 } from '../../../prato/src/nucleo/util.ts';
import { dias } from '../dados.ts';
import { compararRotina } from '../regras/rotina.ts';

function Comparativo({ semanas }: { semanas: number }) {
  const fim = somarDias(hoje(), -1);
  const r = compararRotina(dias(somarDias(fim, 1 - semanas * 7), fim));
  return <div data-rotina>
    <p>Últimas {semanas} semanas até ontem. Dias com poucas refeições anotadas ficam fora das médias.</p>
    {r.suficiente ? <>
      <div className="rotina-grupos">
        {[r.com, r.sem].map((g,i) => <div key={i}>
          <strong>{i ? 'Sem treino registrado' : 'Com treino'}</strong>
          <p>{g.total} dias</p>
          <b>{n0(g.kcal!)} kcal</b> por dia<br/>
          <b>{n0(g.proteina!)} g</b> de proteína por dia
          <p>Estudo em {g.estudo} de {g.total} dias</p>
        </div>)}
      </div>
      <p className="apoio">As diferenças descrevem seus registros. Sono, horários e outros fatores também podem influenciar sua rotina.</p>
    </> : <p>Para comparar, registre a alimentação em pelo menos seis dias de cada grupo. Você tem {r.com.total} com treino e {r.sem.total} sem treino registrado.</p>}
    {r.semDiario > 0 && <p>{r.semDiario === 1 ? 'Um dia de treino ficou' : r.semDiario+' dias de treino ficaram'} fora por falta de registros de alimentação. <a href="/prato/">Abrir o Prato</a></p>}
  </div>;
}

export function Rotina({ semanas }: { semanas: number }) {
  const [ativa, mudar] = useState(false);
  return <section className="cartao nao-imprime">
    <h3>Como muda sua rotina nos dias de treino?</h3>
    <p>Compare treinos e estudos do Tatame com calorias e proteína do Prato. O cálculo fica neste aparelho, só enquanto esta tela estiver aberta.</p>
    <button type="button" className="botao" data-cruzar aria-expanded={ativa} onClick={() => mudar(!ativa)}>
      {ativa ? 'Encerrar comparação' : 'Permitir e comparar'}
    </button>
    {ativa && <Comparativo semanas={semanas}/>}
  </section>;
}
