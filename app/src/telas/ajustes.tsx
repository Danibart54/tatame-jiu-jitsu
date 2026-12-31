import { errosRegistrados, registrarErro } from '@tatame/nucleo/armazenamento.js';
import { base, tecnicasDaFase } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje, paraChave } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import * as L from '@tatame/nucleo/lembrete.js';
import { empacotar } from '@tatame/nucleo/pacote.js';
import * as Servidor from '@tatame/nucleo/servidor.js';
import { AjustesDosAgentes } from './agentes';
import * as S from '@tatame/nucleo/sincronizacao.js';
import { aplicarTema } from '@tatame/nucleo/tema.js';
import { baixarArquivo, pct, toast } from '@tatame/nucleo/ui.js';
import { useEffect, useReducer, useState, type ChangeEvent } from 'react';
import { entrarComGoogle, useConta } from '../casca/Casca';
import { Barra, Botao, Chip, cx, Peca } from '../pecas/pecas';

const horaCurta = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), diaDe = (iso: string | number) => paraChave(new Date(iso));
const tamanhoNaNuvem = async (): Promise<any> => E.medirTamanho(E.obter(), await empacotar(E.obter()));

/** Versão do app: o cache instalado pelo service worker ou, sem ele, a VERSAO do sw.js. */
async function versaoDoApp() {
  try { const v = ((await caches.keys()) ?? []).filter((k) => /^tatame-v\d+/.test(k)).sort((a, b) => parseInt(b.slice(8)) - parseInt(a.slice(8)))[0]; if (v) return v; } catch (e) { registrarErro(e, 'versão do app'); }
  try { return /VERSAO\s*=\s*'([^']+)'/.exec(await (await fetch('sw.js', { cache: 'no-store' })).text())?.[1] ?? 'desconhecida'; } catch { return 'desconhecida (sem internet e sem cache)'; }
}
/** Relatório para quem conserta: versões, aparelho e os últimos erros. Sem dados do progresso. */
async function relatorio() {
  const t = await tamanhoNaNuvem(), local: any = E.medirTamanho(), erros: any[] = errosRegistrados(), est: any = E.obter();
  return [
    `Tatame – relatório (${new Date().toLocaleString('pt-BR')})`, `App: ${await versaoDoApp()} · base: ${base.versao || '?'} · progresso: v${est.versao ?? '?'} (o app grava v${E.VERSAO_ESTADO})`, `Navegador: ${navigator.userAgent}`,
    `Tela: ${innerWidth}x${innerHeight} · tema: ${est.config.tema} · instalado: ${matchMedia('(display-mode: standalone)').matches ? 'sim' : 'não'} · online: ${navigator.onLine ? 'sim' : 'não'}`,
    `Progresso na nuvem: ${t.kb} KB de ${t.limiteKb} KB · neste aparelho: ${local.kb} KB · anos arquivados: ${E.anosArquivados().join(', ') || 'nenhum'}`, `Nuvem: ${S.configurada() ? S.textoSituacao() : 'desligada'}`, `Erros registrados: ${erros.length} (guarda os últimos 30)`,
    ...erros.slice().reverse().flatMap((x) => [`- ${x.em} · ${x.onde || '?'}${x.tela ? ` · ${x.tela}` : ''}${x.vezes ? ` · ${x.vezes} vezes` : ''}: ${x.msg}${x.codigo ? ` [${x.codigo}]` : ''}`, ...(x.pilha ? x.pilha.split('\n').slice(1, 4).map((l: string) => `    ${l.trim()}`) : [])]),
  ].join('\n');
}

const FALTA: Record<string, string> = {
  instalar: 'No iPhone, o aviso só chega com o app na tela de início: toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra por lá.', navegador: 'Este navegador não recebe avisos. Abra o app no celular ou em outro navegador.',
  login: 'Entre com o Google aí em cima para ligar o lembrete.', bloqueado: 'Os avisos estão bloqueados para o Tatame. Libere nas configurações do aparelho e volte aqui.',
};
function Lembrete() {
  const [, refazer] = useReducer((n: number) => n + 1, 0), hora: string | null = L.horario(), falta: any = L.falta(), [nova, setNova] = useState(hora ?? '20:00'), [recado, setRecado] = useState(''), [ocupado, setOcupado] = useState(false);
  if (!L.existe()) return null;
  const fazer = (espera: string, fn: () => Promise<any>) => async () => { setOcupado(true); setRecado(espera); try { setRecado((await fn()) ?? ''); } catch (e) { setRecado((e as Error).message); } setOcupado(false); refazer(); };
  const extras: any = L.extrasLigados(), agenda: any[] = L.agendaDoPrato(), extra = (q: any) => fazer('Salvando…', async () => { await L.definirExtras(JSON.parse(JSON.stringify(q))); return 'Avisos salvos.'; })();
  return <Peca id="avisos" titulo="Avisos no celular"><p className="apoio">Você escolhe quais. O serviço de avisos guarda só a hora e os dias, nunca o que você treinou ou comeu.</p>
    {falta ? <p className="aviso-ajustes m-0">{FALTA[falta]}</p> : <><label className="campo" htmlFor="hora-lembrete">Horário do aviso</label><div className="flex gap-2"><input type="time" id="hora-lembrete" step={300} required value={nova} onChange={(e) => setNova(e.target.value)} className="flex-1" /><Botao tom={hora ? 'contorno' : 'acao'} data-ligar disabled={ocupado} onClick={fazer('Ligando…', async () => { if (!nova) throw Error('Escolha um horário.'); await L.ligar(nova, hora ? L.temSemana() : true); toast(`Lembrete ligado para as ${nova}.`); })}>{hora ? 'Mudar horário' : 'Ligar lembrete'}</Botao></div>
      {hora && <><p className="mt-3"><strong>Ligado para as {hora}</strong> neste aparelho.</p><label className="mb-3 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" data-aviso-semana checked={L.temSemana()} disabled={ocupado} onChange={(e) => { const v = e.target.checked; fazer('Salvando…', async () => { await L.ligar(hora, v); return v ? 'No domingo, o aviso traz o resumo da semana.' : 'O resumo da semana não avisa mais.'; })(); }} />Avisar do resumo da semana aos domingos</label>
        <label className="mb-3 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" data-aviso-dia checked={L.temDia()} disabled={ocupado} onChange={(e) => { const v = e.target.checked; fazer('Salvando…', async () => { await L.ligar(hora, L.temSemana(), !v); return v ? 'O aviso do dia voltou.' : 'O aviso do dia não chega mais. Os outros continuam.'; })(); }} />Avisar quando o dia ainda não contou</label>
        <fieldset className="mb-3 border-t border-costura pt-3" data-extras><legend className="font-bold">Outros avisos</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" data-extra="antes" checked={!!extras.antes} disabled={ocupado || (!agenda.length && !extras.antes)} onChange={(e) => extra({ ...extras, antes: e.target.checked || undefined })} />Comer antes do treino</label><p className="apoio ml-8">{agenda.length ? 'Duas horas e meia antes da aula, nos dias marcados no Prato.' : <>Marque os dias e a hora da aula no <a href="prato/#/plano">Prato</a> para ligar este.</>}</p>
          {([['cozinhar', 'Dia de cozinhar', 'domingo e quarta', '10:00'], ['pesar', 'Pesar', 'toda segunda', '07:00']] as const).map(([k, nome, quando, comum]) => <div key={k} className="flex flex-wrap items-center gap-x-3"><label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3"><input type="checkbox" data-extra={k} checked={!!extras[k]} disabled={ocupado} onChange={(e) => extra({ ...extras, [k]: e.target.checked ? comum : undefined })} /><span>{nome} <span className="apoio">{quando}</span></span></label>{extras[k] && <input type="time" step={300} aria-label={`Hora do aviso de ${nome.toLowerCase()}`} className="!w-32" defaultValue={extras[k]} disabled={ocupado} onBlur={(e) => { if (e.target.value && e.target.value !== extras[k]) extra({ ...extras, [k]: e.target.value }); }} />}</div>)}</fieldset><div className="grid grid-cols-2 gap-2"><Botao tom="leve" disabled={ocupado} onClick={fazer('Enviando…', async () => { const r: any = await L.testar(); return r.ok ? 'Enviado. O aviso deve aparecer em alguns segundos.' : 'O aparelho não aceitou o aviso. Desligue e ligue de novo.'; })}>Testar aviso</Botao><Botao tom="leve" disabled={ocupado} onClick={fazer('Desligando…', async () => { await L.desligar(); toast('Lembrete desligado neste aparelho.'); })}>Desligar</Botao></div></>}</>}
    <p className="apoio mt-2 mb-0" role="status">{recado}</p></Peca>;
}

/** Segunda cópia do progresso, no servidor do Tatame. Fica calada até ter o que dizer. */
function CopiaNoServidor() {
  const [s, setS] = useState<any>(Servidor.obterSituacao);
  useEffect(() => Servidor.aoMudarSituacao(setS) as () => void, []);
  const texto = Servidor.textoServidor(s);
  return texto ? <p className="apoio" data-servidor={s.estado}>{texto}</p> : null;
}

function Conta() {
  const { ligada, usuario, situacao } = useConta(), [entrando, setEntrando] = useState(false);
  void situacao;
  if (!ligada) return <Peca id="conta" titulo="Conta e nuvem"><p className="m-0">O login ainda não está ligado. Até lá o progresso fica só neste navegador.</p></Peca>;
  const sair = async () => {
    const tinha = L.horario(); // o aviso do dia depende da conta: sem ela, ele tocaria mesmo com a meta feita
    if (tinha) await L.desligar().catch(() => {});
    await S.sair();
    toast(`Você saiu. O progresso continua salvo neste aparelho e na nuvem.${tinha ? ' O lembrete deste aparelho foi desligado.' : ''}`);
  };
  return <Peca id="conta" titulo="Conta e nuvem">{usuario ? <><p>Conectado como <strong>{usuario.nome ?? usuario.email}</strong>{usuario.email && usuario.nome && <span className="apoio"> ({usuario.email})</span>}.</p><p className="apoio" data-sync-texto>{S.textoSituacao()}</p><CopiaNoServidor /><div className="grid grid-cols-2 gap-2"><Botao tom="leve" data-sync-agora onClick={async () => { await S.sincronizar(); Servidor.sincronizar(); toast(S.textoSituacao()); }}>Salvar agora</Botao><Botao tom="leve" data-sair onClick={sair}>Sair desta conta</Botao></div></>
    : <><p className="apoio">Entre com a sua conta Google em cada aparelho e todo o progresso fica salvo na nuvem e aparece em todos. O que já está neste aparelho é juntado ao da nuvem no primeiro login, sem perder nada.</p><Botao largo data-entrar disabled={entrando} onClick={async () => { setEntrando(true); await entrarComGoogle(); setEntrando(false); }}>{entrando ? 'Entrando…' : 'Entrar com Google'}</Botao></>}</Peca>;
}

function Copia() {
  const { usuario } = useConta(), desf: any = E.importacaoDesfazivel(), anos = E.anosArquivados(), [t, setT] = useState<any>(() => E.medirTamanho()), [versao, setVersao] = useState('…'), [salvando, setSalvando] = useState(false), nErros = errosRegistrados().length;
  useEffect(() => { let vivo = true; tamanhoNaNuvem().then((x) => vivo && setT(x)).catch((e) => registrarErro(e, 'medir tamanho')); versaoDoApp().then((v) => vivo && setVersao(v)); return () => { vivo = false; }; }, []);
  const depois = (msg: string) => { aplicarTema(E.obter().config.tema); toast(msg); };
  const importar = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f || !confirm(`Importar volta o progresso ao ponto deste backup${usuario ? ', neste aparelho e na nuvem' : ''}. O que foi registrado depois dele deixa de existir. Dá para desfazer por 7 dias. Continuar?`)) return;
    try { E.importar(await f.text()); depois('Backup importado. Para voltar, use "Desfazer importação".'); } catch (err) { const m = (err as Error).message; if (!/backup|espaço|versão/.test(m)) registrarErro(err, 'importar backup'); toast(`Não foi possível importar: ${m}`); }
  };
  // Anos arquivados em outro aparelho: traz o detalhe da nuvem para o backup levar tudo.
  const exportar = async () => { setSalvando(true); try { const faltam: string[] = await S.baixarArquivos(); baixarArquivo(`tatame-backup-${hoje()}.json`, E.exportar()); if (faltam.length) toast(`Backup salvo sem o detalhe das análises de ${faltam.join(', ')} (só o resumo). Entre na conta com internet e exporte de novo.`); } finally { setSalvando(false); } };
  const copiar = async () => { const texto = await relatorio(); try { await navigator.clipboard.writeText(texto); toast('Relatório copiado. Cole na conversa com quem cuida do app.'); } catch (err) { registrarErro(err, 'copiar relatório'); baixarArquivo(`tatame-relatorio-${hoje()}.txt`, texto, 'text/plain'); toast('Não deu para copiar; o relatório foi baixado como arquivo.'); } };
  return <>
    <Peca titulo="Backup"><p className="apoio">{usuario ? 'Com o login, o progresso fica neste aparelho e na nuvem. O backup é uma cópia extra.' : 'Sem login, o progresso fica só neste navegador. Exporte um backup de vez em quando.'}</p><p className="apoio"><strong>Importar volta o progresso ao ponto do backup.</strong> Ele substitui o que está neste aparelho{usuario && ', na nuvem e nos outros aparelhos conectados (quando sincronizarem)'}, sem juntar. Antes de importar, o app guarda uma cópia do progresso atual, e “Desfazer importação” fica aqui por 7 dias.</p>
      <div className="grid grid-cols-2 gap-2"><Botao tom="leve" data-exportar disabled={salvando} onClick={exportar}>Exportar backup</Botao><label className="botao discreto">Importar backup<input id="arquivo-backup" type="file" accept="application/json,.json" className="visual-oculto" onChange={importar} /></label></div><p className="apoio mt-3 mb-0"><a href="/jornada/#/copia">Cópia do Tatame, do Prato e das fotos em um arquivo só</a></p>
      {desf && <div className="aviso-ajustes mt-3"><p>Backup importado em {dataCurta(diaDe(desf.em))} às {horaCurta(desf.em)}. Desfazer volta ao progresso de antes{usuario && ', também na nuvem'} (até {dataCurta(diaDe(new Date(desf.em).getTime() + E.DIAS_DESFAZER * 86400000))}).</p><Botao tom="leve" largo data-desfazer onClick={() => { if (!confirm(`Voltar ao progresso de antes da importação${usuario ? ', neste aparelho e na nuvem' : ''}? O que foi registrado depois da importação deixa de existir.`)) return; try { E.desfazerImportacao(); depois('Importação desfeita.'); } catch (err) { toast((err as Error).message); } }}>Desfazer importação</Botao></div>}</Peca>
    <Peca titulo="Espaço e versão"><p className="apoio mb-1">{t.kb.toLocaleString('pt-BR')} KB na nuvem de {t.limiteKb.toLocaleString('pt-BR')} KB ({pct(t.fracao)}), o limite de cada aluno.</p><Barra parte={Math.max(0.01, t.fracao)} cheia={t.aviso} />{t.aviso && <p className="aviso-ajustes mt-2"><strong>Passou de 70% do limite.</strong> Exporte um backup. As análises de cada ano vão para o arquivo anual em 1º de abril do ano seguinte e liberam espaço; se chegar a 100%, a nuvem para de receber as mudanças (este aparelho continua salvando).</p>}
      <p className="apoio mt-2">{anos.length ? `Anos arquivados: ${anos.join(', ')}. Aqui fica o resumo; cada análise fica no arquivo anual e vai junto no backup.` : 'As análises de cada ano vão para o arquivo anual em 1º de abril do ano seguinte; aqui fica só o resumo.'}</p>
      <p className="apoio" data-versoes>App {versao} · base {base.versao || '?'} · progresso v{(E.obter() as any).versao ?? E.VERSAO_ESTADO} · {nErros === 1 ? '1 erro registrado' : `${nErros} erros registrados`}</p><p className="apoio">Se algo der errado, copie o relatório e cole na conversa com quem cuida do app. Ele leva as versões e os últimos erros deste aparelho, nada do seu progresso, e não é enviado sozinho.</p><Botao tom="leve" largo data-relatorio onClick={copiar}>Copiar relatório</Botao></Peca></>;
}

const METAS: [string, string, string, number, number][] = [['metaTreinos', 'Treinos por semana', 'treinos', 1, 7], ['metaEstudos', 'Dias de estudo por semana', 'dias de estudo', 1, 7], ['metaMobilidade', 'Mobilidade por semana (0 desliga)', 'sessões de mobilidade', 0, 3]];
export function Ajustes() {
  const estado: any = E.obter(), { perfil, config } = estado, mod: any = E.resumoModalidades(), opcoes = (campo: string, l: any) => <div className="chips">{Object.entries(l).map(([v, r]) => <Chip key={v} data-perfil={campo} data-v={v} marcado={perfil[campo] === v} onClick={() => E.definirPerfil({ [campo]: perfil[campo] === v ? '' : v })}>{r as string}</Chip>)}</div>;
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start"><div className="grid gap-4">
      <Peca titulo="Metas da semana">{METAS.map(([campo, nome, un, min, max]) => { const mudar = (d: number) => E.definirConfig({ [campo]: Math.max(min, Math.min(max, config[campo] + d)) }); return <div key={campo} role="group" aria-label={nome} className="flex items-center gap-2 border-t border-costura py-3 first-of-type:border-0"><span className="flex-1 leading-tight font-semibold">{nome}</span><button type="button" className="icone-botao" data-meta={campo} data-d="-1" aria-label={`Menos ${un}`} onClick={() => mudar(-1)}>−</button><span className="digito w-9 pt-1 text-center text-4xl" aria-live="polite">{config[campo]}</span><button type="button" className="icone-botao" data-meta={campo} data-d="1" aria-label={`Mais ${un}`} onClick={() => mudar(1)}>+</button></div>; })}</Peca>
      <Peca titulo="Perfil de jogo"><p className="apoio m-0">A faixa pinta a sua meta do dia em Hoje. Toque de novo para desmarcar.</p><fieldset><legend>Faixa</legend>{opcoes('faixa', E.FAIXAS)}</fieldset><fieldset><legend>Estilo declarado</legend>{opcoes('estilo', E.ESTILOS)}</fieldset><fieldset><legend>Guardas preferidas <span className="sutil font-normal">(uma ou mais)</span></legend><div className="chips">{(E.guardasDaBase() as string[]).map((g) => <Chip key={g} data-guarda={g} marcado={perfil.guardas.includes(g)} onClick={() => E.definirPerfil({ guardas: perfil.guardas.includes(g) ? perfil.guardas.filter((x: string) => x !== g) : [...perfil.guardas, g] })}>{g}</Chip>)}</div></fieldset></Peca>
      <Peca titulo="Tema"><div className="grid grid-cols-3 gap-1">{[['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([v, r]) => <Chip key={v} data-tema={v} marcado={config.tema === v} className={cx('justify-center !px-1 max-[359px]:text-sm')} onClick={() => { E.definirConfig({ tema: v }); aplicarTema(v); }}>{r}</Chip>)}</div></Peca>
      <Peca titulo="Trechos marcados"><p className="apoio">{E.totalTrechos() ? `${E.totalTrechos()} ${E.totalTrechos() === 1 ? 'trecho marcado' : 'trechos marcados'} no player.` : 'Nenhum trecho marcado ainda: na página da técnica, toque em “Marcar trecho” embaixo do vídeo.'} O arquivo leva os trechos para a base de técnicas, que é pública. Suas notas não vão junto.</p><Botao tom="leve" largo data-exportar-trechos onClick={() => { if (E.totalTrechos()) baixarArquivo(`tatame-trechos-${hoje()}.json`, E.exportarTrechos()); else toast('Nenhum trecho marcado ainda.'); }}>Exportar trechos marcados</Botao></Peca></div>
      <div className="grid gap-4"><Conta /><Lembrete /><AjustesDosAgentes /><Copia /></div>
      <p className="apoio m-0 lg:col-span-2">Biblioteca com {base.guias.length} guias e {base.tecnicas.length} técnicas com quiz ({E.prontidaoExame().total} do exame, {base.fases.filter((f: any) => f.id !== 'exame').map((f: any) => `${tecnicasDaFase(f.id).length} de ${f.nome}`).join(', ')}; {mod.tecnicas.gi.total} dependem do kimono, {mod.tecnicas.nogi.total} são de sem kimono e {mod.tecnicas.ambos.total} servem para os dois), versão {base.versao}. Vídeos tocam dentro do app pelo player do YouTube.</p></div>
  );
}
