// Etapa independente e local. Só recebe fontes editoriais e dados do app.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {cpSync,mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const raiz=fileURLToPath(new URL('../../',import.meta.url));
const normalizar=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim();

// Não confiar só no gerador. Conferir os vínculos efetivamente entregues ao navegador.
export function inspecionarConteudo({tecnicas,guias=[]},analises) {
  const erros=[], questoes=new Map(), sequencias=new Map();
  for(const t of [...tecnicas,...guias]) {
    if(!t.passos?.length) continue;
    const chave=JSON.stringify([t.modalidade,t.posicao_partida,t.posicao_chegada,...t.passos]
      .map(x=>normalizar(x??'')));
    if(sequencias.has(chave)) erros.push(t.id+' · mesmos passos e posições de '+sequencias.get(chave));
    sequencias.set(chave,t.id);
  }
  for(const t of tecnicas) {
    const videos=new Set(t.videos.map(v=>v.youtube_id));
    const ids=new Set(), textos=new Set();
    for(const [i,p] of t.perguntas.entries()) {
      const id=p.id??t.id+'#'+i;
      const onde=t.id+' / '+id;
      const texto=normalizar(p.enunciado);
      const opcoes=p.alternativas.map(normalizar);
      const chave=JSON.stringify([texto,...opcoes.sort()]);
      if(ids.has(id)) erros.push(onde+' · identificador repetido');
      if(textos.has(texto)) erros.push(onde+' · enunciado repetido na ficha');
      else if(questoes.has(chave)) erros.push(onde+' · questão idêntica a '+questoes.get(chave));
      if(opcoes.length!==4 || new Set(opcoes).size!==4) erros.push(onde+' · alternativas repetidas ou em número incorreto');
      ids.add(id);
      textos.add(texto);
      questoes.set(chave,onde);
      const refs=p.revisoes_video??[];
      const vistos=new Set();
      if(p.youtube_id && !refs.some(r=>r.youtube_id===p.youtube_id && r.inicio_seg===p.timestamp_seg))
        erros.push(onde+' · falta o recorte da questão específica');
      for(const r of refs) {
        const a=analises[r.youtube_id];
        if(vistos.has(r.youtube_id) || !videos.has(r.youtube_id) || r.tecnica_id!==t.id ||
          !Number.isSafeInteger(r.inicio_seg) || a?.status!=='aprovado' ||
          !a.trechos?.some(x=>x.tecnica_id===t.id && x.evidencia?.trim() &&
            Number.isSafeInteger(x.inicio_seg) && Number.isSafeInteger(x.fim_seg) &&
            x.inicio_seg>=0 && x.fim_seg-x.inicio_seg<=30 && x.inicio_seg<=r.inicio_seg &&
            r.inicio_seg<x.fim_seg && x.fim_seg===r.fim_seg))
          erros.push(onde+' · recorte repetido ou sem evidência aprovada correspondente');
        vistos.add(r.youtube_id);
      }
    }
  }
  return erros;
}

export function compararDados(gerados,publicados) {
  const nomes=dir=>readdirSync(dir,{recursive:true,withFileTypes:true})
    .filter(a=>!a.isDirectory()).map(a=>relative(dir,join(a.parentPath,a.name))).sort();
  const arquivos=nomes(gerados), atuais=new Set(nomes(publicados)), erros=[];
  const hash=createHash('sha256');
  for(const caminho of arquivos) {
    const esperado=readFileSync(join(gerados,caminho));
    hash.update(caminho).update(esperado);
    if(!atuais.delete(caminho)) erros.push(caminho+' · arquivo ausente');
    else if(!esperado.equals(readFileSync(join(publicados,caminho))))
      erros.push(caminho+' · arquivo desatualizado');
  }
  for(const caminho of atuais) erros.push(caminho+' · arquivo fora da geração');
  return {arquivos:arquivos.length,digest:hash.digest('hex'),erros};
}

export function fiscalizar(publicados=join(raiz,'public/data')) {
  const inicio=performance.now();
  const dir=mkdtempSync(join(tmpdir(),'fiscal-tatame-'));
  try {
    for(const caminho of ['public/js/jogos/boneco.js','public/js/jogos/conserta.js','public/js/jogos/leitura.js','public/js/nucleo/sorteio.js','tools/gerar-dados.mjs','tools/catalogo.mjs','tools/videos/evidencia.mjs','data'])
      cpSync(join(raiz,caminho),join(dir,caminho),{recursive:true});
    // O processo não recebe as variáveis de ambiente do executor de curadoria.
    execFileSync(process.execPath,['tools/gerar-dados.mjs'],{cwd:dir,env:{},stdio:'pipe'});
    const {arquivos,digest,erros}=compararDados(join(dir,'public/data'),publicados);
    const base=JSON.parse(readFileSync(join(publicados,'tecnicas.json')));
    const analises=JSON.parse(readFileSync(join(dir,'data/videos/analises.json')));
    erros.push(...inspecionarConteudo(base,analises));
    const assinatura=createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url)))
      .update(digest).update(JSON.stringify(erros)).digest('hex');
    return {agente:'fiscal-qualidade',etapa:'fiscalizar',assinatura,
      entrada:{escopo:'projeto',arquivos},
      resultado:{total:erros.length,bloqueantes:erros.length,alertas:erros.slice(0,25)},
      proxima:erros.length?'Corrigir a origem, gerar os dados e repetir a revisão':'Conferir a revisão do commit',
      duracaoMs:performance.now()-inicio};
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}

if(import.meta.main) {
  const r=fiscalizar(process.argv[2]);
  console.log('Fiscal de qualidade ·',r.entrada.arquivos,'arquivos ·',r.resultado.bloqueantes,'bloqueios');
  for(const erro of r.resultado.alertas) console.error('  • '+erro);
  if(r.resultado.bloqueantes) process.exitCode=1;
}
