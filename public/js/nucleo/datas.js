// Datas sempre no fuso local do usuário, guardadas como "AAAA-MM-DD".

const doisDigitos = (n) => String(n).padStart(2, '0');

export function paraChave(d) {
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

export function deChave(chave) {
  const [a, m, d] = chave.split('-').map(Number);
  return new Date(a, m - 1, d, 12); // meio-dia evita bordas de horário de verão
}

export const hoje = () => paraChave(new Date());

export function somarDias(chave, dias) {
  const d = deChave(chave);
  d.setDate(d.getDate() + dias);
  return paraChave(d);
}

/** Segunda-feira da semana da data. */
export function inicioSemana(chave) {
  const d = deChave(chave);
  const dia = (d.getDay() + 6) % 7; // 0 = segunda
  d.setDate(d.getDate() - dia);
  return paraChave(d);
}

export function diferencaDias(a, b) {
  return Math.round((deChave(b) - deChave(a)) / 86400000);
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export const nomeMes = (m) => MESES[m];
export function dataCurta(chave) {
  const d = deChave(chave);
  return `${d.getDate()} ${MESES_CURTOS[d.getMonth()]}`;
}
export function dataLonga(chave) {
  const d = deChave(chave);
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

// Avança pelo calendário local. A mesma data e lista sempre dão a mesma ordem.
export function rodizioDiario(lista, data, passo = 1) {
  if (lista.length < 2) return [...lista];
  const dias = diferencaDias('2025-01-01', data);
  const inicio = (dias * passo) % lista.length;
  return [...lista.slice(inicio), ...lista.slice(0, inicio)];
}

export function acompanharVirada(aoVirar) {
  let data = hoje();
  let timer;
  function conferir() {
    clearTimeout(timer);
    const agora = new Date();
    const proxima = new Date(agora);
    proxima.setHours(24, 0, 0, 0);
    timer = setTimeout(conferir, proxima - agora);
    const atual = paraChave(agora);
    if (data === atual) return;
    data = atual;
    aoVirar();
  }
  // Celulares podem suspender o relógio da aba enquanto o app está em segundo plano.
  document.addEventListener('visibilitychange', conferir);
  window.addEventListener('pageshow', conferir);
  window.addEventListener('focus', conferir);
  conferir();
}
