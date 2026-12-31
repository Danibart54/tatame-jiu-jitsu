import {Missao} from './Temporada.tsx'
import { useState } from 'react';
import { inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import { PERGUNTAS_CORPO } from '../../../public/js/regras/alem.js';
import { Segmento, Trilho } from '../../../prato/src/pecas/base.tsx';
import { tipoDoDia, metasDoDia } from '../../../prato/src/nucleo/contexto.ts';
import { n0, n1 } from '../../../prato/src/nucleo/util.ts';
import { dias } from '../dados.ts';
import * as T from '../tatame.ts';
import { descobrirPadroes, coordenarDia, orientarRotina, lerEixos } from '../regras/pessoal.ts';
import type { DiaJunto } from '../regras/dias.ts';

export function MeuDia({ lista, leitura }: { lista: DiaJunto[]; leitura: ReturnType<typeof coordenarDia> }) {
  const atual = lista.at(-1)!,
    h = atual.data,
    corpo = T.corpoDoDia(h);
  const [editar, abrir] = useState(false);
  const completo = [corpo.sono, corpo.dor, corpo.energia].every((v) => v != null);
  const s = T.semana(inicioSemana(h)),
    alvo = metasDoDia(h);
  const metas: [string, number, number][] = [
    ['Treinos na semana', s.treinos, s.metaTreinos],
    ['Dias de estudo na semana', s.estudos, s.metaEstudos],
    ['Mobilidade na semana', s.mobilidade, s.metaMobilidade],
  ];
  if (alvo)
    metas.push(['Proteína hoje (g)', atual.comeu?.p ?? 0, alvo.p], ['Água hoje (ml)', atual.agua, alvo.agua]);
  return (
    <div className="dupla pessoal">
      <section className="cartao" aria-labelledby="t-corpo" data-prontidao={leitura.modo}>
        <div className="cartao-cabeca">
          <h3 id="t-corpo">Prontidão de hoje</h3>
          {completo && (
            <button type="button" className="botao texto" onClick={() => abrir(!editar)}>
              {editar ? 'Pronto' : 'Mudar'}
            </button>
          )}
        </div>
        {leitura.nota != null && (
          <div className="linha entre">
            <strong className="num" data-nota>
              {leitura.nota}
              <span className="de"> / 100</span>
            </strong>
            <span className="apoio">Cobertura {leitura.cobertura}</span>
          </div>
        )}
        <p role="status">{orientarRotina(leitura.modo, !!atual.treinos, tipoDoDia(h).tipo === 'treino')}</p>
        <Missao/>
        {(!completo || editar) && (
          <div className="perguntas">
            {(PERGUNTAS_CORPO as [keyof T.Corpo, string, string[]][]).map(([k, pergunta, op]) => (
              <fieldset key={k}>
                <legend>{pergunta}</legend>
                <Segmento
                  rotulo={pergunta}
                  opcoes={op.map((o, i) => [i, o] as [number, string])}
                  valor={corpo[k] ?? -1}
                  aoEscolher={(v) => T.responderCorpo(h, { [k]: v })}
                />
              </fieldset>
            ))}
          </div>
        )}
        {leitura.nota != null && (
          <details>
            <summary>Como cheguei a essa nota?</summary>
            {leitura.fatores.map(([nome, p, v]) => (
              <p key={nome}>
                {nome} · {v == null ? 'sem dados' : n1(v * p) + ' de ' + p}
              </p>
            ))}
            <p className="apoio">
              Somamos os pontos disponíveis e ajustamos para 100. Cada treino forte tira 3 dos 15 pontos de carga.
              A alimentação usa a fração da meta calórica registrada ontem, até 10 pontos.
            </p>
            <p className="apoio">
              {leitura.respostas} de 7 dias com check-in. A cobertura considera também os registros de treino e
              alimentação. É uma estimativa de rotina, sem validação clínica.
            </p>
          </details>
        )}
      </section>
      <section className="cartao" aria-labelledby="t-metas">
        <h3 id="t-metas">Minhas metas</h3>
        {metas.map(
          ([nome, v, m], i) =>
            m > 0 && (
              <div className={i < 3 ? 'medidor meta-tatame' : 'medidor'} key={nome}>
                <div className="linha entre">
                  <span>{nome}</span>
                  <strong>
                    {n0(v)} / {n0(m)}
                  </strong>
                </div>
                <Trilho f={v / m} />
              </div>
            ),
        )}
        <div className="linha">
          <a className="botao texto" href="/#/progresso#ajustes">
            Metas do Tatame
          </a>
          <a className="botao texto" href="/prato/#/perfil">
            Perfil do Prato
          </a>
        </div>
      </section>
    </div>
  );
}

function Comparacoes({ h }: { h: string }) {
  const grupos = descobrirPadroes(dias(somarDias(h, -90), h));
  return (
    <>
      <p>Energia média de 0 a 2 em dias de treino, nos últimos 90 dias. Cada grupo precisa de seis dias.</p>
      {grupos.map((g) => (
        <p key={g.nome}>
          <strong>{g.nome}</strong>
          <br />
          {g.medias
            ? `${n1(g.medias[0])} em ${g.a} dias e ${n1(g.medias[1])} em ${g.b} dias`
            : `Amostra insuficiente · ${g.a} e ${g.b} dias`}
        </p>
      ))}
      <p className="apoio">
        Os valores seguem a ordem dos grupos. Registros ausentes ficam de fora. As diferenças podem ter outras
        causas.
      </p>
    </>
  );
}

export function Descobertas({ h }: { h: string }) {
  const [aberto, abrir] = useState(false);
  const { perfil, eixos, defesa } = T.dna(h),
    { destaque, lacuna } = lerEixos(eixos);

  return (
    <section className="cartao" data-descobertas>
      <h3>DNA do lutador · {perfil.nome}</h3>
      <p>{perfil.sessoes} treinos com ações bem-sucedidas nos últimos 90 dias.</p>
      {destaque ? (
        <p>
          Melhor resultado prático · {destaque.nome} ({destaque.pratica}% em {destaque.relatos} relatos).
        </p>
      ) : (
        <p className="apoio">Registre cinco ações da mesma família para ver um destaque.</p>
      )}
      {lacuna && (
        <p>
          Para praticar · {lacuna.nome}. Você marcou {lacuna.teoria}% no quiz acumulado e {lacuna.pratica}% na
          prática recente.
        </p>
      )}
      {defesa && (
        <p>
          Defesa para rever · {defesa.nome} ({defesa.n} no placar ou nos detalhes).
        </p>
      )}
      <a className="botao texto" href="/#/progresso">
        Ver radar no Tatame
      </a>
      <details onToggle={(ev) => abrir(ev.currentTarget.open)}>
        <summary>Descobertas sobre minha energia</summary>
        {aberto && <Comparacoes h={h} />}
      </details>
    </section>
  );
}
