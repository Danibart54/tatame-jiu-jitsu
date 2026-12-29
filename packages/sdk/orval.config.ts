import { defineConfig } from 'orval';
export default defineConfig({
  tatame: {
    input: '../../apps/api/openapi.json',
    output: {
      target: 'src/generated.ts',
      client: 'react-query',
      httpClient: 'fetch',
      override: {
        fetch: { includeHttpResponseReturnType: false },
        mutator: { path: 'src/http.ts', name: 'send' },
        query: { version: 5 },
      },
    },
  },
});
