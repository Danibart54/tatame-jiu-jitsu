import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Db } from './db';
import { unpack } from './learning/state';

/**
 * Leva o progresso do banco para um arquivo no formato do backup do app, que os agentes de jogo já sabem ler.
 * Só leitura. O destino padrão fica em videos/, fora do Git.
 */
export async function studentFile(db: Db, target: string, uid?: string) {
  const rows = await db.studentState.findMany({
    where: uid ? { uid } : {},
    take: 2,
  });
  if (!rows.length) throw Error('Nenhum progresso no banco');
  if (rows.length > 1) throw Error('Há mais de um aluno. Informe STUDENT_UID.');
  const [row] = rows;
  const archives = await db.studentArchive.findMany({
    where: { uid: row.uid },
    orderBy: { year: 'asc' },
  });
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    JSON.stringify({
      app: 'tatame',
      exportadoEm: new Date().toISOString(),
      estado: unpack(row.body),
      arquivo: Object.fromEntries(
        archives.map((a) => [a.year, unpack(a.body)]),
      ),
    }),
    { mode: 0o600 },
  );
  return row.version;
}
if (require.main === module) {
  const db = new Db(),
    target = resolve(process.argv[2] ?? '../../videos/aluno.json');
  studentFile(db, target, process.env.STUDENT_UID)
    .then((version) => console.log('Versão ' + version + ' em ' + target))
    .catch((e) => {
      console.error(e.message.slice(0, 200));
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
