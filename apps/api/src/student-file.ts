import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Db } from './db';
import { unpack } from './learning/state';

/**
 * Leva o progresso do banco para um arquivo no formato do backup do app, que os agentes de jogo já sabem ler.
 * Só leitura. O destino padrão fica em videos/, fora do Git.
 */
async function snapshot(db: Db, uid?: string) {
  return db.$transaction(
    async (tx) => {
      const rows = await tx.studentState.findMany({
        where: uid ? { uid } : {},
        take: 2,
      });
      if (!rows.length) throw Error('Nenhum progresso no banco');
      if (rows.length > 1)
        throw Error('Há mais de um aluno. Informe STUDENT_UID.');
      const [row] = rows;
      const archives = await tx.studentArchive.findMany({
        where: { uid: row.uid },
        orderBy: { year: 'asc' },
      });
      return {
        version: row.version,
        estado: unpack(row.body),
        arquivo: Object.fromEntries(
          archives.map((a) => [a.year, unpack(a.body)]),
        ),
      };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export async function studentFile(db: Db, target: string, uid?: string) {
  const data = await snapshot(db, uid);
  mkdirSync(dirname(target), { recursive: true });
  const tmp = target + '.' + randomUUID();
  try {
    writeFileSync(
      tmp,
      JSON.stringify({
        app: 'tatame',
        exportadoEm: new Date().toISOString(),
        ...data,
      }),
      { mode: 0o600, flag: 'wx' },
    );
    const saved = JSON.parse(readFileSync(tmp, 'utf8'));
    if (
      !isDeepStrictEqual(saved.estado, data.estado) ||
      !isDeepStrictEqual(saved.arquivo, data.arquivo)
    )
      throw Error('Backup inconsistente');
    renameSync(tmp, target);
  } finally {
    rmSync(tmp, { force: true });
  }
  return data.version;
}

export async function verifyBackup(db: Db, target: string, uid?: string) {
  const data = await snapshot(db, uid);
  const backup = JSON.parse(readFileSync(target, 'utf8'));
  if (
    backup.app !== 'tatame' ||
    !isDeepStrictEqual(backup.estado, data.estado) ||
    !isDeepStrictEqual(backup.arquivo ?? {}, data.arquivo)
  )
    throw Error('Conteúdo divergente');
  return data.version;
}
if (require.main === module) {
  const db = new Db();
  const check = process.argv[2] === '--verify';
  const target = resolve(
    process.argv[check ? 3 : 2] ?? '../../videos/aluno.json',
  );
  (check ? verifyBackup : studentFile)(db, target, process.env.STUDENT_UID)
    .then((version) =>
      console.log(
        check
          ? 'Backup confere com a versão ' + version
          : 'Backup criado da versão ' + version,
      ),
    )
    .catch(() => {
      console.error(
        'Falha ao exportar ou conferir. Confira a conta, o arquivo e a conexão.',
      );
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
