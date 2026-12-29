import { execFileSync } from 'node:child_process';
import { Db } from './db';
import { load } from './import';

// Ativação inicial limitada ao serviço de produção do Tatame no Render.
export function renderTarget(env: NodeJS.ProcessEnv) {
  if (
    env.RENDER !== 'true' ||
    env.RENDER_EXTERNAL_HOSTNAME !== 'tatame-jiu-jitsu.onrender.com'
  )
    return false;
  const u = new URL(env.DATABASE_URL ?? '');
  return (
    ['postgres:', 'postgresql:'].includes(u.protocol) &&
    u.hostname.endsWith('.neon.tech') &&
    !u.hostname.includes('-pooler.') &&
    ['require', 'verify-full'].includes(u.searchParams.get('sslmode') ?? '') &&
    (u.searchParams.get('schema') ?? 'public') === 'public'
  );
}

export async function initializeEmpty(db: Db) {
  const tables = await db.$queryRaw<
    { name: string }[]
  >`SELECT table_name::text AS name FROM information_schema.tables WHERE table_schema=current_schema()`;
  const names = new Set(tables.map((row) => row.name));
  if (names.size) {
    if (
      !names.has('_prisma_migrations') ||
      !names.has('Catalog') ||
      !names.has('Release')
    )
      throw Error('schema');
    if (await db.catalog.count()) return 'preservado';
  } else {
    console.log('Esquema vazio. Aplicando migrations do Tatame.');
    // Não imprimir a saída do subprocesso, que pode incluir dados da conexão.
    execFileSync(
      process.execPath,
      ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
      {
        stdio: 'ignore',
        timeout: 90000,
        env: { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
      },
    );
  }
  return load(db, undefined, 'bootstrap');
}
