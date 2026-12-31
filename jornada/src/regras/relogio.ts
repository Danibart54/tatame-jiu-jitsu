export type Leitura = { data: string; passos?: number; sono?: number; bpm?: number; minutos?: number };
export const cabecalho = 'data,passos,sono_min,bpm_medio,atividade_min';
export function lerCSV(texto: string, hoje: string) {
  const [titulo, ...linhas] = texto.trim().replaceAll(';', ',').split(/\r?\n/);
  if (titulo !== cabecalho || !linhas.length || linhas.length > 3660)
    throw Error('Use o cabeçalho do exemplo e até 3.660 dias.');
  const vistas = new Set<string>();
  return linhas.map((linha, i) => {
    const [data, ...v] = linha.split(',').map((s) => s.trim());
    const ruim = () => {
      throw Error('Confira a linha ' + (i + 2) + '. Use uma linha por dia e valores inteiros.');
    };
    if (
      !/^20\d\d-\d\d-\d\d$/.test(data) ||
      data > hoje ||
      !Number.isFinite(Date.parse(data)) ||
      new Date(data).toISOString().slice(0, 10) !== data ||
      vistas.has(data) ||
      v.length !== 4 ||
      !v.some(Boolean)
    )
      ruim();
    vistas.add(data);
    const x: Leitura = { data };
    (['passos', 'sono', 'bpm', 'minutos'] as const).forEach((c, j) => {
      if (!v[j]) return;
      if (!/^\d+$/.test(v[j]) || +v[j] > [200000, 1440, 250, 1440][j] || (c === 'bpm' && +v[j] < 20)) ruim();
      x[c] = +v[j];
    });
    return x;
  });
}
export function lerTCX(texto: string, hoje: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(texto)) throw Error('Formato XML inválido.');
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const atividades = doc.getElementsByTagNameNS('*', 'Activity');
  if (doc.querySelector('parsererror') || atividades.length !== 1)
    throw Error('Escolha um TCX com uma única atividade.');
  const voltas = Array.from(atividades[0].getElementsByTagNameNS('*', 'Lap'));
  const inicio = new Date(voltas[0]?.getAttribute('StartTime') ?? '');
  if (!Number.isFinite(+inicio) || !voltas.length) throw Error('Data da atividade inválida.');
  const data = [
    inicio.getFullYear(),
    String(inicio.getMonth() + 1).padStart(2, '0'),
    String(inicio.getDate()).padStart(2, '0'),
  ].join('-');
  let seg = 0,
    bat = 0,
    tempo = 0;
  for (const lap of voltas) {
    const s = Number(lap.getElementsByTagNameNS('*', 'TotalTimeSeconds')[0]?.textContent),
      b = Number(lap.getElementsByTagNameNS('*', 'AverageHeartRateBpm')[0]?.textContent);
    if (!(s > 0)) throw Error('Volta sem duração válida.');
    seg += s;
    if (b >= 20 && b <= 250) {
      bat += b * s;
      tempo += s;
    }
  }
  return lerCSV(
    cabecalho +
      '\n' +
      [data, '', '', tempo === seg ? Math.round(bat / tempo) : '', Math.round(seg / 60)].join(','),
    hoje,
  );
}
