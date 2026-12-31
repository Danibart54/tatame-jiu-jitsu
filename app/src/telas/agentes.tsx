// Agentes: a sugestão em Hoje, com aceitar e dispensar, e a chave em Ajustes.
import * as A from '@tatame/nucleo/agentes.js';
import { registrarErro } from '@tatame/nucleo/armazenamento.js';
import { tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje, paraChave } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { temaDe } from '@tatame/regras/ciclo.js';
import { useEffect, useState } from 'react';
import { entrarComGoogle, useConta } from '../casca/Casca';
import { irPara } from '../base/rota';
import { Botao, Peca } from '../pecas/pecas';

const NOMES: Record<string, string> = { 'analista-jogo': 'Analista de jogo', 'analista-derrotas': 'Analista de derrotas', estrategista: 'Estrategista', personalizador: 'Personalizador', 'preparador-competicao': 'Preparador' };
const useAgentes = () => { const [, refazer] = useState(0); useEffect(() => A.aoMudarAgentes(() => refazer((n) => n + 1)) as () => void, []); };

export function SugestaoDoTime() {
  useAgentes(); useConta();
  const s: any = A.sugestaoDaVez();
  if (!s) return null;
  const aceitar = () => {
    A.decidir(s.id, 'accepted');
    if (s.kind === 'tecnica') { E.definirPlano(hoje(), { tecnicaId: s.target }); toast('Virou o plano de hoje. Para mudar, toque em Trocar.'); }
    else if (s.kind === 'ciclo') irPara(`#/ciclo/${s.target}`);
    else toast('Combinado. Repare nisso no próximo rola.');
  };
  const efeito = s.kind === 'tecnica' ? `Aceitar põe “${tecnica(s.target).nome}” no plano de hoje${(E.plano(hoje()) as any)?.tecnicaId ? ', no lugar da técnica atual' : ''}.` : s.kind === 'ciclo' ? `Aceitar abre o ciclo de ${(temaDe(s.target) as any).nome.toLowerCase()}, e você confirma lá.` : 'Aceitar não muda nada no app: é só um ponto para reparar.';
  return <section aria-labelledby="t-time" data-sugestao={s.kind} className="rounded-peca bg-placa p-4 text-white [--foco:#FFC72E] lg:col-span-6"><p className="m-0 text-sm">Sugestão do {NOMES[s.agent] ?? 'time'}, um agente de IA</p><h3 id="t-time" className="my-1 text-xl leading-tight">{s.title}</h3><p className="mb-1">{s.reason}</p><p className="mb-3 text-sm">{efeito}</p>
    <div className="flex flex-wrap gap-2"><Botao tom="sol" data-aceitar-sugestao onClick={aceitar}>Aceitar</Botao><Botao tom="texto" data-dispensar-sugestao onClick={() => { A.decidir(s.id, 'dismissed'); toast('Dispensada. Ela não volta por 30 dias.'); }}>Dispensar</Botao></div></section>;
}

export function AjustesDosAgentes() {
  useAgentes();
  const { usuario } = useConta(), [s, setS] = useState<any>(null), [chave, setChave] = useState(''), [ocupado, setOcupado] = useState(false), [falhou, setFalhou] = useState(false), pode = A.disponivel();
  // O servidor pode levar um minuto para acordar: a tela não espera por ele.
  const conferir = () => { setFalhou(false); A.situacaoDosAgentes().then(setS).catch(() => setFalhou(true)); };
  useEffect(() => { setS(null); setChave(''); if (pode) conferir(); }, [usuario?.uid, pode]);
  // Sem a conta o cartão explica o que falta, em vez de sumir.
  if (!pode) return A.existe() ? <Peca titulo="Agentes" id="agentes"><p data-agentes="sem-conta">Para criar a chave dos agentes, entre primeiro com a sua conta Google neste aparelho.</p><Botao tom="leve" data-entrar-agentes disabled={ocupado} onClick={async () => { setOcupado(true); try { await entrarComGoogle(); } finally { setOcupado(false); } }}>Entrar com Google</Botao></Peca> : null;
  const fazer = async (f: () => Promise<any>, ok: string) => { setOcupado(true); try { await f(); toast(ok); } catch (e) { registrarErro(e, 'agentes'); toast('O servidor não respondeu. Tente de novo em um minuto.'); } finally { setOcupado(false); conferir(); } };
  const criar = () => { if (s?.on && !confirm('Criar outra chave desliga a atual. Continuar?')) return; fazer(async () => setChave(await A.criarChave()), 'Chave criada. Copie agora: ela não aparece de novo.'); };
  const copiar = async () => { try { await navigator.clipboard.writeText(chave); toast('Chave copiada.'); } catch { toast('Não deu para copiar. Segure o dedo sobre a chave.'); } };
  return <Peca titulo="Agentes" id="agentes"><p className="apoio">Com uma chave sua, os agentes leem um resumo do Tatame e deixam sugestões em Hoje. Você aceita ou dispensa.</p>
    <p className="apoio"><strong>Vai:</strong> quantos treinos, acertos no quiz, golpes, lugares do rola e quantos dias faltam para o exame. <strong>Não vai:</strong> caderno, dúvidas, dor, sono, nomes, datas nem nada do Prato.</p>
    <p role="status" data-agentes={s ? (s.on ? 'ligado' : 'desligado') : 'esperando'}>{falhou ? 'O servidor não respondeu.' : !s ? 'Consultando o servidor…' : !s.on ? 'Desligado.' : s.lastUsedAt ? `Ligado. Lido pela última vez em ${dataCurta(paraChave(new Date(s.lastUsedAt)))}.` : 'Ligado. Ainda não foi lido.'}</p>
    {chave && <div className="aviso-ajustes mb-3"><p><strong>Sua chave</strong> aparece só agora. Guarde na tela de credenciais do ambiente dos agentes, nunca em uma conversa.</p><code data-chave className="mb-2 block text-sm [overflow-wrap:anywhere] select-all">{chave}</code><Botao tom="leve" onClick={copiar}>Copiar a chave</Botao></div>}
    <div className="flex flex-wrap gap-2">{falhou ? <Botao tom="leve" onClick={conferir}>Tentar de novo</Botao> : <Botao tom="leve" data-criar-chave disabled={ocupado || !s} onClick={criar}>{s?.on ? 'Criar outra chave' : 'Ligar e criar a chave'}</Botao>}{s?.on && <Botao tom="texto" data-desligar-agentes disabled={ocupado} onClick={() => fazer(async () => { await A.desligar(); setChave(''); }, 'Agentes desligados. A chave não abre mais nada.')}>Desligar</Botao>}</div></Peca>;
}
