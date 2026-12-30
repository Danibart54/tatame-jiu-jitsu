// Executado em etapa sem chaves. Somente código e dados públicos entram neste relatório.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {auditarTabela} from '../prato/auditar.mjs';
import {auditar} from '../boneco/auditor.mjs';
import {auditarPedagogia} from './pedagogia.mjs';
import {resumoContexto} from './pedagogia-contexto.mjs';
import {fiscalizar} from './fiscal.mjs';
import {inspecionar} from './projeto.mjs';
import {simularEquipe} from './equipe-treino.mjs';
import {orientar} from '../../public/js/regras/evolucao.js';

const raiz=fileURLToPath(new URL('../../',import.meta.url));
const ler=p=>readFileSync(new URL('../../public/'+p,import.meta.url),'utf8');

export function simularAluno() {
  const tecnicas=JSON.parse(ler('data/tecnicas.json')).tecnicas;
  const lutas=JSON.parse(ler('data/lutas.json'));
  // O cenário é fixo. Não aceita backups, identificadores de alunos ou dados da sessão.
  const ataque=tecnicas.find(t=>t.objetivo_tipo==='finalizar' && t.lutas?.length &&
    t.ligacoes?.some(l=>l.tipo==='defesa'))??tecnicas.find(t=>t.ligacoes?.some(l=>l.tipo==='defesa'));
  if(!ataque) throw Error('Falta uma técnica com defesa para a simulação.');
  const treinos=[{data:'2026-12-17',placar:{sofri:[{resultado:'finalizacao',tecnicaId:ataque.id}]}}];
  const plano=orientar({treinos,tecnicas,lutas,data:'2026-12-18',medir:true});
  if(!plano.jogo?.defesaId || !plano.missao || plano.missao.concluida)
    throw Error('A simulação não produziu uma missão de defesa pendente.');
  const versao=createHash('sha256').update(ler('js/regras/evolucao.js')).update(ler('js/nucleo/datas.js')).digest('hex');
  const versoes={
    explorarLacunas:ler('js/regras/explorador.js'),
    orientarAluno:versao+ler('js/regras/treinador.js')+ler('js/regras/professor-particular.js')+ler('js/nucleo/linguagem.js')
  };
  const equipe=simularEquipe(tecnicas,plano.jogo,'2026-12-18');
  return [...plano.tarefas,...equipe].map(({agente,etapa,resultado,proxima,duracaoMs})=>({
    agente,etapa,assinatura:createHash('sha256').update(JSON.stringify([versoes[etapa]??versao,etapa,resultado])).digest('hex'),
    entrada:etapa==='explorarLacunas'
      ? {escopo:'simulacao',cenario:'Pedido fictício de pesquisa'}
      : {escopo:'simulacao',cenario:'Finalização em treino fictício',tecnica:ataque.id},
    resultado,proxima,duracaoMs
  }));
}

function auditarVisual() {
  const inicio=performance.now();
  const quadros=auditar();
  const sinais=quadros.filter(q=>q.avisos.length);
  const resultado={total:sinais.length,bloqueantes:0,tecnicasComSinais:new Set(sinais.map(q=>q.id)).size};
  const assinatura=createHash('sha256').update(JSON.stringify(quadros)).digest('hex');
  return {agente:'auditor-visual',etapa:'auditarVisual',assinatura,
    entrada:{escopo:'projeto',quadros:quadros.length},resultado,
    proxima:sinais.length?'conferir contatos no auditor visual':'acompanhar',duracaoMs:performance.now()-inicio};
}

function auditarNutricao() {
  const inicio=performance.now();
  const relatorio=auditarTabela();
  const {alimentos,medidas,avisos,erros}=relatorio.resumo;
  const assinatura=createHash('sha256').update(JSON.stringify(relatorio)).digest('hex');
  return {agente:'auditor-nutricional',etapa:'auditarNutricao',assinatura,
    entrada:{escopo:'projeto',alimentos,medidas},resultado:{total:avisos+erros,bloqueantes:erros},
    proxima:erros?'corrigir dados nutricionais':avisos?'conferir fontes nutricionais':'acompanhar',duracaoMs:performance.now()-inicio};
}

export function revisarProjeto() {
  return [...inspecionar(raiz),fiscalizar(),auditarVisual(),auditarNutricao(),...simularAluno()];
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const tarefas=revisarProjeto();
  // O relatório do coordenador mantém seu contrato de tarefas e só o CI
  // recebe estas contagens. Não há acesso ao cofre, ao aluno ou a APIs.
  const {tecnicas,principios}=JSON.parse(ler('data/tecnicas.json'));
  const itens=auditarPedagogia(tecnicas,principios);
  const c=resumoContexto(itens);
  const bloqueios=tarefas.reduce((n,t)=>n+(t.resultado.bloqueantes??0),0)+c.invalidas+c.erros;
  const pedagogia=[
    '- Quiz · '+c.avaliadas+' questões avaliadas, '+c.invalidas+' inválidas, '+c.erros+' com inconsistência de gabarito ou explicação, '+c.sinais+' com indícios contextuais.',
    '- '+c.semelhantes+' com vocabulário semelhante, incluindo '+c.permutacoes+' permutações verificadas. Origem inconclusiva em '+c.origemInconclusiva+' e distante em '+c.origemDistante+'.'
  ];
  const resumo=['### Revisão do Tatame','',...tarefas.map(t=>
    '- '+t.agente+' · '+(t.entrada.escopo==='simulacao'?'simulação concluída':
      t.resultado.total+' alertas, '+t.resultado.bloqueantes+' bloqueios')),...pedagogia,''].join('\n');
  console.log(resumo);
  for(const p of itens) if(!p.contexto || p.contexto.erros.length || p.contexto.sinais.length)
    console.log('  • '+JSON.stringify([p.tecnica_id,p.pergunta_id,p.alertas]));
  for(const t of tarefas) for(const aviso of t.resultado.alertas??[]) console.log('  • '+JSON.stringify(aviso));
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,resumo);
  if(process.env.TATAME_RELATORIO) writeFileSync(process.env.TATAME_RELATORIO,JSON.stringify(tarefas),{mode:0o600});
  if(bloqueios && process.argv.includes('--ci')) process.exitCode=1;
}
