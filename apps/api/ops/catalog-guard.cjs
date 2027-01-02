// Protege identidades e ligações mesmo quando a contagem total permanece igual.
const { source } = require('../dist/import');
const { digest } = require('../dist/db');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = source();

// A curadoria automática acrescenta perguntas ligadas a trecho de vídeo (ids terminados em -V e 16 dígitos) e suspende as que a prova
// cega contesta. Nada disso muda a identidade do que foi escrito: as de vídeo ficam fora da conta, e a suspensa continua valendo
// enquanto existir na ficha. Pergunta escrita que some ou troca de id ainda derruba a trava.
const root = path.join(__dirname, '../../..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file)));
const blind = read('data/videos/prova-cega.json');
const written = fs
  .readdirSync(path.join(root, 'data/tecnicas'))
  .filter((name) => /^bloco-\d+\.json$/.test(name))
  .flatMap((name) => {
    const block = read('data/tecnicas/' + name);
    return Array.isArray(block) ? block : block.tecnicas;
  })
  .flatMap((t) => (t.quiz?.perguntas ?? []).map((q) => t.id + '/' + q.id));
const suspended = written.filter((key) =>
  ['diverge', 'ambigua'].includes(blind[key.split('/')[1]]?.estado),
);
const automatic = (key) => /-V[0-9a-f]{16}$/.test(key);
const questions = (items) => [...new Set([...items, ...suspended])].filter((key) => !automatic(key));

const keys = {
  techniques: data.techniques.map((t) => t.id),
  questions: questions(data.questions.map((q) => q.techniqueId + '/' + q.id)),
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
