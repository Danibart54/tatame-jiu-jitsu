import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const piloto = ['ofRn_1RHCcg','cSZwmva4aC8','ohzQaWFNb7Y','YpPFP0CI0u8','ylSN3Ww8MTQ',
  'wbgNVFqFTTo','wcBX6f8IDms','LiJjKHly97w','EcOIGzL9SBU','QWK2dilEapc'];
export const ler = caminho => JSON.parse(readFileSync(caminho, 'utf8'));
function gravar(caminho, dados) {
  mkdirSync(dirname(caminho), {recursive:true});
  const tmp = caminho + '.' + randomUUID() + '.tmp';
  writeFileSync(tmp, JSON.stringify(dados, null, 2) + '\n', {mode:0o600});
  renameSync(tmp, caminho);
}
const hash = valor => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
const exigir = (ok, msg) => { if (!ok) throw Error(msg); };

export function catalogar(tecnicas) {
  const videos = Object.create(null);
  for (const {id,nome,videos: fontes} of tecnicas) {
    for (const {youtube_id} of fontes) {
      exigir(/^[\w-]{11}$/.test(youtube_id), 'ID inválido em ' + id);
      const v = videos[youtube_id] ??= {youtube_id, tecnicas:[]};
      if (!v.tecnicas.some(t => t.id === id)) v.tecnicas.push({id,nome});
    }
  }
  return videos;
}

function validar(v, trechos) {
  exigir(Array.isArray(trechos) && trechos.length <= 200, 'Lista de trechos inválida.');
  return trechos.map(t => {
    const {tecnica_id,inicio_seg,fim_seg,evidencia,confianca} = t ?? {};
    exigir(v.tecnicas.some(x => x.id === tecnica_id), 'Técnica fora do vídeo.');
    exigir(Number.isSafeInteger(inicio_seg) && Number.isSafeInteger(fim_seg) &&
      inicio_seg >= 0 && inicio_seg < fim_seg && fim_seg <= v.duracao_seg, 'Intervalo fora do vídeo.');
    exigir(typeof evidencia === 'string' && evidencia.trim() && evidencia.length <= 500, 'Descreva a evidência em até 500 caracteres.');
    exigir(['alta','media','baixa'].includes(confianca), 'Confiança inválida.');
    return {tecnica_id,inicio_seg,fim_seg,evidencia:evidencia.trim(),confianca};
  });
}

export function cobertura(tecnicas,trechos) {
  const longos = [], curtos = new Set(), presentes = new Set();
  for (const [i,t] of trechos.entries()) {
    presentes.add(t.tecnica_id);
    if (t.fim_seg-t.inicio_seg>30) longos.push(i+1);
    else curtos.add(t.tecnica_id);
  }
  const faltam=tecnicas.filter(t=>!presentes.has(t.id)).map(t=>t.id);
  return {longos,faltam,comRecorte:curtos.size};
}

// Regra automática (decisão do dono, 21/12/2026): o trecho entra sem clique humano só quando a triagem não deixou
// nenhuma dúvida. Vídeo sem avisos, trecho de até 30 s com confiança alta e nota, compatibilidade e segurança >= 85.
export const NOTA_AUTOMATICA = 85;
export function trechosAutomaticos(v) {
  // Nas análises antigas, as notas e os avisos pertencem ao complemento.
  const {trechos=[],avisos=[]} = v.complemento ?? v;
  if (!v.disponivel || avisos.length || (v.avisos ?? []).length) return [];
  const boa = id => {
    const q = v.qualidade?.[id];
    return [q?.nota,q?.criterios?.compatibilidade,q?.criterios?.seguranca].every(n => n >= NOTA_AUTOMATICA);
  };
  return trechos.filter(t => t.confianca === 'alta' && t.fim_seg-t.inicio_seg <= 30 && boa(t.tecnica_id));
}

// Por que um vídeo analisado não passou, na ordem em que a regra acima barra. Serve só para contar no relatório público.
export function motivoRecusa(v) {
  const {trechos=[],avisos=[]} = v.complemento ?? v;
  if (!trechos.length) return 'semTrecho';
  if (avisos.length || (v.avisos ?? []).length) return 'aviso';
  const curtos = trechos.filter(t => t.fim_seg-t.inicio_seg <= 30);
  if (!curtos.length) return 'longo';
  return curtos.some(t => t.confianca === 'alta') ? 'nota' : 'confianca';
}

export function curadoria(raiz,dir=join(raiz,'videos')) {
  const arquivo = join(dir,'curadoria.json');
  const publicado = join(raiz,'data/videos/analises.json');
  const indice = join(raiz,'data/videos/catalogo.json');
  const base = () => ler(join(raiz,'public/data/tecnicas.json')).tecnicas;
  const cache = () => Object.assign(Object.create(null), existsSync(arquivo) ? ler(arquivo) : {});
  function gerar() {
    const catalogo = catalogar(base());
    gravar(indice, catalogo);
    return Object.keys(catalogo).length;
  }
  function listar() {
    const fichas = base();
    const catalogoOficial = catalogar(fichas);
    const previstos = Object.assign(Object.create(null), catalogoOficial);
    exigir(hash(ler(indice)) === hash(previstos), 'Catálogo divergente. Execute catalogar.');
    const local = cache();
    const aprovados = ler(publicado);
    for (const [id, x] of Object.entries(local)) {
      if (!x.candidato) continue;
      const v = previstos[id] ??= {youtube_id:id,tecnicas:[]};
      for (const t of x.candidato.tecnicas) {
        if (!v.tecnicas.some(f=>f.id===t.id)) v.tecnicas.push(t);
      }
    }
    return Object.values(previstos).map(c => {
      const id = c.youtube_id;
      const x = local[id] ?? {};
      const anterior = aprovados[id];
      const v = {status:'candidato',trechos:anterior?.trechos ?? [],...x,...c};
      // Um vídeo novo só pode ser associado ao catálogo oficial após a revisão.
      v.oficial = !x.candidato || Object.hasOwn(catalogoOficial, id);
      // Metadados expiram. A revisão fica preservada para a próxima consulta.
      if (v.verificado && (v.vinculo !== hash(v.tecnicas) || Date.now() - Date.parse(v.verificado) > 7*86400000)) {
        v.disponivel = false;
        v.status = 'candidato';
        v.motivo = 'Verificação expirada';
      }
      const revisao=cobertura(v.tecnicas,v.trechos);
      if (v.status==='analisado' && (revisao.faltam.length || revisao.longos.length)) v.status='revisao';
      return {...v,cobertura:revisao,versao:hash(v)};
    });
  }
  function obter(id) {
    const v = listar().find(v => v.youtube_id === id);
    exigir(v,'Vídeo fora do catálogo.');
    return v;
  }
  function salvar(v, patch) {
    exigir(obter(v.youtube_id).versao === v.versao,'Dados alterados. Atualize o painel.');
    const local = cache();
    local[v.youtube_id] = {...local[v.youtube_id], ...patch};
    gravar(arquivo,local);
    return obter(v.youtube_id);
  }
  function verificar(alvos, dados) {
    const atuais = new Map(listar().map(v=>[v.youtube_id,v]));
    const local = cache();
    for (const [i,v] of alvos.entries()) {
      exigir(atuais.get(v.youtube_id)?.versao === v.versao,'Vídeo alterado durante a consulta. Repita a verificação.');
      const meta = dados[i];
      const antigo = local[v.youtube_id];
      local[v.youtube_id] = atualizar(v,meta,antigo);
    }
    gravar(arquivo,local);
    return alvos.map(v=>local[v.youtube_id]);
  }
  function atualizar(v, meta, antigo) {
    exigir(meta.youtube_id === v.youtube_id,'Resposta de outro vídeo.');
    const igual = antigo?.disponivel && antigo.duracao_seg === meta.duracao_seg &&
      antigo.titulo === meta.titulo && antigo.vinculo === hash(v.tecnicas);
    const status = !meta.disponivel ? 'indisponivel' : igual ? antigo.status :
      v.trechos.length ? 'revisao' : 'disponivel';
    const atualizado={...antigo,...meta,status,vinculo:hash(v.tecnicas),verificado:new Date().toISOString()};
    if(!igual && antigo && !antigo.revisado && (antigo.modelo || antigo.trechos?.length)) {
      // Título, duração, disponibilidade ou vínculos mudaram. O trecho e suas notas
      // não provam mais nada sobre a versão nova. Conservar a medição em cota.json.
      for(const campo of ['modelo','qualidade','auditoria','complemento','quizGuia','avaliadoEm','avisos','uso'])
        delete atualizado[campo];
      atualizado.trechos=[];
      atualizado.analiseVencida=true;
      atualizado.revalidarDesde=atualizado.verificado;
      if(meta.disponivel) atualizado.status='disponivel';
    }
    return atualizado;
  }
  function elegivel(v) {
    exigir(v.disponivel && v.duracao_seg > 0 && v.vinculo === hash(v.tecnicas),
      'Verifique o vídeo e os vínculos antes de continuar.');
  }
  function analisar(v, resultado) {
    elegivel(v);
    exigir(v.status === 'disponivel','Já existe uma análise ou decisão.');
    const trechos = validar(v,resultado.trechos);
    const avisos = resultado.avisos ?? [];
    const qualidade=resultado.qualidade??{};
    const auditoria=resultado.auditoria??[];
    const revisarQualidade=Object.values(qualidade).some(q=>q.classe!=='excelente');
    return salvar(v,{trechos,avisos,qualidade,auditoria,analiseVencida:false,
      ...(!v.oficial && (resultado.quizGuia || v.quizGuia) ? {quizGuia:resultado.quizGuia??[]} : {}),modelo:resultado.modelo,uso:resultado.uso,
      avaliadoEm:new Date().toISOString(),
      status:!revisarQualidade && !avisos.length && trechos.length && trechos.every(t => t.confianca === 'alta') ? 'analisado' : 'revisao'});
  }
  // Vídeos analisados antes das notas conservam a evidência original e a decisão humana.
  function complementar(v, resultado) {
    elegivel(v);
    exigir(!v.avaliadoEm && !v.complemento && (v.modelo || v.trechos.length) && v.status!=='rejeitado',
      'Vídeo sem análise anterior elegível para complemento.');
    const {modelo,uso,avisos=[],qualidade={},auditoria=[]}=resultado;
    const complemento={modelo,uso,avisos,trechos:validar(v,resultado.trechos)};
    return salvar(v,{complemento,qualidade,auditoria,avaliadoEm:new Date().toISOString()});
  }
  // Pergunta mudou, vídeo não: troca só os pareceres. Trechos, notas e data da análise ficam, e o que está no ar continua.
  function reconferir(v, auditoria, assinatura) {
    elegivel(v);
    exigir(v.modelo && v.status !== 'rejeitado' && Array.isArray(auditoria),'Vídeo sem análise para reconferir.');
    return salvar(v,{auditoria,reconferido:assinatura});
  }
  function revisar({youtube_id,versao,status,trechos,confirmado,nota}) {
    const v = obter(youtube_id);
    exigir(v.versao === versao,'Dados alterados. Atualize o painel.');
    elegivel(v);
    exigir(['aprovado','rejeitado','revisao'].includes(status),'Decisão inválida.');
    const itens = status === 'rejeitado' ? [] : validar(v,trechos);
    if (status === 'aprovado') exigir(!cobertura(v.tecnicas,itens).longos.length,'Recorte cada movimento em até 30 segundos antes de aprovar.');
    if (status === 'aprovado') exigir(confirmado === true && itens.length,'Confira a reprodução e pelo menos um trecho.');
    const texto = typeof nota === 'string' ? nota.trim() : '';
    exigir(texto.length <= 500 && (status !== 'rejeitado' || texto),'Informe o motivo da rejeição em até 500 caracteres.');
    const revisado = new Date().toISOString();
    const decisao = {revisado,status,nota:texto,antes:v.trechos,trechos:itens};
    return salvar(v,{status,trechos:itens,revisado,decisoes:[...(v.decisoes??[]),decisao]});
  }
  function exportar() {
    const saida = ler(publicado);
    for (const v of listar()) {
      if (saida[v.youtube_id]?.origem === 'automatica' && !v.revisado) continue; // Só exportarAutomatico revê estas.
      if (!v.oficial) continue; // Aprovação do trecho não inclui a promoção do candidato.
      if (v.status === 'aprovado') {
        elegivel(v);
        saida[v.youtube_id] = {status:v.status,revisado:v.revisado,trechos:validar(v,v.trechos)};
      } else if (['rejeitado','indisponivel','revisao'].includes(v.status)) delete saida[v.youtube_id];
    }
    gravar(publicado,saida);
    return Object.keys(saida).length;
  }
  // Lê a fila e escreve só o arquivo de autoria. A decisão humana, quando existe, sempre vence.
  // `defesas` traz as técnicas inéditas do lote de ampliação: o trecho libera a futura ficha, sem criá-la.
  function exportarAutomatico(defesas = {}) {
    const saida = ler(publicado);
    const r = {videos:0,trechos:0,tecnicas:new Set(),retirados:0,semVerificacao:0,naoPassaram:0,
      motivos:{semTrecho:0,aviso:0,longo:0,confianca:0,nota:0}};
    for (const v of listar()) {
      if (!v.oficial && !v.tecnicas.every(t => defesas[t.id])) continue;
      const id = v.youtube_id, anterior = saida[id];
      const retirar = () => { if (anterior) { delete saida[id]; r.retirados++; } };
      if (v.analiseVencida || ['rejeitado','indisponivel'].includes(v.status)) { retirar(); continue; }
      // Sem análise ou com a consulta vencida: não entra nada novo e o que já estava liberado fica.
      if (v.status === 'candidato' || !v.disponivel || !v.modelo || v.vinculo !== hash(v.tecnicas)) { r.semVerificacao++; continue; }
      if (v.revisado) {
        if (v.status !== 'aprovado') retirar();
        else if (v.oficial) saida[id] = {status:'aprovado',revisado:v.revisado,trechos:validar(v,v.trechos)};
        continue;
      }
      const trechos = validar(v,trechosAutomaticos(v));
      if (!trechos.length) {
        r.naoPassaram++;
        r.motivos[motivoRecusa(v)]++;
        if (anterior?.origem === 'automatica') retirar();
        continue;
      }
      saida[id] = {status:'aprovado',origem:'automatica',revisado:v.avaliadoEm,trechos};
      r.videos++;
      r.trechos += trechos.length;
      for (const t of trechos) r.tecnicas.add(t.tecnica_id);
    }
    gravar(publicado,saida);
    return {...r,tecnicas:r.tecnicas.size};
  }
  function candidato(youtube_id,tecnica,nome) {
    const t = base().find(x => x.id === tecnica) ??
      (/^[A-Z]{1,2}\d{2}$/.test(tecnica) && nome?.trim() && {id:tecnica,nome:nome.trim()});
    const anterior = listar().find(v=>v.youtube_id===youtube_id);
    exigir(t && /^[\w-]{11}$/.test(youtube_id) && !anterior?.tecnicas.some(x=>x.id===tecnica),
      'Informe um vínculo novo e, para técnica inédita, também o nome.');
    const local = cache();
    const entrada = local[youtube_id] ??= {};
    const proposta = entrada.candidato ??= {youtube_id,tecnicas:[]};
    proposta.tecnicas.push({id:t.id,nome:t.nome});
    gravar(arquivo,local);
  }
  return {gerar,listar,obter,verificar,analisar,complementar,reconferir,revisar,exportar,exportarAutomatico,candidato};
}
