import { execFileSync } from 'node:child_process';
import { Db } from './db';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { load, source, curation } from './import';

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

// Não imprimir a saída do subprocesso, que pode incluir dados da conexão.
function migrate() {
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

/** A curadoria publica no Git; cada entrega leva o resultado ao banco. Uma versão restaurada à mão fica. */
async function refresh(db: Db) {
  const last = await db.release.findFirst({
    orderBy: { id: 'desc' },
    select: { actor: true },
  });
  if (last?.actor.startsWith('restore:')) return 'preservado';

  const now = await db.catalog.findUnique({ where: { id: 'public' } });
  if (!now) return 'preservado';
  const manifest = __dirname + '/catalog.sha256';
  const bundled = existsSync(manifest) && readFileSync(manifest, 'utf8').trim();
  const packet = bundled === now.checksum ? null : source();
  const result =
    !packet || now.checksum === packet.catalog.checksum
      ? 'em dia'
      : await load(db, packet, 'deploy');
  await curation(db);
  return result;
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
    const applied = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    const files = readdirSync('prisma/migrations', {
      withFileTypes: true,
    }).filter((entry) => entry.isDirectory());
    if (applied[0].n < files.length) {
      console.log('Aplicando migrations novas do Tatame.');
      migrate();
    }
    if (await db.catalog.count())
      // Um acervo que não carrega não derruba a API: fica o anterior.
      return refresh(db).catch(() => {
        console.error('Acervo novo não carregou. Mantido o anterior.');
        return 'preservado';
      });
  } else {
    console.log('Esquema vazio. Aplicando migrations do Tatame.');
    migrate();
  }
  const result = await load(db, undefined, 'bootstrap');
  await curation(db);
  return result;
}
