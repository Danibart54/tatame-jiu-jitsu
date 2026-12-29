import { base, guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { baixarArquivo } from '@tatame/nucleo/ui.js';
import { formatarTempo } from '@tatame/nucleo/video.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Botao, Cabeca, Chip, cx, Peca } from '../pecas/pecas';

type Lance = { segundo: number; id: string; acao: string };
/** Marcar os lances de um vídeo do aluno. O arquivo abre só na memória; as marcações somem ao sair. */
export default function Filme() {
  const v = useRef<HTMLVideoElement>(null), [url, setUrl] = useState(''), [pronto, setPronto] = useState(false), [recado, setRecado] = useState('Escolha uma gravação para começar.'), [ritmo, setRitmo] = useState(1), [lances, setLances] = useState<Lance[]>([]);
  const nomes: any[] = useMemo(() => [...base.tecnicas].sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt')), []), [golpe, setGolpe] = useState(nomes[0].id);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (v.current) v.current.playbackRate = ritmo; }, [ritmo, pronto]);
  const ir = (s: number) => { const x = v.current!; if (x.readyState) x.currentTime = Math.max(0, Math.min(s, x.duration)); };
  const padroes = ['Sofri', 'Tentei', 'Apliquei'].flatMap((acao) => {
    const c = new Map<string, number>();
    for (const x of lances) if (x.acao === acao) c.set(x.id, (c.get(x.id) ?? 0) + 1);
    if (!c.size) return [];
    const [id, n] = [...c].sort((a, b) => b[1] - a[1])[0];
    return [{ acao, id, n, g: acao === 'Sofri' ? guiasDefesa(id)[0] as any : null }];
  });
  return (
    <Tela><Cabeca titulo="Meu rola" voltar={['#/lutas', 'Lutas']}><p>Marque os lances para encontrar padrões. O vídeo fica neste aparelho e as marcações somem ao sair ou trocar de vídeo.</p></Cabeca>
      <div className="filme grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        <Peca><label className="botao largo"><Icone nome="camera" />Escolher vídeo<input type="file" accept="video/*" className="visual-oculto" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; setLances([]); setPronto(false); setRecado('Abrindo vídeo…'); setUrl(URL.createObjectURL(f)); }} /></label>
          <video ref={v} src={url || undefined} controls playsInline className={cx('mt-3 aspect-video w-full rounded-controle bg-black', !url && 'hidden')} onError={() => { if (url) { setPronto(false); setRecado('Formato incompatível. Tente um MP4.'); } }} onLoadedMetadata={() => { setPronto(true); setRecado('Pause no lance e marque o resultado.'); }} />
          <div className={cx('mt-3 flex-wrap items-center gap-2', url ? 'flex' : 'hidden')}><Chip aria-label="Voltar 5 segundos" onClick={() => ir(v.current!.currentTime - 5)}>−5 s</Chip><Chip aria-label="Avançar 5 segundos" onClick={() => ir(v.current!.currentTime + 5)}>+5 s</Chip><label className="flex items-center gap-2">Velocidade <select value={ritmo} onChange={(e) => setRitmo(Number(e.target.value))} className="!mt-0 !w-auto"><option value=".5">0,5×</option><option value=".75">0,75×</option><option value="1">1×</option></select></label></div>
          <p role="status" className="mt-3 mb-0">{recado}</p></Peca>
        <Peca><label className="font-semibold">Técnica <select value={golpe} onChange={(e) => setGolpe(e.target.value)}>{nomes.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <fieldset disabled={!pronto}><legend>Marcar agora</legend><div className="chips">{['Apliquei', 'Sofri', 'Tentei'].map((acao) => <Chip key={acao} onClick={() => { v.current!.pause(); setLances([...lances, { segundo: Math.floor(v.current!.currentTime), id: golpe, acao }].sort((a, b) => a.segundo - b.segundo)); }}>{acao}</Chip>)}</div></fieldset>
          <div aria-live="polite">{!!lances.length && <h3 className="mt-4">Mais frequentes nas suas marcações</h3>}{padroes.map(({ acao, id, n, g }) => <p key={acao}>{acao}: {tecnica(id).nome} ({n}×) <a href={g ? `#/guia/${g.id}` : `#/tecnica/${id}`}>{g ? 'Estudar defesa' : 'Rever técnica'}</a></p>)}</div>
          <ol className="m-0 list-none divide-y divide-costura p-0">{lances.map((x, i) => <li key={i} className="flex items-center gap-2 py-2"><Chip onClick={() => ir(x.segundo)}>{formatarTempo(x.segundo)}</Chip><span className="flex-1">{x.acao} · {tecnica(x.id).nome}</span><button type="button" className="icone-botao" aria-label={`Excluir ${tecnica(x.id).nome}`} onClick={() => setLances(lances.filter((_, k) => k !== i))}><Icone nome="x" className="size-5" /></button></li>)}</ol>
          {!!lances.length && <Botao tom="contorno" className="mt-3" onClick={() => baixarArquivo('meu-rola.json', JSON.stringify(lances, null, 2))}>Baixar marcações</Botao>}</Peca></div></Tela>
  );
}
