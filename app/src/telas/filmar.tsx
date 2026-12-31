import { LeituraLocal } from '../pecas/LeituraLocal';
// Filme-se e compare: o vídeo do aluno ao lado do trecho do professor. O arquivo nunca sai do aparelho.
import { base, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { formatarTempo } from '@tatame/nucleo/video.js';
import * as F from '@tatame/regras/filmar.js';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { irPara } from '../base/rota';
import { useProfessor } from '../base/useProfessor';
import { Tela } from '../casca/Tela';
import { TreinoLivre } from '../pecas/Jogo';
import { Botao, Cabeca, Chip, cx, Peca } from '../pecas/pecas';
import type { Props } from './indice';
import { fonte } from './sentir';
import { Passos } from './sinta';

function Escolher() {
  const com: any[] = base.tecnicas.filter((t: any) => fonte(t)?.marcado), ids = new Set(com.map((t) => t.id)), blocos = base.blocos.map((b: any) => [b.nome, base.tecnicas.filter((t: any) => t.bloco === b.id && !ids.has(t.id))]);
  const op = (l: any[]) => l.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>);
  return <Tela estreita><Cabeca titulo="Filme-se e compare" voltar={['#/jogar', 'Jogar']}><p>Filme uma técnica e veja o seu vídeo ao lado do vídeo do professor, na mesma velocidade.</p></Cabeca>
    <label className="campo" htmlFor="qual-tecnica">Qual técnica?</label><select id="qual-tecnica" defaultValue="" onChange={(e) => e.target.value && irPara(`#/filmar/${e.target.value}`)}><option value="">Escolha</option>{!!com.length && <optgroup label="Com trecho marcado">{op(com)}</optgroup>}{blocos.filter(([, l]: any) => l.length).map(([nome, l]: any) => <optgroup key={nome} label={nome}>{op(l)}</optgroup>)}</select>
    <p className="apoio mt-2">Com trecho marcado, o vídeo do professor já abre na parte certa.</p><TreinoLivre /></Tela>;
}

const virgula = (n: number) => n.toFixed(1).replace('.', ',');

function Comparar({ t }: { t: any }) {
  const [prof] = useState(() => fonte(t)), { casa, player, pronto, erro } = useProfessor(prof), meu = useRef<HTMLVideoElement>(null), lados = useRef<HTMLDivElement>(null);
  const [arquivo, setArquivo] = useState<{ url: string; nome: string; camera: boolean; bruto: File } | null>(null), [aberto, setAberto] = useState(false), [recado, setRecado] = useState(''), [corte, setCorte] = useState<any>({ ini: 0, fim: null }), [ritmo, setRitmo] = useState(0.5), [espelho, setEspelho] = useState(false), [agora, setAgora] = useState(0), [tocando, setTocando] = useState(false), [trecho, setTrecho] = useState(() => (prof ? { ini: prof.ini, fim: prof.fim } : null)), [feitos, setFeitos] = useState(new Set<number>()), [anotado, setAnotado] = useState(false);
  useEffect(() => () => { if (arquivo) URL.revokeObjectURL(arquivo.url); }, [arquivo]); // sair da tela solta o vídeo da memória
  useEffect(() => { if (meu.current) meu.current.playbackRate = ritmo; if (pronto) player.current.setPlaybackRate(ritmo); }, [ritmo, pronto]);

  // ---------- tocar juntos ----------
  useEffect(() => {
    if (!tocando || !trecho) { if (!tocando) return; }
    const v = meu.current!, y = pronto ? player.current : null, alvo = trecho ?? { ini: 0, fim: 0 };
    let espera = 0;
    const doInicio = () => { v.pause(); v.currentTime = corte.ini; espera = Date.now(); if (y) { y.seekTo(alvo.ini, true); y.playVideo(); } };
    if (y) { y.mute(); y.setPlaybackRate(ritmo); }
    doInicio();
    const id = setInterval(() => {
      const estado = y ? y.getPlayerState() : null, t0 = y ? y.getCurrentTime() : 0;
      if (espera) {
        // O seu vídeo só anda quando o do professor começa de verdade (ou se ele demorar demais).
        if (y && !(estado === 1 && t0 >= alvo.ini - 1 && t0 < alvo.fim) && Date.now() - espera < 5000) return;
        espera = 0; v.playbackRate = ritmo; v.play().catch(() => {});
        return;
      }
      const com = y && [0, 1, 2, 3].includes(estado), r: any = F.proximoLance({ prof: com ? { t: estado === 0 ? alvo.fim : t0, fim: alvo.fim } : null, eu: { t: v.ended ? corte.fim : v.currentTime, fim: corte.fim } } as any);
      if (r.recomecar) doInicio(); else { if (r.pausarProf && estado === 1) y.pauseVideo(); if (r.pausarEu && !v.paused) v.pause(); }
    }, 80);
    return () => { clearInterval(id); v.pause(); try { y?.pauseVideo(); } catch { /* o player já saiu */ } };
  }, [tocando, corte, trecho, pronto]);

  const abrir = (e: ChangeEvent<HTMLInputElement>, camera: boolean) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setTocando(false); setAberto(false); setCorte({ ini: 0, fim: null }); setRecado('Abrindo o vídeo…');
    setArquivo({ url: URL.createObjectURL(f), nome: f.name, camera, bruto: f });
  };
  const preparar = () => { setCorte((c: any) => F.ajustarCorte(c, meu.current!.duration)); setAberto(true); setRecado(arquivo!.camera ? 'O vídeo está só nesta tela. Para não perder ao sair, salve no celular.' : 'O vídeo está só neste aparelho.'); };
  const irAte = (s: number) => { setTocando(false); meu.current!.currentTime = Math.min(Math.max(0, s), meu.current!.duration); };
  const marcar = (qual: 'ini' | 'fim') => {
    setTocando(false);
    const novo = { ...corte, [qual]: meu.current!.currentTime };
    if (novo.fim - novo.ini < 0.5) { if (qual === 'fim') { toast('O fim precisa vir depois do começo.'); return; } novo.fim = null; }
    setCorte(F.ajustarCorte(novo, meu.current!.duration));
  };
  const guardar = async () => {
    try { if (navigator.canShare?.({ files: [arquivo!.bruto] })) { await navigator.share({ files: [arquivo!.bruto] }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    Object.assign(document.createElement('a'), { href: arquivo!.url, download: arquivo!.nome || `tatame-${t.id}.mp4` }).click();
  };
  return (
    <Tela><div className="filmar"><Cabeca titulo={t.nome} voltar={[`#/tecnica/${t.id}`, 'Ver a ficha']}>{t.seguranca && <p className="simulado-cuidado"><strong>Cuidado:</strong> {t.seguranca}</p>}</Cabeca>
      <div className="flex flex-wrap gap-2">
        <label className="botao filmar-camera">Filmar agora<input type="file" accept="video/*" capture="environment" className="visual-oculto" onChange={(e) => abrir(e, true)} /></label>
        <label className="botao secundario">Escolher vídeo<input type="file" accept="video/*" className="visual-oculto" onChange={(e) => abrir(e, false)} /></label>
        {arquivo?.camera && <Botao tom="leve" data-guardar onClick={guardar}>Salvar no celular</Botao>}</div>
      <p role="status" className="apoio mt-2" data-aviso>{recado || 'Ninguém recebe este vídeo: ele fica só neste aparelho. Filme outra pessoa só se ela deixar.'}</p>
      <div className="filmar-lados" ref={lados}>
        <section aria-labelledby="t-meu"><h3 id="t-meu">Você</h3>
          {!aberto && <div className="filmar-tela"><p className="m-0">Apoie o celular de lado, a uns 3 metros, com o corpo inteiro na imagem.</p></div>}
          {arquivo && <video key={arquivo.url} ref={meu} src={arquivo.url} playsInline muted preload="auto" hidden={!aberto} className={cx(espelho && 'espelhado')} aria-label="Seu vídeo" onTimeUpdate={(e) => setAgora(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) preparar(); else e.currentTarget.currentTime = 1e7; /* gravação sem duração: ir ao fim faz o navegador calcular */ }}
            onDurationChange={(e) => { if (Number.isFinite(e.currentTarget.duration) && !aberto && e.currentTarget.readyState) { preparar(); e.currentTarget.currentTime = 0; } }}
            onError={() => { setAberto(false); setRecado('Este aparelho não abre esse formato. Tente um MP4.'); }} />}</section>
        <section aria-labelledby="t-prof"><h3 id="t-prof">Professor</h3><div className="video-caixa" ref={casa} />
          <p className="apoio mt-2">{!prof ? 'Esta técnica está sem vídeo que toque.' : erro || (prof.marcado || trecho!.ini ? `Trecho: ${formatarTempo(trecho!.ini)} a ${formatarTempo(trecho!.fim)}` : 'Sem trecho marcado. Toque o vídeo e pare onde o movimento começa.')}</p>
          {pronto && !prof.marcado && <Botao tom="contorno" data-prof-ini onClick={() => { setTocando(false); const ini = player.current.getCurrentTime(); setTrecho({ ini, fim: ini + F.SEM_FIM }); }}>Começa aqui</Botao>}</section></div>
      {aberto && <><div className="filmar-controle"><Botao alto data-tocar onClick={() => {
        if (tocando) { setTocando(false); return; }
        // O toque libera o vídeo do aluno; sem som, os dois podem tocar juntos também no iPhone.
        meu.current!.play().then(() => meu.current?.pause()).catch(() => {});
        lados.current!.scrollIntoView({ block: 'start' }); setTocando(true);
      }}>{tocando ? 'Parar' : 'Tocar os dois'}</Botao><div className="chips" role="group" aria-label="Velocidade">{F.RITMOS.map((r: number) => <Chip key={r} marcado={r === ritmo} onClick={() => setRitmo(r)}>{String(r).replace('.', ',')}×</Chip>)}</div></div>
        <div className="filmar-corte"><h3>Ajustar o seu vídeo</h3><input type="range" min="0" max={meu.current?.duration || 0} step="0.01" value={agora} aria-label="Posição no seu vídeo" onChange={(e) => irAte(Number(e.target.value))} />
          <div className="flex flex-wrap gap-2"><Botao tom="contorno" aria-label="Voltar um quadro" onClick={() => irAte(meu.current!.currentTime - 1 / 30)}>−1 quadro</Botao><Botao tom="contorno" aria-label="Avançar um quadro" onClick={() => irAte(meu.current!.currentTime + 1 / 30)}>+1 quadro</Botao><Chip marcado={espelho} onClick={() => setEspelho(!espelho)}>Espelhar</Chip><Botao tom="contorno" onClick={() => marcar('ini')}>Começa aqui</Botao><Botao tom="contorno" onClick={() => marcar('fim')}>Termina aqui</Botao></div>
          {corte.fim != null && <p className="apoio mt-2">Seu trecho: {virgula(corte.ini)} s a {virgula(corte.fim)} s</p>}</div></>}
      {arquivo && aberto && <LeituraLocal key={arquivo.url+corte.ini+"-"+corte.fim} url={arquivo.url} ini={corte.ini} fim={corte.fim} t={t}/>}
      <Peca titulo="O que você fez?" className="mt-5"><p className="apoio">Marque só o que dá para ver no seu vídeo.</p><Passos t={t} marcados={feitos} mudar={(s) => { setFeitos(s); setAnotado(false); }} /><p className="mt-3"><strong>Erro comum:</strong> {t.erro_comum}</p>
        <Botao tom="contorno" largo data-anotar disabled={anotado} onClick={() => { E.salvarNota({ data: hoje(), texto: F.textoDaNota(t.passos, feitos), tecnicaIds: [t.id] } as any); setAnotado(true); toast('Guardado no caderno.'); }}>Guardar no caderno</Botao></Peca>
    </div></Tela>
  );
}
export default function Filmar({ param }: Props) { const t = tecnica(param); return t ? <Comparar key={t.id} t={t} /> : <Escolher />; }
