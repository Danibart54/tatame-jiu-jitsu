// Falar em vez de digitar. A voz vira texto no serviço do navegador; o app só recebe o texto, que a pessoa confere e envia.
import { useEffect, useRef, useState } from 'react';
import { Icone } from './base.tsx';
import { toast } from './loja.ts';

interface Escuta { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror: (e: { error: string }) => void; onend: () => void; start(): void; stop(): void; abort(): void }
const janela = globalThis as unknown as Record<string, (new () => Escuta) | undefined>, Ouvinte = janela.SpeechRecognition ?? janela.webkitSpeechRecognition;
const ERROS: Record<string, string> = { 'not-allowed': 'O microfone está bloqueado. Libere nas configurações ou escreva.', 'service-not-allowed': 'Este aparelho não deixa o app ouvir. Use o microfone do teclado.', network: 'Sem internet para ouvir. Use o microfone do teclado.', 'no-speech': 'Não ouvi nada. Tente de novo.' };
const AVISO = 'voz.avisada';

/** Some quando o navegador não sabe ouvir. `aoOuvir` recebe o texto enquanto a pessoa fala. */
export function BotaoFalar({ aoOuvir }: { aoOuvir: (texto: string) => void }) {
  const [ouvindo, setOuvindo] = useState(false), escuta = useRef<Escuta | null>(null);
  useEffect(() => () => escuta.current?.abort(), []);
  if (!Ouvinte) return null;
  const falar = () => {
    if (ouvindo) { escuta.current?.stop(); return; }
    const r = new Ouvinte();
    escuta.current = r; r.lang = 'pt-BR'; r.interimResults = true;
    r.onresult = (e) => aoOuvir(Array.from(e.results, (x) => x[0].transcript.trim()).join(' ').slice(0, 400));
    r.onerror = (e) => { if (e.error !== 'aborted') toast(ERROS[e.error] ?? 'Não consegui ouvir. Escreva ou use o microfone do teclado.'); };
    r.onend = () => { setOuvindo(false); escuta.current = null; };
    try {
      r.start(); setOuvindo(true);
      if (!localStorage.getItem(AVISO)) { localStorage.setItem(AVISO, '1'); toast('Quem transforma a voz em texto é o serviço do seu navegador. O app não guarda o áudio.'); }
    } catch { setOuvindo(false); toast(ERROS['service-not-allowed']); }
  };
  return <button type="button" className="icone-botao" data-falar aria-pressed={ouvindo} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar'} onClick={falar}><Icone n={ouvindo ? 'x' : 'voz'} /></button>;
}
