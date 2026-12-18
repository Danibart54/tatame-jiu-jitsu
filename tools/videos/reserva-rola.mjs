import {createECDH} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {abrir,acordo,executor} from './cofre.mjs';
import {baixar,gravarRemoto} from './estado-remoto.mjs';
import {aoReservar,controle,lerEstado,gravarEstado,pasta} from './cota.mjs';

export const modelo='gemini-3.6-flash';
function remoto(){
  const {origem,conteudo}=baixar();
  const local=lerEstado(join(pasta,'transferencia.json'));
  let chave;
  if(local){
    const par=createECDH('prime256v1');
    par.setPrivateKey(local.privada,'hex');
    if(origem!==par.getPublicKey('hex')) throw Error('Origem diferente.');
    chave=acordo(par,local.publica);
  } else chave=acordo(executor(process.env.CURADORIA_CHAVE),origem);
  const dados=abrir(chave,conteudo);
  return {dados,salvar:()=>gravarRemoto(chave,origem,dados)};
}

// Uso exclusivo do processo de linha de comando. Nunca espelhar os dados do aluno.
export async function reservarRola(consulta,carregar=remoto){
  process.env.GEMINI_MODEL=modelo;
  const {dados,salvar}=carregar();
  const {cota,fila}=dados;
  const l=cota?.limites;
  if(!Array.isArray(cota?.historico)||fila?.modelo!==modelo||l?.modelo!==modelo||
    l.gratuito!==true||l.rpm!==5||l.rpd!==20||l.tpm!==250000) throw Error('Cota gratuita não confirmada.');
  const dir=mkdtempSync(join(tmpdir(),'tatame-cota-'));
  const arquivo=join(dir,'cota.json');
  const indice=cota.historico.length;
  let reserva;
  try {
    gravarEstado(arquivo,cota);
    aoReservar(()=>{
      dados.cota=lerEstado(arquivo);
      salvar(); // se outro executor avançou, o Git recusa e a consulta não começa
      reserva=dados.cota.historico[indice];
    });
    return await controle(dir).executar('rola-pessoal',100000,consulta);
  } finally {
    aoReservar(()=>{});
    if(reserva){
      try {
        const final=lerEstado(arquivo);
        const atual=carregar();
        const nova=atual.dados.cota;
        if(JSON.stringify(nova.historico[indice])!==JSON.stringify(reserva)) throw Error();
        nova.historico[indice]=final.historico[indice];
        if(final.ate>(nova.ate||0)) Object.assign(nova,{ate:final.ate,motivo:final.motivo});
        atual.salvar();
      } catch { console.warn('Reserva mantida sem confirmar medição. Não repita a chamada.'); }
    }
    rmSync(dir,{recursive:true,force:true});
  }
}
