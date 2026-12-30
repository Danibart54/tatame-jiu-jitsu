# Cliente do Tatame para React

No projeto que consome o SDK, use React 18 ou superior e TanStack Query 5. A entrada do pacote é TypeScript para um bundler como Vite. No repositório, aponte a dependência local `@tatame/sdk` para esta pasta. Não copie credenciais do servidor para o frontend.

```tsx
import { configureTatame, createTatameClient, tatame, useStudentProgress } from '@tatame/sdk';
import { QueryClientProvider } from '@tanstack/react-query';

// Após o Firebase carregar a sessão. Configure novamente ao trocar de conta.
const user = auth.currentUser;
configureTatame({
  origin: 'http://127.0.0.1:3000',
  token: async refresh => user ? user.getIdToken(refresh) : null,
});
const client = createTatameClient();
const tecnica = await tatame.techniques.get('G02');

function Resumo() {
  const { data } = useStudentProgress({ query: { enabled: !!user } });
  return <span>{data?.sessions ?? 0} treinos</span>;
}

<QueryClientProvider client={client}><Resumo /></QueryClientProvider>
```

Use a origem sem barra final. Em produção use HTTPS. Este adaptador atende a uma sessão de navegador por vez. Não compartilhe este singleton entre requisições SSR. Cancele as consultas, limpe o cliente anterior com `client.clear()` e recrie o provedor ao sair ou trocar de UID. As mutações dos hooks invalidam as consultas. Para chamadas diretas com `tatame`, invalide as consultas afetadas após a escrita. Em caso de conflito 409, baixe a versão atual antes de reaplicar a mudança.

Para uma alteração de contrato, execute `npm run build && npm run openapi` em apps/api. Depois, nesta pasta, execute `npm ci && npm run generate && npm run check && npm test`. Edite a definição do servidor e o adaptador HTTP. O Orval reescreve src/generated.ts.
