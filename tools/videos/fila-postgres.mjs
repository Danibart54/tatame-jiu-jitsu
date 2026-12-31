import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../../apps/api/agent-queue.cjs', import.meta.url));
const falha = () =>
  Object.assign(Error('Fila PostgreSQL indisponível ou desatualizada.'), {
    etapa: 'conferir conexão, migração 006 e versão da fila',
  });
export function filaPostgres(url) {
  let id, revision;
  function executar(msg) {
    try {
      const banco = new URL(url);
      if (
        !['postgresql:', 'postgres:'].includes(banco.protocol) ||
        (!['localhost', '127.0.0.1'].includes(banco.hostname) &&
          !['require', 'verify-full'].includes(banco.searchParams.get('sslmode')))
      )
        throw falha();
      const saida = execFileSync(process.execPath, [cli], {
        env: { PATH: process.env.PATH, DATABASE_URL: url },
        input: JSON.stringify(msg),
        encoding: 'utf8',
        timeout: 60000,
        maxBuffer: 32 * 1024 * 1024,
        stdio: 'pipe',
      });
      return JSON.parse(saida);
    } catch {
      throw falha();
    }
  }
  function guardar(envelope, dados) {
    if (!id || !Number.isSafeInteger(revision)) throw falha();
    const pendentes = dados.fila?.pendentes,
      tarefas = dados.agentes?.tarefas;
    if (!Array.isArray(pendentes) || !Array.isArray(tarefas)) throw falha();
    revision = executar({ id, revision, envelope, pending: pendentes.length, tasks: tarefas.length }).revision;
  }
  function carregar(uuid) {
    if (typeof uuid !== 'string' || !/^[a-f0-9-]{36}$/.test(uuid)) throw falha();
    const r = executar({ id: uuid });
    id = uuid;
    revision = r.revision;
    return JSON.parse(r.envelope);
  }
  function iniciar(envelope, dados) {
    id = randomUUID();
    revision = 0;
    guardar(envelope, dados);
    if (JSON.stringify(carregar(id)) !== envelope) throw falha();
    return id;
  }
  return { guardar, carregar, iniciar };
}
