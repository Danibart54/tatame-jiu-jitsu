// Protege identidades e ligações mesmo quando a contagem total permanece igual.
const { source } = require('../dist/import');
const { digest } = require('../dist/db');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = source();
const keys = {
  techniques: data.techniques.map((t) => t.id),
  questions: data.questions.map((q) => q.techniqueId + '/' + q.id),
  videos: data.videos.map((v) => v.id),
  refs: data.refs.map((v) => v.techniqueId + '/' + v.videoId),
  links: data.links.map((l) => l.sourceId + '/' + l.kind + '/' + l.targetId),
};
const manifest = Object.fromEntries(
  Object.entries(keys).map(([name, items]) => [
    name,
    { count: items.length, signature: digest(items.sort()) },
  ]),
);
const file = path.join(__dirname, 'catalog.json');
if (process.argv[2] === '--record')
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
else
  assert.deepEqual(
    manifest,
    JSON.parse(fs.readFileSync(file)),
    'Confira alterações de identidade no catálogo antes de atualizar o manifesto',
  );
