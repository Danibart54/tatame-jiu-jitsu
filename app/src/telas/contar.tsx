// "Conte como foi": fala ou texto viram o formulário do treino. O app mostra o que entendeu; só o Salvar treino registra.
import { tecnica } from '@tatame/nucleo/dados.js';
import { entenderTreino, MAX_FALA } from '@tatame/regras/fala.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icone } from '../pecas/Icone';
import { Botao, cx } from '../pecas/pecas';
import { RESULTADOS } from './placar';

const Escuta: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
const CAMPOS: Record<string, (v: string) => string> = { duracaoMin: (v) => `${v} minutos`, kimono: (v) => (v === 'nogi' ? 'Sem kimono' : 'Com kimono'), intensidade: (v) => ({ leve: 'Leve', media: 'Média', forte: 'Forte' })[v] ?? v, dor: (v) => (v === 'sim' ? 'Com dor' : 'Sem dor'), dorLocal: (v) => `Dor: ${v}`, inicio: (v) => ({ baixo: 'Começou por baixo', cima: 'Começou por cima', pe: 'Começou em pé' })[v] ?? v,
  caderno: (v) => `Caderno da aula: ${v}`, duvidas: (v) => `Dúvida: ${v}`, naoFuncionou: (v) => `Não funcionou: ${v}`, naoFuncionouIds: (v: any) => `Vai para as missões: ${v.map((id: string) => tecnica(id).nome).join(', ')}`, dificuldades: (v: any) => `Travou em: ${v.join(', ')}`, sono: (v: any) => ['Dormiu mal', 'Sono mais ou menos', 'Dormiu bem'][v], energia: (v: any) => ['Pouca energia', 'Energia média', 'Bastante energia'][v] };
const ERROS: Record<string, string> = { 'not-allowed': 'O microfone está bloqueado para o Tatame. Libere nas configurações ou escreva aqui.', 'service-not-allowed': 'Este aparelho não deixa o app ouvir. Use o microfone do teclado ou escreva.', network: 'Sem internet para ouvir. Use o microfone do teclado ou escreva.', 'no-speech': 'Não ouvi nada. Toque em Falar e tente de novo.', 'audio-capture': 'Não achei um microfone neste aparelho.' };

export function ConteComoFoi({ usar }: { usar: (r: { eventos: any[]; campos: any; sobras: string[] }) => void }) {
  const [texto, setTexto] = useState(''), [ouvindo, setOuvindo] = useState(false), [recado, setRecado] = useState(''), [fora, setFora] = useState<Set<string>>(new Set()), [escolhas, setEscolhas] = useState<Record<string, string>>({}), escuta = useRef<any>(null), campo = useRef<HTMLTextAreaElement>(null);
  const lido: any = useMemo(() => entenderTreino(texto), [texto]);
  useEffect(() => () => escuta.current?.abort(), []);
  const chave = (e: any, i: number) => `${i}:${e.lado}:${e.resultado}`, eventos = lido.eventos.map((e: any, i: number) => ({ ...e, chave: chave(e, i) })), ficam = eventos.filter((e: any) => !fora.has(e.chave)), campos = Object.entries(lido.campos).filter(([k]) => CAMPOS[k] && !fora.has(k));
  const falar = () => {
    if (ouvindo) { escuta.current?.stop(); return; }
    const r = new Escuta(), antes = texto.trim();
    escuta.current = r; r.lang = 'pt-BR'; r.continuous = true; r.interimResults = true;
    r.onresult = (e: any) => setTexto([antes, ...Array.from(e.results as any[], (x: any) => x[0].transcript.trim())].filter(Boolean).join('. ').slice(0, MAX_FALA));
    r.onerror = (e: any) => { if (e.error !== 'aborted') setRecado(ERROS[e.error] ?? 'Não consegui ouvir. Escreva ou use o microfone do teclado.'); };
    r.onend = () => { setOuvindo(false); escuta.current = null; };
    setRecado('');
    try { r.start(); setOuvindo(true); } catch { setRecado(ERROS['service-not-allowed']); }
  };
  const alternar = (k: string) => setFora((s) => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n; });
  const Marca = ({ k, children }: { k: string; children: any }) => <button type="button" aria-pressed={!fora.has(k)} onClick={() => alternar(k)} className={cx('flex min-h-11 cursor-pointer items-center gap-2 text-left font-semibold', fora.has(k) && 'line-through opacity-55')}><Icone nome={fora.has(k) ? 'x' : 'check'} className="size-5 shrink-0" grosso={3} />{children}</button>;
  return (
    <section className="mb-4 rounded-peca bg-peca p-4" data-contar><label htmlFor="conte-treino" className="text-lg font-bold">Conte como foi</label>
      <p className="apoio">Fale tudo de uma vez: o rola, a aula, as dúvidas e como o corpo ficou. O app separa cada coisa. Exemplo: “o professor mostrou a raspagem de gancho, raspei duas vezes, travei na montada e fiquei com dúvida na pegada”.</p>
      <textarea id="conte-treino" ref={campo} rows={4} maxLength={MAX_FALA} value={texto} placeholder={ouvindo ? 'Ouvindo…' : 'Fale ou escreva do seu jeito'} onChange={(e) => setTexto(e.target.value)} />
      {Escuta && <Botao tom={ouvindo ? 'perigo' : 'leve'} className="mt-2" data-falar aria-pressed={ouvindo} onClick={falar}><Icone nome={ouvindo ? 'x' : 'conversa'} className="size-5" />{ouvindo ? 'Parar de ouvir' : 'Falar'}</Botao>}
      <p className="apoio mt-2 mb-0" role="status">{recado || (ouvindo ? 'Ouvindo. Fale com calma e toque em Parar quando terminar.' : '')}</p>
      {Escuta && !texto && <p className="apoio mt-1 mb-0">Ao falar, quem transforma a voz em texto é o serviço do seu navegador (Google ou Apple). O Tatame não recebe nem guarda o áudio.</p>}
      {!!texto.trim() && <div className="mt-4" aria-live="polite"><h3 className="text-base">{eventos.length || campos.length ? 'Entendi isto' : 'Ainda não entendi nenhum lance'}</h3>
        <ul className="m-0 list-none divide-y divide-costura p-0">{eventos.map((e: any) => <li key={e.chave} className="py-1.5"><Marca k={e.chave}><span className={cx('rounded-[3px] px-2 py-0.5 text-sm', e.lado === 'eu' ? 'bg-[#1440C4] text-white' : 'bg-sol text-sobre-sol')}>{e.lado === 'eu' ? 'Você' : 'Ele'}</span><span>{RESULTADOS[e.resultado][e.lado as 'eu']}{e.vezes > 1 ? ` ${e.vezes}×` : ''}{e.tecnicaId ? `: ${tecnica(e.tecnicaId).nome}` : ''}{e.posicao && !e.tecnicaId ? ` (${e.posicao})` : ''}</span></Marca>
          {e.opcoes && !fora.has(e.chave) && <select aria-label="Qual deles foi?" className="mb-2" value={escolhas[e.chave] ?? ''} onChange={(x) => setEscolhas({ ...escolhas, [e.chave]: x.target.value })}><option value="">Qual deles foi?</option>{e.opcoes.map((id: string) => <option key={id} value={id}>{tecnica(id).nome} · {tecnica(id).posicao_partida}</option>)}</select>}</li>)}
          {Object.entries(lido.campos).filter(([k]) => CAMPOS[k]).map(([k, v]) => <li key={k} className="py-1.5"><Marca k={k}>{CAMPOS[k](v as string)}</Marca></li>)}</ul>
        {!!lido.sobras.length && <p className="apoio mt-2">Não virou placar: {lido.sobras.map((s: string) => `“${s}”`).join(', ')}. Vai para “O que funcionou no rola”, para você ajustar.</p>}
        <Botao tom="contorno" largo className="mt-2" data-usar disabled={!ficam.length && !campos.length && !lido.sobras.length} onClick={() => { escuta.current?.abort(); usar({ eventos: ficam.map((e: any) => ({ ...e, tecnicaId: e.tecnicaId ?? (escolhas[e.chave] || undefined) })), campos: Object.fromEntries(campos), sobras: lido.sobras }); setTexto(''); setFora(new Set()); setEscolhas({}); }}>Preencher o treino</Botao></div>}
    </section>
  );
}
