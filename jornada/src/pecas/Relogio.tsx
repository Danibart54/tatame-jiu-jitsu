import { useRef, useState } from 'react';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { useRegistro } from '../../../prato/src/pecas/registro.ts';
import { lerCSV, lerTCX, cabecalho, type Leitura } from '../regras/relogio.ts';
export function Relogio() {
  const [base, salvar] = useRegistro<Record<string, Leitura>>('relogio', {});
  const [previa, mostrar] = useState<Leitura[]>([]),
    [aceito, aceitar] = useState(false),
    [aviso, dizer] = useState(''),
    token = useRef(0);
  function limpar() {
    token.current++;
    mostrar([]);
    aceitar(false);
    dizer('');
  }
  async function ler(f: File) {
    limpar();
    const k = token.current;
    if (f.size > 5000000) return dizer('Limite de 5 MB por arquivo.');
    try {
      const txt = await f.text();
      if (k !== token.current) return;
      mostrar((/\.tcx$/i.test(f.name) ? lerTCX : lerCSV)(txt, hoje()));
    } catch (e) {
      dizer(e instanceof Error ? e.message : 'Confira o arquivo.');
    }
  }
  const lista = Object.values(base).sort((a, b) => b.data.localeCompare(a.data));
  const resumo = (x: Leitura) => (
    <p key={x.data}>
      {x.data.split('-').reverse().join('/')} · {x.passos ?? '—'} passos · sono {x.sono ?? '—'} min ·{' '}
      {x.bpm ?? '—'} bpm · atividade {x.minutos ?? '—'} min
    </p>
  );
  return (
    <details className="cartao caderno nao-imprime">
      <summary>Dados do relógio · {lista.length} dias</summary>
      <p>
        TCX de uma atividade ou CSV diário. Horário local. Os dados ficam só neste navegador e não alteram calorias
        ou treinos. Em dispositivo compartilhado, apague os dados após usar.
      </p>
      <details>
        <summary>Modelo CSV</summary>
        <p style={{ overflowWrap: 'anywhere' }}>
          {cabecalho}
          <br />
          2025-03-01,7100,450,72,35
        </p>
        <p>Deixe vazio o que não foi medido.</p>
      </details>
      <input
        aria-label="Arquivo do relógio"
        style={{ maxWidth: '100%' }}
        type="file"
        accept=".csv,.tcx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void ler(f);
          e.target.value = '';
        }}
      />
      {!!previa.length && (
        <>
          <h3>Prévia · {previa.length} dias</h3>
          {previa.slice(0, 3).map(resumo)}
          <label>
            <input type="checkbox" checked={aceito} onChange={(e) => aceitar(e.target.checked)} /> Autorizo guardar
            localmente e substituir as medições informadas nas mesmas datas (
            {previa.filter((x) => base[x.data]).length} existentes).
          </label>
          <button
            className="botao"
            disabled={!aceito}
            onClick={() => {
              const dados = { ...base };
              for (const x of previa) dados[x.data] = { ...dados[x.data], ...x };
              if (aceito && salvar(dados)) {
                limpar();
                dizer('Importação concluída.');
              }
            }}
          >
            Importar medições
          </button>
          <button className="botao secundario" onClick={limpar}>
            Cancelar
          </button>
        </>
      )}
      <p role="status">{aviso}</p>
      {!!lista.length && (
        <>
          <div style={{ maxHeight: '18rem', overflow: 'auto' }}>{lista.map(resumo)}</div>
          <button
            className="botao secundario"
            onClick={() => {
              if (confirm('Apagar todas as medições importadas?') && salvar({})) {
                limpar();
                dizer('Medições apagadas.');
              }
            }}
          >
            Apagar dados do relógio
          </button>
        </>
      )}
    </details>
  );
}
