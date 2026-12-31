import { combinar } from './quiz-auto.mjs';
// Leitura local. Um resultado da prova cega não substitui o gesto no vídeo.
import { auditar } from './auditoria.mjs';
import { auditarPedagogia } from './pedagogia.mjs';
import { erroEvidencia, perguntaGeral, versaoPergunta } from './evidencia.mjs';
import { pesos } from './qualidade.mjs';

const contar = (itens, campo) =>
  Object.fromEntries(Object.entries(Object.groupBy(itens, (x) => x[campo])).map(([k, v]) => [k, v.length]));
function disponibilidade(v, agora) {
  const idade = agora - Date.parse(v?.verificado);
  if (!Number.isFinite(idade) || idade < 0) return 'sem_consulta';
  if (idade > 7 * 86400000 || v.motivo === 'Verificação expirada') return 'revalidar';
  if (v.status === 'indisponivel') return 'indisponivel';
  return v.disponivel === true ? 'disponivel' : 'revalidar';
}
export function fontesVerificadas(lista, analises, agora = Date.now()) {
  return lista.filter((v) => disponibilidade(v, agora) === 'disponivel').map((v) => combinar(v, analises));
}
function qualidade(v, t, estado) {
  const c = v?.qualidade?.[t.id]?.criterios;
  if (
    estado !== 'disponivel' ||
    !['analisado', 'revisao', 'aprovado'].includes(v.status) ||
    v.oficial === false ||
    !v.tecnicas?.some((x) => x.id === t.id) ||
    ![...(v.trechos ?? []), ...(v.complemento?.trechos ?? [])].some((x) => x.tecnica_id === t.id) ||
    !Object.keys(pesos).every((k) => Number.isInteger(c?.[k]) && c[k] >= 0 && c[k] <= 100)
  )
    return { faixa: 'sem_nota', nota: null };
  const nota = Math.round(Object.entries(pesos).reduce((n, [k, p]) => n + p * c[k], 0) / 100);
  const menor = Math.min(nota, c.seguranca, c.compatibilidade);
  return { nota, faixa: menor < 70 ? 'alternativa' : menor < 85 ? 'revisao' : 'excelente' };
}
function checar(t, p, analises) {
  if (
    erroEvidencia(p, t.id, analises) ||
    (!perguntaGeral(p) && !t.videos.some((v) => v.youtube_id === p.youtube_id))
  )
    return 'invalido';
  const refs = p.revisoes_video ?? [];
  if (
    !Array.isArray(refs) ||
    refs.some(
      (r) =>
        !r ||
        r.tecnica_id !== t.id ||
        !t.videos.some((v) => v.youtube_id === r.youtube_id) ||
        erroEvidencia({ youtube_id: r.youtube_id, timestamp_seg: r.inicio_seg }, t.id, analises) ||
        !analises[r.youtube_id]?.trechos?.some(
          (x) => x.tecnica_id === t.id && x.inicio_seg <= r.inicio_seg && x.fim_seg === r.fim_seg,
        ),
    )
  )
    return 'invalido';
  return refs.length || !perguntaGeral(p) ? 'recorte' : 'sem_recorte';
}
export function integrar({
  tecnicas,
  principios = [],
  lista = [],
  analises = {},
  provas = {},
  agora = Date.now(),
  quizzes = auditar(tecnicas, fontesVerificadas(lista, analises, agora)),
  pedagogia = auditarPedagogia(tecnicas, principios),
}) {
  const banco = new Map(lista.map((v) => [v.youtube_id, v])),
    videos = new Map(),
    vinculos = [],
    perguntas = [];
  for (const t of tecnicas) {
    const porTecnica = new Map();
    for (const { youtube_id: id } of t.videos ?? []) {
      if (porTecnica.has(id)) continue;
      const v = banco.get(id),
        estado = disponibilidade(v, agora);
      videos.set(id, { youtube_id: id, estado });
      const item = { tecnica_id: t.id, youtube_id: id, estado, ...qualidade(v, t, estado) };
      vinculos.push(item);
      porTecnica.set(id, item);
    }
    for (const p of t.perguntas ?? []) {
      const i = perguntas.length,
        q = quizzes[i],
        ped = pedagogia[i];
      if (
        q?.tecnica_id !== t.id ||
        ped?.tecnica_id !== t.id ||
        ped.pergunta_id !== p.id ||
        (p.id && q.pergunta_id !== p.id) ||
        q.enunciado !== p.enunciado
      )
        throw Error('Pergunta fora de ordem na auditoria integrada.');
      const r = provas[p.id],
        geral = perguntaGeral(p);
      const prova = !geral
        ? 'nao_aplicavel'
        : !r
          ? 'pendente'
          : r.versao !== versaoPergunta(t.id, p)
            ? 'desatualizada'
            : ['confere', 'diverge', 'ambigua'].includes(r.estado)
              ? r.estado
              : 'pendente';
      const vinculo = checar(t, p, analises);
      const fontes = new Set(
        [
          p.youtube_id,
          ...(Array.isArray(p.revisoes_video) ? p.revisoes_video : []).map((x) => x?.youtube_id),
        ].filter(Boolean),
      );
      const fontesAtuais = [...fontes].map((x) => porTecnica.get(x));
      const conflito =
        prova === 'diverge' ||
        prova === 'ambigua' ||
        q.status === 'contraditoria' ||
        q.fontes?.some((x) => x.status === 'contraditoria');
      const risco = fontesAtuais.some((x) => x?.estado === 'indisponivel' || x?.faixa === 'alternativa');
      const acao =
        vinculo === 'invalido'
          ? 'corrigir_vinculo'
          : conflito
            ? 'conflito'
            : risco
              ? 'trocar_fonte'
              : ped.prioridade === 'alta'
                ? 'revisar_texto'
                : fontesAtuais.some((x) => x?.estado !== 'disponivel')
                  ? 'revalidar_fonte'
                  : q.status === 'parcial' || fontesAtuais.some((x) => x?.faixa === 'revisao')
                    ? 'comparar'
                    : ped.prioridade === 'media'
                      ? 'revisar_opcoes'
                      : ['desatualizada', 'pendente'].includes(prova)
                        ? 'prova_cega'
                        : 'acompanhar';
      perguntas.push({
        tecnica_id: t.id,
        pergunta_id: p.id,
        acao,
        prova,
        vinculo,
        parecer: q.status,
        prioridade: ped.prioridade,
      });
    }
  }
  const unicos = [...videos.values()];
  return {
    resumo: {
      tecnicas: tecnicas.length,
      perguntas: perguntas.length,
      videos: unicos.length,
      vinculos: vinculos.length,
      disponibilidade: contar(unicos, 'estado'),
      qualidade: contar(vinculos, 'faixa'),
      pedagogia: contar(perguntas, 'prioridade'),
      prova: contar(perguntas, 'prova'),
      recortes: contar(perguntas, 'vinculo'),
      parecer: contar(perguntas, 'parecer'),
      acoes: contar(perguntas, 'acao'),
    },
    perguntas,
    videos: unicos,
    vinculos,
  };
}

export function prioridades(perguntas) {
  const peso = {
    corrigir_vinculo: 6,
    conflito: 5,
    trocar_fonte: 4,
    revisar_texto: 3,
    comparar: 2,
    revisar_opcoes: 1,
  };
  return new Map(
    perguntas.map((q) => [q.pergunta_id, (peso[q.acao] ?? 0) * 2 + Number(q.prova === 'desatualizada')]),
  );
}
