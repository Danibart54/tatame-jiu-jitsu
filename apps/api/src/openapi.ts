import { createApi } from './app';
import { writeFileSync } from 'node:fs';
createApi().then(async ({ app, doc }) => {
  writeFileSync('openapi.json', JSON.stringify(doc, null, 2) + '\n');
  await app.close();
});
