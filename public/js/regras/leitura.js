import { somarDias } from '../nucleo/datas.js';
import { serveNoFoco } from '../nucleo/dados.js';
import { calcularDNA } from './dna.js';
import { ramosArvore } from './arvore.js';
import { finalizacoesSofridas } from './rolas.js';

export function leituraJogo(estado, tecnicas, dia) {
  const foco = estado.config?.foco;
  const fichas = new Map(tecnicas.filter(t => serveNoFoco(t, foco)).map(t => [t.id,t]));
  const perfil = fim => calcularDNA(estado, tecnicas, fim).perfil;
  const atual = perfil(dia), anterior = perfil(somarDias(dia,-90));
  const inicio = somarDias(dia,-29), antes = somarDias(dia,-59);
  const contra = new Map(), feitos = new Map();
  const contar = (m,id) => m.set(id,(m.get(id) ?? 0)+1);
  const treinos = [0,0];
  for (const t of estado.treinos ?? []) {
    if (!(t.data >= antes && t.data <= dia)) continue;
    const i = t.data >= inicio ? 1 : 0;
    treinos[i]++;
    for (const id of new Set(finalizacoesSofridas(t).map(x=>x.tecnicaId))) {
      if (!fichas.has(id)) continue;
      if (!contra.has(id)) contra.set(id,[0,0]);
      contra.get(id)[i]++;
    }
    if (!i) continue;
    const eventos = (t.rolas?.detalhes ?? []).flatMap(r=>r.eventos ?? [])
      .filter(e=>['raspagem','queda','passagem','finalizacao','costas','montada'].includes(e.tipo));
    for (const id of new Set([...(t.placar?.eu ?? []),...eventos].map(e=>e.tecnicaId)))
      if (fichas.has(id)) contar(feitos,id);
  }
  const ramos = t => ramosArvore(t,foco,id=>fichas.get(id));
  const alertas = [...contra].filter(([,n])=>n[1]>=2).sort((a,b)=>b[1][1]-a[1][1])
    .slice(0,2).map(([id,n])=>{
      const ataque = fichas.get(id);
      return { ataque, n, defesa:ramos(ataque).find(x=>x.tipo==='defesa')?.alvo };
    });
  let combo;
  for (const [id,n] of [...feitos].sort((a,b)=>b[1]-a[1])) {
    const t = fichas.get(id);
    const opcoes = ramos(t).filter(x=>x.tipo==='continuacao');
    const proximo = opcoes.find(x=>x.reacao) ?? opcoes[0];
    if (!proximo) continue;
    const fim = ramos(proximo.alvo).find(x=>x.tipo==='continuacao' && x.alvo.id!==id);
    combo = { n, reacao:proximo.reacao, passos:[t,proximo.alvo,...(fim?[fim.alvo]:[])] };
    break;
  }
  return {atual, anterior, alertas, treinos, combo};
}
