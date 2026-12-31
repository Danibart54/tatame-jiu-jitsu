// A caixa que entende tudo: separa a frase em recados e lê treino, sono, energia e dor. Comida, água, peso e cardio são do Prato.
// Função pura. Só vale o que já aconteceu: plano, negação e pergunta não registram nada.
export interface TreinoLido { minutos: number | null; intensidade: 'leve' | 'media' | 'forte'; kimono: 'gi' | 'nogi'; tipos: string[]; dor: 'sim' | 'nao' }
export interface Lidos { treino?: TreinoLido; corpo?: { sono?: number; energia?: number; dor?: number }; resto: string[] }

const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const VERBOS = 'treinei|rolei|fiz (?:um |o )?(?:treino|drill|aula)|fui (?:pro|para o|ao|no) (?:treino|tatame|jiu)|dormi|acordei|estou|tô|comi|bebi|tomei|almocei|jantei|lanchei|corri|pedalei|caminhei|nadei|pesei|peso ';
const NAO_VALE = /\b(nao|nunca|nem|vou|amanha|quero|pretendo|queria|deveria|ontem)\b/;
const TREINO = /\b(treinei|rolei|fiz (?:um |o )?(?:treino|drill|aula)\b|fui (?:pro|para o|ao|no) (?:treino|tatame|jiu))/;
const DE_TREINO = /\b(corrida|bicicleta|esteira|musculacao|academia|peso livre|caminhada)\b/;

function minutosDe(s: string): number | null {
  const h = /(\d+(?:[.,]\d+)?)\s*(?:h|horas?)(?:\s*(?:e\s*)?(\d{1,2}|meia))?\b/.exec(s), porExtenso = /\b(uma|duas) horas?(?: e (meia|\d{1,2}))?\b/.exec(s), m = /(\d{1,3})\s*(?:min|minutos?)\b/.exec(s);
  const v = h ? +h[1].replace(',', '.') * 60 + (h[2] === 'meia' ? 30 : +(h[2] ?? 0)) : porExtenso ? (porExtenso[1] === 'uma' ? 60 : 120) + (porExtenso[2] === 'meia' ? 30 : +(porExtenso[2] ?? 0)) : m ? +m[1] : null;
  return v && v >= 5 && v <= 360 ? Math.round(v) : null;
}
export function lerRecado(frase: string): Lidos {
  const r: Lidos = { resto: [] };
  // Negação, plano, ontem ou pergunta em qualquer parte: não registra nada daqui. É melhor pedir de novo do que inventar um treino.
  if (frase.includes('?') || NAO_VALE.test(limpo(frase))) return { resto: [frase.trim()] };
  // Cada verbo começa um recado; o que não tem verbo continua no anterior ("treinei 90 min, forte").
  const quebra = new RegExp(`(?:[,.;\\n]+|\\s+e\\s+|\\s+)(?=(?:${VERBOS}))`, 'giu'), partes = frase.normalize('NFC').split(quebra).map((x) => x.trim().replace(/^(?:e\s+|[,.]\s*)/i, '')).filter(Boolean);
  let emTreino = false;
  for (const parte of partes) {
    const s = limpo(parte);
    if (TREINO.test(s) && !DE_TREINO.test(s)) {
      const tipos = [/\brol(ei|a|as|o)\b/.test(s) && 'rola', /\bdrill/.test(s) && 'drill', /\baula|treinei|treino\b/.test(s) && 'aula'].filter((x): x is string => !!x);
      // "Dor forte no ombro" é da dor, não do treino.
      const semDor = s.replace(/\b(sem |com |senti )?(muita |uma )?dor(es)?\b( forte| fraca| leve)?/g, ' '), antes = r.treino, forca = /\b(forte|pesad[oa]|puxad[oa]|intens[oa])\b/.test(semDor) ? 'forte' : /\b(leve|solto|tranquil[oa])\b/.test(semDor) ? 'leve' : null;
      r.treino = { minutos: antes?.minutos ?? minutosDe(s), intensidade: forca ?? antes?.intensidade ?? 'media', kimono: antes?.kimono === 'nogi' || /\b(sem kimono|no ?-?gi|nogi)\b/.test(s) ? 'nogi' : 'gi', tipos: [...new Set([...(antes?.tipos ?? []), ...(tipos.length ? tipos : ['aula'])])], dor: antes?.dor ?? 'nao' };
      emTreino = true;
      if (!/\bdor(es)?\b|\bdoendo\b/.test(s)) continue;
    }
    const corpo = r.corpo ?? {};
    let leu = false;
    if (/\b(dormi|sono|acordei)\b/.test(s)) { const v = /\b(mal|pouco|pessim[oa]|quase nada)\b/.test(s) ? 0 : /\b(mais ou menos|regular|medio)\b/.test(s) ? 1 : /\b(bem|muito bem|otimo|pesado)\b/.test(s) ? 2 : null; if (v != null) { corpo.sono = v; leu = true; } }
    if (/\b(cansad[oa]|sem energia|esgotad[oa]|acabad[oa]|exaust[oa])\b/.test(s)) { corpo.energia = 0; leu = true; } else if (/\b(com energia|dispost[oa]|animad[oa]|energia alta)\b/.test(s)) { corpo.energia = 2; leu = true; }
    if (/\bsem dor\b/.test(s)) { corpo.dor = 0; leu = true; } else if (/\b(dor|doendo|dolorid[oa])\b/.test(s)) { corpo.dor = /\b(forte|muita|atrapalh\w+|insuportavel)\b/.test(s) ? 2 : 1; leu = true; if (r.treino && emTreino) r.treino.dor = 'sim'; }
    if (leu) r.corpo = corpo; else if (!emTreino || !TREINO.test(s)) { emTreino = false; r.resto.push(parte); }
  }
  // Nada do que é daqui: devolve a frase como veio, para o Prato ler inteira.
  return r.treino || r.corpo ? r : { resto: [frase.trim()] };
}
