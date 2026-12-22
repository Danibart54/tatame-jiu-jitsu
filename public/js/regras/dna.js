import { somarDias } from '../nucleo/datas.js';

const nomes = ['Guarda', 'Passagem', 'Finalização', 'Defesa', 'Quedas', 'Transições'];
const porEvento = new Map([
  ['raspagem', 0], ['passagem', 1], ['finalizacao', 2], ['defesa', 3], ['recuperacao', 3],
  ['queda', 4], ['combinacao', 5], ['montada', 5], ['costas', 5],
]);

// Cada técnica entra em um único eixo. Uma finalização de guarda conta em finalização.
export function eixoDNA(t) {
  const tipo = t.objetivo_tipo;
  if (tipo === 'finalizar') return 2;
  if (tipo === 'derrubar') return 4;
  if (tipo === 'passar') return 1;
  if (tipo === 'sair' || tipo === 'proteger') return 3;
  const pos = t.posicao_partida ?? '';
  if (/guarda|guard|de la riva|single-leg x|50\/50/i.test(pos)) return pos.includes('por cima') ? 1 : 0;
  if (tipo === 'inverter') return 3;
  return tipo === 'controlar' ? 5 : null;
}

const perfis = new Map([
  ['raspagem', ['Guardeiro ofensivo', 'raspagens']],
  ['passagem', ['Passador', 'passagens']],
  ['finalizacao', ['Finalizador', 'finalizações']],
  ['defesa', ['Contra-atacante', 'defesas ou recuperações']],
  ['costas', ['Especialista em costas', 'pegadas de costas']],
  ['queda', ['Quedista', 'quedas']],
]);

// Só classificamos entradas inequívocas do acervo. O tipo da passagem não
// mede a velocidade do movimento nem o peso que a pessoa aplicou.
const familias = new Map([
  ...['P05','P11','P14','PA02','PA10'].map(id => [id,'pressao']),
  ...['P03','P15','PA01','NC03'].map(id => [id,'movimento']),
]);

function estilo(acoes, sessoes, passagens) {
  const ordem = [...acoes].sort((a, b) => b[1] - a[1]);
  const total = ordem.reduce((s, [, n]) => s + n, 0);
  const [tipo, n] = ordem[0] ?? [];
  if (sessoes < 3) return { sessoes, total, nome: 'Perfil em formação' };
  if (n === ordem[1]?.[1] || n / total < 0.4) return { sessoes, total, nome: 'Lutador versátil' };
  const [nome, motivo] = perfis.get(tipo);
  const perfil = { sessoes, total, nome, motivo, n };
  if (tipo === 'passagem') {
    perfil.passagens = { ...passagens, outras: n - passagens.pressao - passagens.movimento };
    if (passagens.sessoes >= 3 && passagens.pressao / n >= 0.6) perfil.nome = 'Passador de pressão';
    if (passagens.sessoes >= 3 && passagens.movimento / n >= 0.6) perfil.nome = 'Passador de movimento';
  }
  return perfil;
}

export function calcularDNA({ treinos = [], progresso = {} }, tecnicas, data) {
  const eixos = nomes.map(nome => ({ nome, perguntas: 0, acertos: 0, pontos: 0, relatos: 0 }));
  const porId = new Map();
  for (const t of tecnicas) {
    const eixo = eixos[eixoDNA(t)];
    if (!eixo) continue;
    porId.set(t.id, eixo);
    const p = progresso[t.id];
    if (Number.isSafeInteger(p?.perguntas) && p.perguntas > 0 && Number.isSafeInteger(p.acertos) &&
      p.acertos >= 0 && p.acertos <= p.perguntas) {
      eixo.perguntas += p.perguntas;
      eixo.acertos += p.acertos;
    }
  }
  const inicio = somarDias(data, -89);
  const acoes = new Map();
  const passagens = { pressao: 0, movimento: 0, sessoes: 0 };
  let sessoes = 0;
  for (const t of treinos) {
    if (!(t.data >= inicio && t.data <= data)) continue;
    const eventos = (t.rolas?.detalhes ?? []).flatMap(d => d.eventos ?? []);
    const feitos = eventos.filter(e => porEvento.has(e.tipo));
    // Se o resultado aparece nos dois formulários, os detalhes substituem o placar daquele tipo.
    const tipos = new Set(feitos.map(e => e.tipo));
    for (const x of t.placar?.eu ?? []) {
      if (!tipos.has(x.resultado) && porEvento.has(x.resultado)) feitos.push({ tipo: x.resultado, tecnicaId: x.tecnicaId });
    }
    let temEstilo = false, identificada = false;
    for (const x of feitos) {
      const tipo = x.tipo === 'recuperacao' ? 'defesa' : x.tipo;
      if (!perfis.has(tipo)) continue;
      temEstilo = true;
      if (tipo === 'passagem' && porId.get(x.tecnicaId) === eixos[1] && familias.has(x.tecnicaId)) {
        passagens[familias.get(x.tecnicaId)]++;
        identificada = true;
      }
      acoes.set(tipo, (acoes.get(tipo) ?? 0) + 1);
    }
    if (temEstilo) sessoes++;
    if (identificada) passagens.sessoes++;

    const registrar = (eixo, pontos, relatos = 1) => {
      if (!eixo) return;
      eixo.pontos += pontos;
      eixo.relatos += relatos;
    };
    const resultados = new Map();
    for (const x of feitos) {
      const chave = porId.has(x.tecnicaId) ? x.tecnicaId : x.tipo;
      resultados.set(chave, { eixo: eixos[porEvento.get(x.tipo)], pontos: 1 });
    }
    for (const id of t.naoFuncionouIds ?? []) resultados.set(id, { eixo: porId.get(id), pontos: 0 });
    const p = t.plano;
    if (p?.tecnicaId && p.tentou !== 'nao' && ['sim', 'parcial', 'nao'].includes(p.funcionou)) {
      resultados.set(p.tecnicaId, { eixo: porId.get(p.tecnicaId), pontos: p.funcionou === 'sim' ? 1 : p.funcionou === 'parcial' ? 0.5 : 0 });
    }
    const detalhados = new Map();
    for (const x of eventos) {
      if (!porId.has(x.tecnicaId) || !(x.tipo === 'tentativa' || porEvento.has(x.tipo))) continue;
      const linha = detalhados.get(x.tecnicaId) ?? { eixo: porId.get(x.tecnicaId), pontos: 0, relatos: 0 };
      linha.relatos++;
      if (x.tipo !== 'tentativa') linha.pontos++;
      detalhados.set(x.tecnicaId, linha);
    }
    for (const [id, linha] of detalhados) resultados.set(id, linha);
    // Uma contagem explícita de tentativas vale mais que o resultado binário do golpe.
    for (const { tecnicaId, total } of t.rolas?.tentativas ?? []) {
      if (!Number.isSafeInteger(total) || total <= 0 || porId.get(tecnicaId) !== eixos[2]) continue;
      const acertos = (t.placar?.eu ?? []).filter(x => x.resultado === 'finalizacao' && x.tecnicaId === tecnicaId).length;
      if (acertos > total) continue;
      resultados.delete(tecnicaId);
      registrar(eixos[2], acertos, total);
    }
    for (const { eixo, pontos, relatos } of resultados.values()) registrar(eixo, pontos, relatos);
  }
  for (const e of eixos) {
    e.teoria = e.perguntas ? Math.round(100 * e.acertos / e.perguntas) : null;
    e.pratica = e.relatos ? Math.round(100 * e.pontos / e.relatos) : null;
  }
  const perfil = estilo(acoes, sessoes, passagens);
  perfil.amostra = sessoes < 3 ? 'Em formação' : sessoes < 8 ? 'Preliminar' : 'Recorrente';
  return { eixos, perfil };
}
