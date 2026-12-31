// Estratégia orientada ao regulamento informado pelo atleta. Sem inferir legalidade pela faixa.
export function estrategiaEvento(rival, minutos, regra, categoria) {
  const estrategias = {
    pressao: [
      'Proteja a posição interna e recupere a guarda antes de atacar.',
      'Se perder a guarda, ensaie a saída do controle lateral.',
    ],
    guardeiro: [
      'Identifique e desmonte os ganchos antes de avançar.',
      'Se perder a base, estabilize a postura e recomponha a distância.',
    ],
    defensivo: [
      'Construa controle antes de encadear os ataques.',
      'Se a primeira entrada fechar, troque o ângulo mantendo a base.',
    ],
  };
  const duracao = Number(minutos);
  if (
    !Object.hasOwn(estrategias, rival) ||
    !Number.isInteger(duracao) ||
    duracao < 1 ||
    duracao > 30 ||
    !['pontos', 'finalizacao'].includes(regra) ||
    typeof categoria !== 'string' ||
    !categoria.trim()
  )
    return null;
  const [entrada, alternativa] = estrategias[rival];
  return {
    entrada,
    alternativa,
    segundos: duracao * 60,
    virada: duracao * 40,
    fechamento:
      regra === 'pontos'
        ? 'Confira o placar. Se estiver atrás, priorize uma ação que pontue pelo regulamento.'
        : 'Sem pontuação, encadeie uma entrada de finalização permitida a partir de uma posição estável.',
  };
}

export const regioes = [
  ['Cabeça e pescoço', /cabeca|pescoco|cervical|nuca|mandibula/],
  ['Ombros', /ombro|clavicula/],
  ['Tronco e costas', /costa|costela|lombar|coluna|peito|torax|abdom/],
  ['Braços e cotovelos', /braco|cotovelo|biceps|triceps/],
  ['Mãos e punhos', /punho|mao|maos|dedo(?!s? (?:do )?pe)/],
  ['Quadril e coxas', /quadril|virilha|coxa|gluteo|bacia/],
  ['Joelhos', /joelho|patela/],
  ['Pernas e pés', /tornozelo|canela|perna|panturrilha|calcanhar|\bpes?\b/],
];
export function mapaDor(treinos, inicio, fim) {
  const contagens = regioes.map(() => 0);
  let total = 0,
    semLocal = 0,
    comDor = 0,
    fortes = 0;
  for (const t of treinos) {
    if (!t.data || t.data < inicio || t.data > fim) continue;
    total++;
    if (t.dor !== 'sim') continue;
    comDor++;
    if (t.intensidade === 'forte') fortes++;
    const texto = String(t.dorLocal ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    let achou = false;
    regioes.forEach(([, re], i) => {
      if (re.test(texto)) {
        contagens[i]++;
        achou = true;
      }
    });
    if (!achou) semLocal++;
  }
  return { total, comDor, fortes, semLocal, contagens };
}
