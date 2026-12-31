// Cópia de segurança: os três apps em um arquivo, guardado onde a pessoa quiser.
import { useEffect, useRef, useState } from 'react';
import * as E from '../../../prato/src/nucleo/estado.ts';
import * as Fotos from '../../../prato/src/nucleo/fotos.ts';
import { baixar } from '../../../prato/src/nucleo/util.ts';
import { confirmar } from '../../../prato/src/pecas/base.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { registrarErro } from '../../../public/js/nucleo/armazenamento.js';
import { dataCurta, hoje } from '../../../public/js/nucleo/datas.js';
import { abrir, fechar, paraImagem, pedeSenha } from '../regras/copia.ts';
import { marcarPasso } from '../pecas/PrimeirosPassos.tsx';
import * as T from '../tatame.ts';

export default function CopiaDeSeguranca() {
  const [quantas, setQuantas] = useState(0), [comFotos, setComFotos] = useState(false), [senha, setSenha] = useState(''), [ocupado, setOcupado] = useState(''), [pronta, setPronta] = useState<File | null>(null), [arquivo, setArquivo] = useState<{ nome: string; texto: string } | null>(null), [senhaDele, setSenhaDele] = useState(''), entrada = useRef<HTMLInputElement>(null);
  useEffect(() => { Fotos.listar().then((l) => setQuantas(l.length)).catch(() => setQuantas(0)); }, []);
  const fazer = async () => {
    setOcupado('fazer');
    try {
      const faltam = await T.trazerAnos(), fotos = comFotos ? await Promise.all((await Fotos.listar()).map(async (f) => ({ data: f.data, pose: f.pose, peso: f.peso, imagem: await Fotos.paraTexto(f.blob) }))) : [];
      const texto = await fechar({ em: new Date().toISOString(), tatame: T.exportar(), prato: E.exportar(), fotos }, senha), nome = `jornada-copia-${hoje()}.json`, f = new File([texto], nome, { type: 'application/json' });
      // O celular só abre a folha de guardar logo depois de um toque, e montar a cópia demora: por isso o segundo botão.
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) setPronta(f); else { baixar(nome, texto); marcarPasso('copia'); }
      toast(faltam.length ? `Cópia feita. Só o resumo de ${faltam.join(', ')} entrou, sem o detalhe.` : 'Cópia feita.');
    } catch (e) { registrarErro(e, 'jornada: cópia'); toast('Não consegui fazer a cópia. Tente de novo.'); }
    setOcupado('');
  };
  const guardarNoCelular = () => navigator.share({ files: [pronta!] }).then(() => { setPronta(null); marcarPasso('copia'); }).catch(async (e) => { if ((e as Error).name !== 'AbortError') baixar(pronta!.name, await pronta!.text()); });
  const trazer = async (texto: string, s: string) => {
    setOcupado('trazer');
    try {
      const c = await abrir(texto, s);
      T.conferirCopia(c.tatame); E.conferirCopia(c.prato);
      const quando = c.em ? ` de ${dataCurta(T.diaDe(c.em))}` : '';
      if (await confirmar(`Trazer a cópia${quando}?`, `O Tatame volta ao ponto da cópia, e dá para desfazer por 7 dias nos Ajustes dele. O Prato junta o que falta, sem apagar nada.${c.fotos.length ? ` ${c.fotos.length} ${c.fotos.length === 1 ? 'foto do corpo entra' : 'fotos do corpo entram'} neste aparelho.` : ''}`, 'Trazer')) {
        T.importar(c.tatame); E.importar(c.prato);
        const tenho = new Set((await Fotos.listar()).map((f) => f.id)); let n = 0;
        for (const f of c.fotos) if (!tenho.has(`${f.data}.${f.pose}`)) { await Fotos.guardar(f.data, f.pose, paraImagem(f.imagem), f.peso ?? undefined); n++; }
        setArquivo(null); setSenhaDele(''); setQuantas(tenho.size + n); toast('Cópia trazida.');
      }
    } catch (e) { toast((e as Error).message); }
    setOcupado('');
  };
  const escolher = async (f?: File) => { if (!f) return; try { if (f.size > 8e7) throw Error('Este arquivo é grande demais.'); const texto = await f.text(); if (pedeSenha(texto)) setArquivo({ nome: f.name, texto }); else await trazer(texto, ''); } catch (e) { toast((e as Error).message); } if (entrada.current) entrada.current.value = ''; };
  return <><section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>Cópia de segurança</h2><p className="palco-frase">Tatame, Prato e, se você quiser, as fotos do corpo em um arquivo só.</p></div></section>
    <section className="cartao"><h3>Fazer uma cópia</h3><p>Guarde em Arquivos, no Drive ou no computador. Vale fazer uma por mês e antes de trocar de celular.</p>
      <label className="marcar-copia"><input type="checkbox" data-com-fotos checked={comFotos} disabled={!quantas} onChange={(e) => { setComFotos(e.target.checked); setPronta(null); }} /><span>Incluir as fotos do corpo<span className="apoio">{quantas ? `${quantas} neste aparelho. Elas não têm outra cópia em lugar nenhum.` : 'Nenhuma neste aparelho.'}</span></span></label>
      <label className="campo-copia">Senha (opcional)<input type="password" autoComplete="new-password" data-senha value={senha} onChange={(e) => { setSenha(e.target.value); setPronta(null); }} /></label>
      <p className="apoio">{senha ? 'Anote a senha: sem ela, ninguém abre a cópia, nem você.' : comFotos ? 'Sem senha, quem tiver o arquivo vê as fotos.' : 'Sem senha, quem tiver o arquivo lê os registros.'}</p>
      {pronta ? <button type="button" className="botao" data-guardar-copia onClick={guardarNoCelular}>Guardar o arquivo</button> : <button type="button" className="botao" data-fazer-copia disabled={!!ocupado} onClick={fazer}>{ocupado === 'fazer' ? 'Fazendo a cópia…' : 'Fazer a cópia'}</button>}</section>
    <section className="cartao"><h3>Trazer uma cópia</h3><p>O Tatame volta ao ponto da cópia. O Prato junta o que falta.</p>
      {arquivo ? <form onSubmit={(e) => { e.preventDefault(); trazer(arquivo.texto, senhaDele); }}><label className="campo-copia">Senha de {arquivo.nome}<input type="password" autoComplete="off" autoFocus data-senha-dela value={senhaDele} onChange={(e) => setSenhaDele(e.target.value)} /></label><div className="linha"><button className="botao" data-abrir-copia disabled={!senhaDele || !!ocupado}>{ocupado === 'trazer' ? 'Conferindo…' : 'Abrir a cópia'}</button><button type="button" className="botao texto" onClick={() => setArquivo(null)}>Cancelar</button></div></form>
        : <label className="botao secundario arquivo-copia">Escolher o arquivo<input ref={entrada} type="file" accept=".json,application/json" data-arquivo-copia onChange={(e) => escolher(e.target.files?.[0])} /></label>}</section></>;
}
