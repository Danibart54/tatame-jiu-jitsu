import {createCipheriv,createDecipheriv,createECDH,randomBytes,scryptSync,hkdfSync} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';

// O executor guarda apenas seu segredo no Actions. A origem mantém sua própria
// chave privada local para consultar o resultado sem receber o segredo do Actions.
export function executor(segredo) {
  if(!segredo || segredo.length<32) throw Error('Configure CURADORIA_CHAVE com pelo menos 32 caracteres aleatórios.');
  const par=createECDH('prime256v1');
  par.setPrivateKey(scryptSync(segredo,'tatame/curadoria/v1',32));
  return par;
}
export function acordo(par,publica) {
  const segredo=par.computeSecret(publica,'hex');
  return hkdfSync('sha256',segredo,'tatame','curadoria/v1',32);
}
export function cifrar(chave,dados) {
  const iv=randomBytes(12);
  const aes=createCipheriv('aes-256-gcm',chave,iv);
  const corpo=Buffer.concat([aes.update(gzipSync(JSON.stringify(dados))),aes.final()]);
  return Buffer.concat([iv,aes.getAuthTag(),corpo]).toString('base64');
}
export function abrir(chave,conteudo) {
  const pacote=Buffer.from(conteudo,'base64');
  const aes=createDecipheriv('aes-256-gcm',chave,pacote.subarray(0,12));
  aes.setAuthTag(pacote.subarray(12,28));
  return JSON.parse(gunzipSync(Buffer.concat([aes.update(pacote.subarray(28)),aes.final()])));
}
