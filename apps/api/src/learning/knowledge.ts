import { Injectable } from '@nestjs/common';
import { Db } from '../db';
import { summary, today } from '../catalog';
@Injectable()
export class KnowledgeService {
  constructor(private db: Db) {}
  async map(uid: string) {
    const [techniques, attempts, subs] = await Promise.all([
      this.db.technique.findMany({
        select: {
          ...summary,
          outgoing: {
            where: { kind: 'defesa' },
            select: { target: { select: summary } },
          },
        },
        orderBy: { id: 'asc' },
      }),
      this.db.attempt.groupBy({
        where: { uid },
        by: ['techniqueId'],
        _sum: { score: true, total: true },
        _max: { createdAt: true },
        _count: true,
      }),
      this.db.submission.groupBy({
        where: {
          uid,
          training: {
            deleted: false,
            date: { gte: today(new Date(Date.now() - 29 * 86400000)) },
          },
        },
        by: ['techniqueId', 'side'],
        _count: true,
      }),
    ]);
    const byId = new Map(attempts.map((a) => [a.techniqueId, a]));
    const counts = new Map(subs.map((s) => [s.techniqueId + s.side, s._count]));
    return techniques.map(({ outgoing, ...t }) => {
      const a = byId.get(t.id),
        last = a?._max.createdAt;
      const accuracy = a?._sum.total
        ? Math.round((100 * (a._sum.score ?? 0)) / a._sum.total)
        : null;
      const days = last
        ? Math.floor((Date.now() - last.getTime()) / 86400000)
        : null;
      return {
        ...t,
        accuracy,
        attempts: a?._count ?? 0,
        lastStudy: last ?? null,
        reviewDue: days !== null && days >= ((accuracy ?? 0) < 80 ? 1 : 7),
        applied30d: counts.get(t.id + 'applied') ?? 0,
        received30d: counts.get(t.id + 'received') ?? 0,
        defenses: outgoing.map((l) => l.target),
      };
    });
  }
  async recommend(uid: string) {
    const map = await this.map(uid);
    const defenses = map
      .filter((t) => t.received30d && t.defenses.length)
      .sort((a, b) => b.received30d - a.received30d)
      .slice(0, 5);
    const review = map
      .filter((t) => t.reviewDue)
      .sort((a, b) => a.accuracy! - b.accuracy!)
      .slice(0, 5);
    const next = map
      .filter((t) => !t.attempts)
      .sort(
        (a, b) =>
          Number(b.mandatory) - Number(a.mandatory) ||
          a.difficulty - b.difficulty,
      )
      .slice(0, 5);
    return { defenses, review, next };
  }
  async exam(uid: string) {
    const items = (await this.map(uid)).filter((t) => t.phase === 'exame');
    return {
      total: items.length,
      required: items.filter((t) => t.mandatory).length,
      studied: items.filter((t) => t.attempts).length,
      items,
    };
  }
}
