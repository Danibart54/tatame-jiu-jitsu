import { Db, lock } from '../db';
import { Prisma } from '@prisma/client';
import {
  ForbiddenException,
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { digest } from '../db';

export async function studentWrite(tx: Prisma.TransactionClient, uid: string) {
  await lock(tx, 'student:' + uid);
  if (await tx.erasure.findUnique({ where: { uid: digest(uid) } }))
    throw new ForbiddenException();
}
// Efeitos locais e confirmação são atômicos. Outros consumidores ignoram as linhas bloqueadas.
export async function dispatch(db: Db) {
  return db.$transaction(async (tx) => {
    const batch = await tx.$queryRaw<
      { id: number; kind: string }[]
    >`SELECT id,kind FROM "Event" WHERE "handledAt" IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED`;
    const counts = new Map<string, number>();
    for (const event of batch)
      counts.set(event.kind, (counts.get(event.kind) ?? 0) + 1);
    for (const [key, value] of [...counts].sort()) {
      await tx.counter.upsert({
        where: { key },
        create: { key, value },
        update: { value: { increment: value } },
      });
    }
    if (batch.length)
      await tx.event.updateMany({
        where: { id: { in: batch.map((e) => e.id) } },
        data: { handledAt: new Date() },
      });
    return batch.length;
  });
}
@Injectable()
export class Dispatcher implements OnModuleInit, OnModuleDestroy {
  constructor(private db: Db) {}
  private timer?: NodeJS.Timeout;
  private running?: Promise<unknown>;
  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      if (!this.running)
        this.running = dispatch(this.db)
          .catch(() => console.error('Falha ao consumir eventos'))
          .finally(() => {
            this.running = undefined;
          });
    }, 2000);
    this.timer.unref();
  }
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }
}
