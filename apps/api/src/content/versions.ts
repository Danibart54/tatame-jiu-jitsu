import { Prisma } from '@prisma/client';
import { Db, digest, json } from '../db';
import type { source } from '../import';
import assert from 'node:assert/strict';

type Packet = ReturnType<typeof source>;
type Manifest = Record<string, number[]>;
const canonical = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
            .map(([k, x]) => [k, canonical(x)]),
        )
      : v;
export function fingerprint(v: unknown) {
  return digest(canonical(v));
}

export async function saveRelease(
  tx: Prisma.TransactionClient,
  s: Packet,
  actor: string,
) {
  const rows = Object.entries(s).flatMap(([kind, values]) =>
    (Array.isArray(values) ? values : [values]).map((item: any) => {
      const key =
        item.id ??
        (item.videoId
          ? [item.techniqueId, item.videoId].join('/')
          : [item.sourceId, item.kind, item.targetId].join('/'));
      return { kind, key, signature: fingerprint(item), body: json(item) };
    }),
  );
  await tx.contentVersion.createMany({ data: rows, skipDuplicates: true });
  const manifest: Manifest = {};
  for (let i = 0; i < rows.length; i += 1000) {
    const batch = rows.slice(i, i + 1000);
    const stored = await tx.contentVersion.findMany({
      where: { signature: { in: batch.map((x) => x.signature) } },
      select: { id: true, kind: true, key: true, signature: true },
    });
    const ids = new Map(
      stored.map((v) => [v.kind + ':' + v.key + ':' + v.signature, v.id]),
    );
    for (const r of batch) {
      const id = ids.get(r.kind + ':' + r.key + ':' + r.signature);
      assert(id);
      (manifest[r.kind] ??= []).push(id);
    }
  }
  await tx.release.create({
    data: { checksum: s.catalog.checksum, actor, manifest },
  });
}
export async function snapshot(db: Db, release: number) {
  const row = await db.release.findUniqueOrThrow({ where: { id: release } });
  const manifest = row.manifest as Manifest;
  const items = await db.contentVersion.findMany({
    where: { id: { in: Object.values(manifest).flat() } },
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  const packet = Object.fromEntries(
    Object.entries(manifest).map(([kind, ids]) => {
      const entries = ids.map((id) => {
        const item = byId.get(id);
        assert(
          item &&
            item.kind === kind &&
            fingerprint(item.body) === item.signature,
        );
        return item.body;
      });
      return [kind, kind === 'catalog' ? entries[0] : entries];
    }),
  ) as Packet;
  assert.equal(packet.catalog.checksum, row.checksum);
  return packet;
}
