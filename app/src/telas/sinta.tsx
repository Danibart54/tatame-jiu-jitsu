// Assista e sinta: treino mental com o trecho do professor. Só para técnica com trecho marcado.
import { base, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import * as R from '@tatame/regras/sinta.js';
import { useEffect, useRef, useState } from 'react';
import { irPara } from '../base/rota';
import { useProfessor } from '../base/useProfessor';
import { Tela } from '../casca/Tela';
import { TreinoLivre, useEtapa } from '../pecas/Jogo';
import { Atalho, Botao, Cabeca, cx } from '../pecas/pecas';
import type { Props } from './indice';
import { daParaSentir, fonte } from './sentir';

/** Lista de passos para marcar. Usada também em Filme-se e compare. */
export const Passos = ({ t, marcados, mudar }: { t: any; marcados: Set<number>; mudar: (s: Set<number>) => void }) => <>{t.passos.map((p: string, i: number) => <label key={i} className="carta-linha"><input type="checkbox" data-passo={i} checked={marcados.has(i)} onChange={(e) => { const s = new Set(marcados); if (e.target.checked) s.add(i); else s.delete(i); mudar(s); }} /><span className="corpo">{p}</span></label>)}</>;

function Escolher({ semTrecho }: { semTrecho?: any }) {
  const lista: any[] = base.tecnicas.filter(daParaSentir), grupo = (nome: string, l: any[]) => !!l.length && <optgroup label={nome}>{l.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</optgroup>;
  return <Tela estreita><Cabeca titulo="Assista e sinta" voltar={['#/jogar', 'Jogar']}><p>Veja o trecho, imagine que é você e repita o movimento só na cabeça. Leva de 2 a 3 minutos.</p></Cabeca>
    {semTrecho && <p role="status">{semTrecho.nome} ainda não tem trecho marcado. Marque um na ficha ou escolha outra.</p>}
    <label className="campo" htmlFor="qual-sinta">Qual técnica?</label><select id="qual-sinta" defaultValue="" onChange={(e) => e.target.value && irPara(`#/sinta/${e.target.value}`)}><option value="">Escolha</option>{grupo('Obrigatórias do exame', lista.filter((t) => t.obrigatoria))}{grupo('Outras', lista.filter((t) => !t.obrigatoria))}</select>
    <p className="apoio mt-2">Aparecem só as técnicas com trecho de vídeo marcado.</p><TreinoLivre /></Tela>;
}

const TEXTOS: any = {
  ver: ['1 de 4: assista', 'Agora, sentir'], sentir: ['2 de 4: sinta', 'Repetir na cabeça'], escuro: ['3 de 4: só na cabeça', 'Já fiz, conferir'], conferir: ['4 de 4: confira', 'Pular'],
};

function Praticar({ t }: { t: any }) {
  const [prof] = useState(() => fonte(t)), { casa, player, pronto, erro } = useProfessor(prof), [fase, setFase] = useState<string | null>(null), [passo, setPasso] = useState(0), [conta, setConta] = useState(''), [acabou, setAcabou] = useState(false), [vistos, setVistos] = useState(new Set<number>()), [anotado, setAnotado] = useState(false);
  const tela = useRef<HTMLDivElement>(null), trava = useRef<any>(null), vivo = useRef(true);
  useEtapa(fase, tela);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; trava.current?.release().catch(() => {}); }; }, []);
  // Cada fase com vídeo repete o trecho em câmera lenta, sem som.
  useEffect(() => {
    const total = fase && fase !== 'lista' ? R.repeticoes(prof, fase) : 0, y = player.current;
    setAcabou(false); setConta('');
    if (!total || !pronto) return;
    let voltas = 0, buscando = 0;
    const inicio = () => { buscando = Date.now(); y.seekTo(prof.ini, true); y.playVideo(); setConta(total > 1 ? `Vez ${voltas + 1} de ${total}` : 'Uma vez só'); };
    y.mute(); y.setPlaybackRate(R.RITMO); inicio();
    const id = setInterval(() => {
      const s = y.getCurrentTime(), estado = y.getPlayerState();
      // Depois de voltar ao começo, o player ainda informa o tempo antigo por um instante.
      if (buscando && (estado !== 1 || s >= prof.fim) && Date.now() - buscando < 4000) return;
      buscando = 0;
      if (estado !== 0 && s < prof.fim) return;
      voltas++;
      if (voltas < total) { inicio(); return; }
      clearInterval(id); y.pauseVideo();
      if (fase === 'conferir') setFase('lista'); else { setAcabou(true); setConta('Quando quiser, continue.'); }
    }, 100);
    return () => { clearInterval(id); try { y.pauseVideo(); } catch { /* o player já saiu */ } };
  }, [fase]);
  const comecar = () => {
    // A tela não pode apagar enquanto os olhos estão fechados.
    (navigator as any).wakeLock?.request('screen').then((x: any) => { if (vivo.current) trava.current = x; else x.release(); }).catch(() => {});
    setFase('ver');
  };
  return (
    <Tela estreita className={cx(fase === 'escuro' && 'min-h-dvh bg-black text-white')}><div ref={tela} className={cx('sinta', fase === 'escuro' && 'escuro')}>
      <Cabeca titulo={t.nome} voltar={[`#/tecnica/${t.id}`, 'Ver a ficha']} /><div className={cx('video-caixa', fase === 'escuro' && 'invisible')} ref={casa} />
      <div className="mt-4">
        {!fase ? (erro ? <p role="status">{erro}</p> : <><p>São quatro etapas curtas, com o vídeo em câmera lenta e sem som. Fique parado e confortável.</p><Botao largo alto data-seguir disabled={!pronto} onClick={comecar}>{pronto ? 'Começar' : 'Abrindo o vídeo…'}</Botao><TreinoLivre /></>)
          : fase === 'lista' ? <><h3 tabIndex={-1} data-foco>O que apareceu na sua cabeça?</h3><Passos t={t} marcados={vistos} mudar={(s) => { setVistos(s); setAnotado(false); }} />
            <div className="mt-3 flex flex-wrap gap-2"><Botao data-outra onClick={() => { setPasso(R.proximoPasso(t.passos.length, vistos, passo)); setVistos(new Set()); setFase('ver'); }}>Mais uma rodada</Botao>
              <Botao tom="contorno" data-anotar disabled={anotado} onClick={() => { E.salvarNota({ data: hoje(), texto: R.textoDaNota(t.passos, vistos), tecnicaIds: [t.id] } as any); setAnotado(true); toast('Guardado no caderno.'); }}>Guardar no caderno</Botao><Atalho tom="leve" href={`#/filmar/${t.id}`}>Filmar e comparar</Atalho></div>
            <p className="apoio mt-3">Na próxima rodada, o primeiro passo que faltou vira o foco.</p></>
            : <><p className="m-0 text-sm" role="status">{conta}</p><h3 tabIndex={-1} data-foco>{TEXTOS[fase][0]}</h3>
              <p className="sinta-texto">{fase === 'ver' ? <>Preste atenção neste passo: <strong>{t.passos[passo]}</strong></> : fase === 'sentir' ? 'Imagine que o corpo do vídeo é o seu. Sinta a pegada, o apoio e o peso.' : fase === 'escuro' ? 'Feche os olhos e faça o movimento inteiro, do começo ao fim, na velocidade real.' : 'Veja o que você tinha esquecido.'}</p>
              <Botao tom={fase === 'escuro' || acabou ? 'acao' : 'contorno'} largo alto data-seguir onClick={() => setFase(fase === 'conferir' ? 'lista' : R.FASES[R.FASES.indexOf(fase) + 1])}>{TEXTOS[fase][1]}</Botao></>}
      </div></div></Tela>
  );
}

export default function Sinta({ param }: Props) {
  const t = tecnica(param);
  return t && daParaSentir(t) ? <Praticar key={t.id} t={t} /> : <Escolher semTrecho={t} />;
}
