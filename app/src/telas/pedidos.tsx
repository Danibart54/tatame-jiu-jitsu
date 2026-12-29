import { baixarArquivo } from '@tatame/nucleo/ui.js';
import { agruparPedidos, arquivoPedidos, lerPedidos, termoValido } from '@tatame/regras/buscas.js';
import { explorar } from '@tatame/regras/explorador.js';
import { useState } from 'react';
import { Dobra } from '../pecas/Dobra';
import { Botao, Chip } from '../pecas/pecas';

const CHAVE = 'tatame.pedidos.v1';
const ler = (): any[] => { try { const s = sessionStorage.getItem(CHAVE); return s ? lerPedidos(s) : []; } catch { return []; /* navegação restrita: a lista fica em memória */ } };
/** Busca que não achou nada vira pedido para a curadoria. A lista fica nesta aba até fechá-la. */
export function Pedidos({ termo }: { termo: string }) {
  const [buscas, setBuscas] = useState(ler), [aviso, setAviso] = useState('');
  const mudar = (lista: any[], msg: string) => {
    let nova: any[];
    try { nova = agruparPedidos(lista); } catch (e) { setAviso((e as Error).message); return; }
    try { sessionStorage.setItem(CHAVE, arquivoPedidos(nova)); } catch { msg = 'Armazenamento bloqueado. A lista só ficará disponível nesta tela.'; }
    setBuscas(nova); setAviso(msg);
  };
  return <div className="mb-3">{termoValido(termo) && <><p className="apoio">Guarde só o nome da técnica, sem dados pessoais. A lista fica nesta aba até fechá-la.</p><Chip data-guardar onClick={() => mudar([...buscas, { termo, vezes: 1 }], 'Busca registrada.')}>Registrar busca sem resultado</Chip></>}
    <p className="apoio mt-2" role="status">{aviso}</p>
    {!!buscas.length && <Dobra aberta={!!aviso} titulo={`Pedidos de pesquisa (${buscas.length})`}><p className="apoio">Revise os termos antes de entregar o arquivo à curadoria. Ele contém apenas as buscas abaixo e suas contagens.</p>
      <ul className="lista">{(explorar([], buscas).pedidos as any[]).map((p, i) => <li key={p.termo} className="flex items-center justify-between gap-3 py-2"><span>{p.termo}, {p.vezes}×, prioridade {p.prioridade === 'media' ? 'média' : p.prioridade}</span><Chip aria-label={`Remover ${p.termo}`} onClick={() => mudar(buscas.filter((_, k) => k !== i), 'Pedido removido.')}>Remover</Chip></li>)}</ul>
      <Botao tom="leve" onClick={() => baixarArquivo('tatame-pedidos.json', arquivoPedidos(buscas))}>Baixar pedidos para o pesquisador</Botao></Dobra>}</div>;
}
