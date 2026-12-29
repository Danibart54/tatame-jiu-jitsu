import * as E from '@tatame/nucleo/estado.js';
import * as F from '@tatame/regras/filmar.js';

const trechoDe = (t: any) => (v: any) => E.trechoPrincipal(v.youtube_id, t.id) ?? v.recortes?.[0] ?? null;
/** O vídeo e o trecho do professor usados em "Filme-se e compare" e "Assista e sinta". */
export const fonte = (t: any): any => F.fonteDoProfessor(E.videosDaTecnica(t), trechoDe(t), E.videoFalhando);
export const daParaSentir = (t: any) => !!fonte(t)?.marcado;
