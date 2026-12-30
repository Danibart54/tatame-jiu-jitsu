import { saveRelease, snapshot, fingerprint } from './content/versions';
import { Db, digest, json, normalize, lock } from './db';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import assert from 'node:assert/strict';
const id = z.string().regex(/^[A-Z]+\d+$/);
const question = z.looseObject({
  id: z.string().min(1),
  enunciado: z.string().min(1),
  alternativas: z.array(z.string().min(1)).length(4),
  correta: z.int().min(0).max(3),
  explicacao: z.string().min(1),
});
const technique = z.looseObject({
  id,
  nome: z.string(),
  bloco: z.int(),
  nivel: z.int(),
  obrigatoria: z.boolean(),
  apelidos: z.array(z.string()).optional(),
  posicao_partida: z.string(),
  passos: z.array(z.string()).min(1),
  ligacoes: z.array(z.looseObject({ id, tipo: z.string() })),
  videos: z
    .array(z.looseObject({ youtube_id: z.string().regex(/^[\w-]{11}$/) }))
    .min(1),
  perguntas: z.array(question).min(1),
});
const schema = z.looseObject({
  versao: z.string().min(1),
  blocos: z.array(z.looseObject({ id: z.int(), fase: z.string() })),
  tecnicas: z.array(technique).min(1),
});
export function source(dir = resolve('../../public/data')) {
  const read = (name: string) =>
    JSON.parse(readFileSync(resolve(dir, name + '.json'), 'utf8'));
  const { tecnicas, ...metadata } = schema.parse(read('tecnicas'));
  const packs = Array.from({ length: 9 }, (_, n) => read('quiz-' + n));
  const split = new Map<string, unknown>();
  for (const pack of packs) {
    assert.equal(pack.versao, metadata.versao);
    for (const [id, qs] of Object.entries(pack.perguntas)) {
      assert(!split.has(id), 'Pacote de quiz repetido');
      split.set(id, qs);
    }
  }
  assert.equal(split.size, tecnicas.length);
  const techniques = tecnicas.map(({ perguntas, videos, ligacoes, ...t }) => {
    assert.deepEqual(split.get(t.id), perguntas);
    const phase = metadata.blocos.find((b) => b.id === t.bloco)?.fase;
    assert(phase);
    return {
      id: t.id,
      name: t.nome,
      block: t.bloco,
      difficulty: t.nivel,
      mandatory: t.obrigatoria,
      phase,
      search: normalize(
        [t.id, t.nome, t.posicao_partida, ...(t.apelidos ?? [])].join(' '),
      ),
      data: json(t),
    };
  });
  const questions = tecnicas.flatMap((t) =>
    t.perguntas.map((q, ordinal) => ({
      techniqueId: t.id,
      id: q.id,
      ordinal,
      text: q.enunciado,
      options: q.alternativas,
      correct: q.correta,
      explanation: q.explicacao,
      data: json(q),
    })),
  );
  const refs = tecnicas.flatMap((t) =>
    t.videos.map((v, ordinal) => ({
      techniqueId: t.id,
      videoId: v.youtube_id,
      ordinal,
      data: json(v),
    })),
  );
  const links = tecnicas.flatMap((t) =>
    t.ligacoes.map((l) => ({ sourceId: t.id, targetId: l.id, kind: l.tipo })),
  );
  const videos = [...new Set(refs.map((x) => x.videoId))].map((id) => {
    const bindings = refs
      .filter((r) => r.videoId === id)
      .map((r) => {
        const t = techniques.find((t) => t.id === r.techniqueId)!;
        return {
          id: t.id,
          name: t.name,
          phase: t.phase,
          video: r.data,
          questions: questions
            .filter((q) => q.techniqueId === t.id)
            .map((q) => q.data),
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
    return {
      id,
      signature: fingerprint(bindings),
      exam: bindings.some((b) => b.phase === 'exame'),
    };
  });
  const catalog = {
    id: 'public',
    version: metadata.versao,
    checksum: digest([metadata, tecnicas]),
    metadata: json({
      ...metadata,
      posicoes: read('posicoes'),
      trilhas: read('trilhas'),
    }),
  };
  catalog.checksum = digest([catalog.checksum, catalog.metadata]);
  return { catalog, techniques, questions, refs, links, videos };
}

export async function load(db: Db, s = source(), actor = 'import') {
  const { catalog, techniques, questions, refs, links, videos } = s;
  const expected = [
    techniques.length,
    questions.length,
    refs.length,
    links.length,
    videos.length,
  ];
  return db.$transaction(
    async (tx) => {
      await lock(tx, 'catalog');
      await lock(tx, 'queue');
      const counts = () =>
        Promise.all([
          tx.technique.count(),
          tx.question.count(),
          tx.techniqueVideo.count(),
          tx.link.count(),
          tx.video.count(),
        ]);
      const before = await tx.catalog.findUnique({ where: { id: catalog.id } });
      if (before?.checksum === catalog.checksum && (await tx.release.count())) {
        assert.deepEqual(await counts(), expected);
        return 'Já importado';
      }
      if (actor === 'bootstrap') {
        if (
          before ||
          (await tx.catalog.count()) ||
          (await tx.release.count()) ||
          (await counts()).some((n) => n !== 0)
        )
          throw Error('Catálogo já contém dados');
      } else {
        // A substituição é exclusiva do comando de importação manual.
        await tx.technique.deleteMany();
        await tx.video.deleteMany();
      }
      await tx.technique.createMany({ data: techniques });
      await tx.video.createMany({ data: videos });
      await saveRelease(tx, s, actor);
      // Conservar decisões anteriores ao versionamento individual.
      await tx.$executeRaw`UPDATE "Job" j SET revision=v.signature FROM "Video" v WHERE j."videoId"=v.id AND j.revision=${catalog.checksum} AND NOT EXISTS (SELECT 1 FROM "Job" old WHERE old."videoId"=v.id AND old.revision=v.signature)`;
      await tx.$executeRaw`UPDATE "Job" j SET "current"=EXISTS(SELECT 1 FROM "Video" v WHERE j."videoId"=v.id AND j.revision=v.signature)`;
      await tx.event.create({
        data: { kind: 'CatalogImported', entity: catalog.checksum },
      });
      await tx.techniqueVideo.createMany({ data: refs });
      await tx.link.createMany({ data: links });
      await tx.question.createMany({ data: questions });
      await tx.catalog.upsert({
        where: { id: catalog.id },
        create: catalog,
        update: { ...catalog, importedAt: new Date() },
      });
      assert.deepEqual(await counts(), expected);
      return 'Importado';
    },
    { timeout: 90000 },
  );
}
/** Decisões da curadoria automática, com histórico: cada mudança vira uma versão nova. */
export async function curation(db: Db, dir = resolve('../../data/videos')) {
  const files = [
    ['curation', 'analises'],
    ['curation-quiz', 'quiz-automatico'],
    ['curation-blind', 'prova-cega'],
  ].flatMap(([kind, file]) => {
    const path = resolve(dir, file + '.json');
    if (!existsSync(path)) return [];
    return [{ kind, raw: readFileSync(path, 'utf8') }];
  });
  // Recibo gravado somente depois da importação inteira. Um lote interrompido é retomável.
  const receipt = {
    kind: 'import-receipt',
    key: 'curation-v1',
    signature: digest(files),
  };
  if (
    await db.contentVersion.findFirst({ where: receipt, select: { id: true } })
  )
    return 0;
  const rows = files.flatMap(({ kind, raw }) => {
    const body = JSON.parse(raw);
    return Object.entries(body)
      .filter(([, item]) => item && typeof item === 'object')
      .map(([key, item]) => ({
        kind,
        key,
        signature: fingerprint(item),
        body: json(item),
      }));
  });
  const { count } = await db.contentVersion.createMany({
    data: rows,
    skipDuplicates: true,
  });
  await db.contentVersion.createMany({
    data: [{ ...receipt, body: { rows: rows.length } }],
    skipDuplicates: true,
  });
  return count;
}
if (require.main === module) {
  const db = new Db();
  const run = async () => {
    if (process.env.ALLOW_CATALOG_IMPORT !== 'yes')
      throw Error('Confirme o destino com ALLOW_CATALOG_IMPORT=yes');
    const restore = process.argv[2];
    if (restore && !/^[1-9]\d*$/.test(restore)) throw Error('Versão inválida');
    const s = restore ? await snapshot(db, Number(restore)) : source();
    await curation(db);
    console.log(
      await load(db, s, restore ? 'restore:' + restore : 'import'),
      s.catalog.version,
      {
        techniques: s.techniques.length,
        questions: s.questions.length,
        videos: s.videos.length,
        links: s.links.length,
      },
    );
  };
  run()
    .catch((e) => {
      console.error(e.message.slice(0, 350));
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
