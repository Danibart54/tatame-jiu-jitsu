// O que o diário mostrou sobre o cardápio. Cada proposta só vale com o toque da pessoa, e tem desfazer.
import type { DiaSemana } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { aprender, type Aprendido } from '../regras/aprender.ts';
import { DIAS } from '../regras/cardapio.ts';
import { toast } from '../pecas/loja.ts';
import { tirarDoCardapio } from './Rever.tsx';

const listaDias = (ids: string[]) => { const n = ids.map((id) => DIAS.find(([d]) => d === id)![1].toLowerCase()); return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : n[0]; };
function aceitar(x: Aprendido) {
  if (x.tipo === 'tirar') { tirarDoCardapio(x.alimentoId); return; }
  if (x.tipo === 'menos') { const antes = E.obter().perfil.refeicoesDia; E.definirPerfil({ refeicoesDia: x.refeicoesDia }); toast('Cardápio atualizado.', { texto: 'Desfazer', fazer: () => E.definirPerfil({ refeicoesDia: antes }) }); return; }
  const chaves = x.dias.map((d) => `${d}.${x.refeicao}.refeicao`), antes = chaves.map((k) => E.obter().cardapio.trocas[k] ?? ''), id = E.novoId();
  E.guardar('prontas', { nome: `${E.nomeRefeicao(x.refeicao)} de sempre`, itens: x.itens }, id);
  for (const k of chaves) E.trocarNoCardapio(k, `m:${id}`);
  toast(`Entrou em ${listaDias(x.dias)}.`, { texto: 'Desfazer', fazer: () => { chaves.forEach((k, i) => E.trocarNoCardapio(k, antes[i])); E.excluir('prontas', id); } });
}
const SIM = { por: 'Pôr no cardápio', tirar: 'Tirar', menos: 'Passar' };
export function Aprendidos({ semana }: { semana: DiaSemana[] }) {
  const l = aprender({ hoje: hoje(), comidas: E.lista('comidas'), semana, perfil: E.obter().perfil, prontas: E.lista('prontas'), nomeRefeicao: E.nomeRefeicao });
  if (!l.length) return null;
  return <section className="cartao" aria-labelledby="t-aprendi" data-aprendido><h3 id="t-aprendi">O que o seu diário mostrou</h3>{l.map((x) => <article className="proposta" key={x.id} data-aprendi={x.id}><h4>{x.titulo}</h4><p>{x.motivo}{x.tipo === 'por' && ` Entra em ${listaDias(x.dias)}, no tamanho que a sua meta pede.`}</p>
    <div className="linha"><button type="button" className="botao secundario" data-aceitar-aprendido onClick={() => aceitar(x)}>{SIM[x.tipo]}</button><button type="button" className="botao texto" data-dispensar-aprendido onClick={() => { const antes = E.obter().perfil.dispensadas; E.definirPerfil({ dispensadas: [...antes, x.id] }); toast('Certo, fica como está.', { texto: 'Desfazer', fazer: () => E.definirPerfil({ dispensadas: antes }) }); }}>Deixar assim</button></div></article>)}</section>;
}
