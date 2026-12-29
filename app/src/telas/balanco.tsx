import { guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta } from '@tatame/nucleo/datas.js';
import { balanco, compararMeses, feitas } from '@tatame/regras/balanco.js';
import { finalizacoesSofridas } from '@tatame/regras/rolas.js';
import { abrirFolha, fecharFolha } from '../base/folha';
import { Dobra } from '../pecas/Dobra';
import { Botao, LinhaPlacar } from '../pecas/pecas';

const taxa = (x: any) => (x.tentativas ? `${Math.round((100 * x.sucessos) / x.tentativas)}%` : '—');

export function Mensal({ treinos, dia }: { treinos: any[]; dia: string }) {
  const meses: any[] = compararMeses(treinos, dia), linhas: [string, (m: any) => any][] = [['Treinos', (m) => m.treinos], ['Rolas', (m) => m.rolas], ['Finalizei', (m) => m.fiz], ['Sofri', (m) => m.sofri], ['Acertos / tentativas', (m) => (m.tentativas ? `${m.sucessos}/${m.tentativas}` : '—')], ['Eficiência prática', taxa]];
  return <Dobra titulo={<span className="text-xl">Comparativo mensal</span>} className="rounded-peca bg-peca px-4 sm:px-5"><div className="balanco"><table><caption>Do dia 1 até as datas abaixo</caption><thead><tr><th scope="col">Registros</th>{meses.map((m) => <th key={m.ate} scope="col">{dataCurta(m.ate)}</th>)}</tr></thead><tbody>{linhas.map(([nome, f]) => <tr key={nome}><th scope="row">{nome}</th>{meses.map((m) => <td key={m.ate}>{f(m)}</td>)}</tr>)}</tbody></table></div>
    <p className="apoio mt-3 mb-0">Mesmo número de dias nos dois meses. Contamos só o que foi registrado. Sem tentativas informadas, não calculamos a taxa.</p></Dobra>;
}

function Foco({ t }: { t: any }) {
  if (t.dor === 'sim') return <>Priorize a recuperação. Se a dor persistir, procure orientação de um profissional de saúde.</>;
  const golpe: any = (finalizacoesSofridas(t) as any[]).find((x) => tecnica(x.tecnicaId))?.tecnicaId, defesa = tecnica(golpe)?.ligacoes?.find((l: any) => l.tipo === 'defesa' && tecnica(l.id)), guia: any = golpe && guiasDefesa(golpe)[0];
  if (!defesa && guia) return <>Reveja a defesa: <a href={`#/guia/${guia.id}`} onClick={fecharFolha}>{guia.nome}</a></>;
  const alvo = tecnica(defesa?.id ?? t.naoFuncionouIds?.[0] ?? (feitas(t)[0] as any)?.tecnicaId);
  return alvo ? <>Para o próximo treino: <a href={`#/tecnica/${alvo.id}`} onClick={fecharFolha}>{alvo.nome}</a></> : <>No próximo treino, escolha uma técnica e registre as tentativas, inclusive as que não deram certo.</>;
}
export function mostrarBalanco(t: any) {
  const r: any = balanco([t]), nomes = (feitas(t) as any[]).map((x) => tecnica(x.tecnicaId)?.nome).filter(Boolean);
  if (t.plano?.testou === 'saiu' && tecnica(t.plano.tecnicaId)) nomes.push(tecnica(t.plano.tecnicaId).nome);
  abrirFolha('Resumo do treino', <section data-balanco-treino><div className="destaque mb-4 grid gap-1.5 rounded-peca p-4"><h3>{dataCurta(t.data)}</h3><LinhaPlacar nome="Rolas" valor={r.rolas} /><LinhaPlacar nome="Finalizei" valor={r.fiz} feito={r.fiz > 0} /><LinhaPlacar nome="Sofri" valor={r.sofri} />{!!r.tentativas && <LinhaPlacar nome="Acertos por tentativa" valor={r.sucessos} de={r.tentativas} />}</div>
    {!!nomes.length && <p>Funcionou: {[...new Set(nomes)].join(', ')}</p>}<p><Foco t={t} /></p><Botao largo alto onClick={fecharFolha}>Concluir</Botao></section>);
}
