import {
  Injectable,
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import { of, tap } from 'rxjs';
import { Db, digest } from '../db';
import { today } from '../catalog';

@Injectable()
export class ReadCache implements NestInterceptor {
  constructor(private db: Db) {}
  private entries = new Map<
    string,
    { expires: number; value: unknown; owner?: string }
  >();
  clear(uid: string) {
    for (const [key, item] of this.entries)
      if (item.owner === uid) this.entries.delete(key);
  }
  async intercept(ctx: ExecutionContext, next: CallHandler) {
    const http = ctx.switchToHttp(),
      req = http.getRequest(),
      reply = http.getResponse();
    const path = req.routeOptions.url.slice('/api/v1/'.length);
    const personal = [
      'progress',
      'knowledge-map',
      'recommendations',
      'graduation',
      'quizzes/daily',
    ].includes(path);
    if (
      req.method !== 'GET' ||
      (!personal &&
        !/^(catalog|trails|positions|techniques(\/.*)?)$/.test(path))
    )
      return next.handle();
    const owner = personal ? req.uid : undefined;
    const revision = await this.db.release.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    const change = personal
      ? await this.db.event.findFirst({
          where: { uid: owner },
          orderBy: { id: 'desc' },
          select: { id: true },
        })
      : null;
    const key = digest([
      req.url,
      owner,
      revision?.id,
      change?.id,
      personal ? today() : null,
    ]);
    const cached = this.entries.get(key);
    const ttl = personal ? 60 : path.endsWith('/videos') ? 21600 : 86400;
    if (!personal)
      reply.header('Cache-Control', 'public, max-age=0, must-revalidate');
    if (cached && cached.expires > Date.now()) {
      reply.header('X-Tatame-Cache', 'hit');
      return of(cached.value);
    }
    return next.handle().pipe(
      tap((value) => {
        this.entries.delete(key);
        if (this.entries.size >= 128)
          this.entries.delete(this.entries.keys().next().value!);
        this.entries.set(key, {
          owner,
          expires: Date.now() + ttl * 1000,
          value,
        });
      }),
    );
  }
}
