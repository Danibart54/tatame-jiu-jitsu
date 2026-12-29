import { base } from '@tatame/nucleo/dados.js';
import { baixarArquivo } from '@tatame/nucleo/ui.js';
import { destaques, diferenca, lerMomentos, marcar, tipos } from '@tatame/regras/revisar-rola.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dobra } from '../pecas/Dobra';
import { Botao } from '../pecas/pecas';

const TIPOS = tipos as Record<string, string>, tempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const DICAS: Record<string, string> = { perda: 'Em que momento você perdeu o controle? Que defesa cabia antes disso?', oportunidade: 'Qual continuação estava disponível antes da reação?', postura: 'Como estavam sua base e seus apoios?', revisao: 'Leve este trecho ao professor.' };

const buscarQuadro = (v: HTMLVideoElement, s: number, sinal: AbortSignal) => new Promise<void>((ok, nao) => {
  const fim = (fn: () => void) => { clearTimeout(t); v.removeEventListener('seeked', bom); sinal.removeEventListener('abort', ruim); fn(); }, bom = () => fim(ok), ruim = () => fim(() => nao(Error())), t = setTimeout(ruim, 5000);
  v.addEventListener('seeked', bom); sinal.addEventListener('abort', ruim); v.currentTime = s;
});
/** Compara quadros pequenos, neste aparelho, e sugere até cinco trechos em que a imagem mais mudou. */
async function examinar(v: HTMLVideoElement, sinal: AbortSignal, progresso: (p: number) => void) {
  const tela = Object.assign(document.createElement('canvas'), { width: 32, height: 18 }), ctx = tela.getContext('2d', { willReadFrequently: true })!, n = Math.min(120, Math.ceil(v.duration)), amostras: any[] = [];
  let antes: Uint8ClampedArray | undefined;
  for (let i = 0; i <= n; i++) {
    const segundo = Math.min((v.duration * i) / n, v.duration * 0.999);
    await buscarQuadro(v, segundo, sinal); sinal.throwIfAborted();
    ctx.drawImage(v, 0, 0, 32, 18);
    const d = ctx.getImageData(0, 0, 32, 18).data;
    if (antes) amostras.push({ segundo, valor: diferenca(antes, d) });
    antes = d; progresso(Math.round((i * 100) / n));
  }
  return destaques(amostras, v.duration) as any[];
}

/** Revisar um vídeo próprio com autorização de todos. Nada sai do aparelho e nada é guardado. */
export function RevisarRola() {
  const [ok, setOk] = useState(false), [url, setUrl] = useState(''), [pronto, setPronto] = useState(false), [recado, setRecado] = useState(''), [momentos, setMomentos] = useState<any[]>([]), [tipo, setTipo] = useState(Object.keys(TIPOS)[0]), [golpe, setGolpe] = useState(''), [nota, setNota] = useState(''), [busca, setBusca] = useState<AbortController | null>(null), v = useRef<HTMLVideoElement>(null), fim = useRef<number | null>(null), aberto = useRef(''), nomes: any[] = useMemo(() => [...base.tecnicas].sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR')), []);
  aberto.current = url;
  const limpar = () => { busca?.abort(); setBusca(null); setUrl(''); setPronto(false); setMomentos([]); setNota(''); setGolpe(''); setRecado(''); fim.current = null; };
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { const sair = () => { setOk(false); limpar(); }; addEventListener('pagehide', sair); return () => removeEventListener('pagehide', sair); }, []);
  const adicionar = (novos: any[]) => {
    if (!novos.length) { setRecado('Nenhum momento encontrado.'); return; }
    const unicos = [...new Map([...momentos, ...novos].map((m) => [JSON.stringify(m), m])).values()].sort((a, b) => a.inicio_seg - b.inicio_seg);
    if (unicos.length > 100) { setRecado('Limite de 100 momentos. Remova alguns e tente novamente.'); return; }
    setMomentos(unicos); setRecado(`${unicos.length} de 100 momentos marcados.`);
  };
  const detectar = async () => {
    if (busca) { busca.abort(); return; }
    const c = new AbortController(), ponto = v.current!.currentTime, origem = url;
    setBusca(c); v.current!.pause(); fim.current = null;
    try { const l = await examinar(v.current!, c.signal, (p) => setRecado(`Comparando quadros: ${p}%`)); if (aberto.current === origem) adicionar(l); } catch { if (aberto.current === origem) setRecado(c.signal.aborted ? 'Análise cancelada.' : 'Falha ao comparar quadros. Marque os trechos manualmente.'); }
    if (aberto.current === origem) { if (v.current) v.current.currentTime = ponto; setBusca(null); }
  };
  return (
    <Dobra className="rola-local rounded-peca bg-peca px-4 sm:px-5" titulo={<span className="text-xl">Revisar meu rola em vídeo</span>} aoMudar={(x) => { if (!x) { v.current?.pause(); busca?.abort(); } }}>
      <p className="apoio">Só neste aparelho. Ao sair da tela, as marcações são apagadas. Baixe o relatório para guardar.</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" data-consentimento autoComplete="off" checked={ok} onChange={(e) => { setOk(e.target.checked); limpar(); }} className="size-6 shrink-0 accent-[var(--fita)]" />Tenho autorização de todos que aparecem na gravação para revisar este vídeo.</label>
      {!url && <label className="mt-3 block font-semibold">Vídeo local<input type="file" data-video accept="video/mp4,video/webm,video/quicktime" disabled={!ok} className="mt-2 block" onChange={(e) => { const f = e.target.files?.[0]; if (!f || !ok) return; if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(f.type)) { setRecado('Escolha um vídeo MP4, WebM ou MOV.'); return; } setUrl(URL.createObjectURL(f)); }} /></label>}
      <p role="status" className="apoio mt-2">{recado}</p>
      {url && <div className={pronto ? '' : 'hidden'}><video ref={v} src={url} playsInline controls={!busca} preload="metadata" disablePictureInPicture disableRemotePlayback aria-label="Vídeo do meu rola" className="w-full rounded-controle"
        onError={() => { limpar(); setRecado('O navegador não conseguiu abrir o vídeo.'); }} onLoadedMetadata={(e) => { const x = e.currentTarget; if (!Number.isFinite(x.duration) || x.duration <= 0 || !x.videoWidth) { limpar(); setRecado('O navegador não conseguiu abrir o vídeo.'); return; } setPronto(true); setRecado('Vídeo aberto. Nenhum envio pela internet.'); }}
        onTimeUpdate={(e) => { if (fim.current != null && e.currentTarget.currentTime >= fim.current) { e.currentTarget.pause(); fim.current = null; } }} />
        <Botao tom="contorno" className="mt-3" onClick={detectar}>{busca ? 'Cancelar análise' : 'Detectar mudanças visuais'}</Botao><p className="apoio mt-2">A comparação de quadros sugere até cinco trechos. A câmera e a iluminação também podem gerar mudanças.</p>
        <fieldset disabled={!!busca} className="grid gap-3"><legend>Marcar os 3 segundos antes e depois do ponto atual</legend><label>O que aconteceu?<select value={tipo} onChange={(e) => setTipo(e.target.value)}>{Object.entries(TIPOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label><label>Técnica envolvida<select value={golpe} onChange={(e) => setGolpe(e.target.value)}><option value="">Opcional</option>{nomes.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label><label>Observação (opcional)<input type="text" maxLength={500} autoComplete="off" value={nota} onChange={(e) => setNota(e.target.value)} /></label>
          <Botao data-marcar onClick={() => { const x = v.current!; x.pause(); adicionar([marcar(x.currentTime, x.duration, tipo, nota, golpe)]); setNota(''); }}>Marcar momento</Botao>
          <label>Adicionar relatório JSON deste rola<input type="file" accept=".json" className="mt-2 block" onChange={async (e) => { const f = e.target.files?.[0], origem = url; e.target.value = ''; if (!f) return; try { if (f.size > 1024 * 1024) throw Error(); const d = JSON.parse(await f.text()); if (aberto.current === origem) adicionar(lerMomentos(d, v.current!.duration, base.porId) as any); } catch { if (aberto.current === origem) setRecado('Relatório inválido. Confira o vídeo, a duração e o limite de 1 MB.'); } }} /></label>
          <ol className="m-0 list-none divide-y divide-costura p-0">{momentos.map((m, i) => { const t = base.porId.get(m.tecnica_id), relacao = ({ perda: 'defesa', oportunidade: 'continuacao' } as any)[m.tipo], links = (t?.ligacoes ?? []).filter((l: any) => l.tipo === relacao).map((l: any) => base.porId.get(l.id)).filter(Boolean).slice(0, 2); return (
            <li key={JSON.stringify(m)} className="py-3"><Botao tom="leve" onClick={() => { fim.current = m.fim_seg; v.current!.currentTime = m.inicio_seg; v.current!.play().catch(() => {}); v.current!.scrollIntoView({ block: 'center' }); }}>{tempo(m.inicio_seg)} a {tempo(m.fim_seg)}</Botao> <strong>{TIPOS[m.tipo]}</strong><p className="my-1">{m.observacao}</p><p className="apoio">{DICAS[m.tipo]} {m.alternativa}</p>{t && <strong>{t.nome}</strong>} {links.map((l: any) => <a key={l.id} className="mr-3" href={`#/tecnica/${l.id}`} target="_blank" rel="noopener">{l.nome}</a>)}<div><Botao tom="texto" onClick={() => setMomentos(momentos.filter((_, k) => k !== i))}>Remover trecho</Botao></div></li>); })}</ol>
          <Botao tom="contorno" disabled={!momentos.length} onClick={() => baixarArquivo('revisao-rola.json', JSON.stringify({ versao: 1, duracao_seg: v.current!.duration, momentos }, null, 2))}>Baixar relatório</Botao></fieldset>
        <Botao tom="leve" className="mt-3" onClick={() => { setOk(false); limpar(); }}>Encerrar e limpar</Botao></div>}
    </Dobra>
  );
}
