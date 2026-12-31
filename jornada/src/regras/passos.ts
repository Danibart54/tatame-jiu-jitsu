// Primeiros passos: o que ainda falta configurar nos três apps. Some quando acaba; nada aqui é meta nem conta ponto.
export interface Situacao { conta: boolean; perfil: boolean; fita: boolean; dias: boolean; treino: boolean; comida: boolean; avisos: boolean; dispensados: string[] }
export interface Passo { id: string; titulo: string; texto: string; href?: string }
/** Na ordem em que um destrava o outro. `copia` só sai quando a pessoa faz ou dispensa. */
export function passosQueFaltam(s: Situacao): Passo[] {
  const l: [boolean, Passo][] = [
    [s.conta, { id: 'conta', titulo: 'Entrar com a sua conta', texto: 'Sem ela, os registros ficam só neste aparelho.' }],
    [s.perfil, { id: 'perfil', titulo: 'Preencher o perfil no Prato', texto: 'Altura, peso e objetivo viram metas e cardápio.', href: '/prato/#/perfil' }],
    [s.fita || !s.perfil, { id: 'fita', titulo: 'Medir cintura e pescoço', texto: 'Sem isso, o plano não corta calorias.', href: '/prato/#/checkin' }],
    [s.dias || !s.perfil, { id: 'dias', titulo: 'Marcar os dias de treino', texto: 'Hoje os dias são uma suposição.' }],
    [s.treino, { id: 'treino', titulo: 'Registrar o primeiro treino', texto: 'O foco e as missões saem do que acontece no rola.' }],
    [s.comida, { id: 'comida', titulo: 'Anotar a primeira refeição', texto: 'Escreva ou fale, como em “comi arroz, feijão e frango”.', href: '/prato/#/hoje' }],
    [s.avisos, { id: 'avisos', titulo: 'Escolher os avisos', texto: 'Lembrar do dia, comer antes da aula, cozinhar ou pesar.', href: '/#/progresso#ajustes' }],
    [false, { id: 'copia', titulo: 'Fazer uma cópia de segurança', texto: 'Um arquivo com os três apps, para guardar onde quiser.', href: '#/copia' }],
  ];
  return l.filter(([feito, p]) => !feito && !s.dispensados.includes(p.id)).map(([, p]) => p);
}
