import { Db } from './db';
import { processOne, Providers } from './queue';
import { source } from './import';
import { catalog } from './catalog';
import { setTimeout as sleep } from 'node:timers/promises';
import { resolve, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

export function checkEnv(env: NodeJS.ProcessEnv) {
  if (
    env.WORKER_ENABLED !== 'true' ||
    env.FREE_TIER_CONFIRMED !== 'true' ||
    env.EXCLUSIVE_QUOTA !== 'true' ||
    env.GEMINI_MODEL !== 'gemini-3.6-flash' ||
    env.GEMINI_ALTERNATIVA_GRATUITA ||
    !env.GEMINI_API_KEY?.trim() ||
    !env.YOUTUBE_API_KEY?.trim() ||
    !env.QUOTA_DIR ||
    !isAbsolute(env.QUOTA_DIR)
  )
    throw Error('Worker desativado ou configuração gratuita incompleta');
  return env.QUOTA_DIR;
}
async function run(db: Db) {
  const dir = checkEnv(process.env);
  const moduleUrl = (name: string) =>
    pathToFileURL(resolve('../../tools/videos/' + name + '.mjs')).href;
  const { consultarVideos, analisarVideo } = await import(moduleUrl('apis'));
  const { controle } = await import(moduleUrl('cota'));
  const quota = controle(dir);
  if (!quota.resumo().limites)
    quota.configurar({ rpm: 5, tpm: 220000, rpd: 20, gratuito: true });
  const revision = source().catalog.checksum;
  const api: Providers = {
    youtube: async (id) => (await consultarVideos([id]))[0],
    gemini: (youtube_id, meta, tecnicas) =>
      analisarVideo({ ...meta, youtube_id, tecnicas, oficial: true }, dir),
  };
  let stop = false;
  process.once('SIGTERM', () => (stop = true));
  process.once('SIGINT', () => (stop = true));
  while (!stop) {
    const { limites, ate } = quota.resumo();
    if (
      !limites ||
      limites.rpm > 4 ||
      limites.tpm > 198000 ||
      limites.rpd > 18 ||
      (await catalog(db)).checksum !== revision
    )
      throw Error('Confira a cota e a revisão local');
    await sleep(
      (await processOne(db, api, new Date(), ate ?? 0)) ? 1000 : 10000,
    );
  }
}
if (require.main === module) {
  const db = new Db();
  run(db)
    .catch(() => {
      console.error(
        'Worker interrompido. Confira configuração, cota, banco e catálogo.',
      );
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
