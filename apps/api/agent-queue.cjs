// Processo curto. Não registrar o ambiente, o pacote nem erros do driver.
const { PrismaClient } = require('@prisma/client');
const { readFileSync } = require('node:fs');
const db = new PrismaClient({ log: [] });
async function run() {
  const { id, revision, envelope, pending, tasks } = JSON.parse(readFileSync(0, 'utf8'));
  const where = { id };
  if (envelope !== undefined) {
    const data = { envelope, pending, tasks };
    if (revision === 0) await db.agentQueue.create({ data: { id, ...data } });
    else {
      if (!Number.isSafeInteger(revision) || revision < 1) throw Error();
      const r = await db.agentQueue.updateMany({
        where: { id, revision },
        data: { ...data, revision: { increment: 1 } },
      });
      if (r.count !== 1) throw Error();
    }
    return { revision: revision + 1 };
  }
  return db.agentQueue.findUniqueOrThrow({ where, select: { revision: true, envelope: true } });
}
run()
  .then((x) => process.stdout.write(JSON.stringify(x)))
  .catch(() => {
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
