// Perfil: seus dados, objetivo, saúde, o que evita, conta, backup e privacidade.
import * as E from '../nucleo/estado.js';
import * as N from '../nucleo/nuvem.js';
import { hoje } from '../../../js/nucleo/datas.js';
import { baixar, confirmar, esc, ICONES, lerNumero, n0, n1, toast } from '../nucleo/ui.js';
import { idade, ROTINAS } from '../regras/corpo.js';
import { CONDICOES, OBJETIVOS, RITMOS } from '../regras/plano.js';
import { EVITAR } from '../regras/cardapio.js';
import { folhaCadastro, refazerIndice } from './comida.js';
import { limparConversa } from './conversa.js';

const radio = (nome, titulo, ops, sel, lado) => `<fieldset><legend>${titulo}</legend><div class="${lado ? 'segmento' : 'chips'}">${ops.map(([v, t]) => `<label class="chip opcao"><input type="radio" name="${nome}" value="${v}"${String(v) === String(sel) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
const varios = (nome, titulo, ops, sel) => `<fieldset><legend>${titulo}</legend><div class="chips">${ops.map(([v, t]) => `<label class="chip opcao"><input type="checkbox" name="${nome}" value="${v}"${sel.includes(v) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;

/** Uma parte do formulário, que se abre com um toque e mostra o resumo quando está fechada. */
const parte = (titulo, resumo, html, aberta) => `<details class="cartao" ${aberta ? 'open' : ''}><summary>${titulo}<span class="apoio">${esc(resumo)}</span></summary>${html}</details>`;

export function desenhar(el) {
  const p = E.obter().perfil, peso = E.ultima('peso')?.peso, u = N.usuarioAtual(), novo = !p.objetivo, meus = E.lista('alimentos'), prontas = E.lista('prontas');
  const ultimo = (k) => { const v = E.ultima(k)?.[k]; return v ? n1(v) : ''; };
  const campo = (id, nome, tipo, valor, extra = '') => `<div><label class="campo" for="${id}">${nome}</label><input id="${id}" name="${id}" type="${tipo}" value="${esc(valor)}" ${extra}></div>`;
  el.innerHTML = `<h2 class="titulo-tela" tabindex="-1">Perfil</h2><div class="colunas"><div><form data-perfil novalidate>
      ${parte('Você', p.sexo ? [idade(p.nascimento, hoje()) && `${idade(p.nascimento, hoje())} anos`, p.altura && `${p.altura} cm`, peso && `${n1(peso)} kg`].filter(Boolean).join(', ') : '', `${radio('sexo', 'Sexo biológico (muda a conta do gasto)', [['h', 'Homem'], ['m', 'Mulher']], p.sexo, true)}
        <div class="grade-2">${campo('nascimento', 'Nascimento', 'date', p.nascimento, `max="${hoje()}"`)}${campo('altura', 'Altura (cm)', 'text', p.altura || '', 'inputmode="numeric" placeholder="175"')}${campo('peso', 'Peso (kg)', 'text', peso ? n1(peso) : '', 'inputmode="decimal" placeholder="80,5"')}${campo('metaPeso', 'Meta (kg)', 'text', p.metaPeso ? n1(p.metaPeso) : '', 'inputmode="decimal" placeholder="opcional"')}</div>`, novo)}
      ${parte('Fita métrica', ultimo('cintura') ? `cintura ${ultimo('cintura')}, pescoço ${ultimo('pescoco')}` : 'falta medir', `<p class="apoio">Mostra quanto do seu peso é músculo. As metas usam isso, e não só o peso.</p><div class="grade-2">${campo('cintura', 'Cintura (cm)', 'text', ultimo('cintura'), 'inputmode="decimal" placeholder="no umbigo"')}${campo('pescoco', 'Pescoço (cm)', 'text', ultimo('pescoco'), 'inputmode="decimal"')}${campo('quadril', 'Quadril, só mulher', 'text', ultimo('quadril'), 'inputmode="decimal"')}</div>`, novo || !ultimo('cintura'))}
      ${parte('Objetivo', OBJETIVOS[p.objetivo] ?? '', `${radio('objetivo', 'O que você quer', Object.entries(OBJETIVOS), p.objetivo)}${radio('ritmo', 'Ritmo para perder gordura, em parte do peso por semana', Object.entries(RITMOS).map(([k, [n, v]]) => [k, `${n} ${(v * 100).toLocaleString('pt-BR')}%`]), p.ritmo, true)}`, novo)}
      ${parte('Rotina e treino', p.sexo ? `${p.treinosSemana} treinos por semana` : '', `${radio('rotina', 'Fora do treino, seu dia é', Object.entries(ROTINAS).map(([k, [n]]) => [k, n]), p.rotina)}
        <div class="grade-2">${campo('treinosSemana', 'Treinos por semana', 'number', p.treinosSemana, 'min="0" max="14" inputmode="numeric"')}${campo('minutosTreino', 'Minutos cada', 'number', p.minutosTreino, 'min="0" max="240" step="15" inputmode="numeric"')}</div>${radio('refeicoesDia', 'Refeições no cardápio', [[3, '3'], [4, '4'], [5, '5']], p.refeicoesDia, true)}`, novo)}
      ${parte('O que você não come', p.evitar.length ? `${p.evitar.length} ${p.evitar.length === 1 ? 'marcado' : 'marcados'}` : 'nada marcado', varios('evitar', 'Fica fora do cardápio', Object.entries(EVITAR), p.evitar), false)}
      ${parte('Saúde', p.condicoes.length ? `${p.condicoes.length} ${p.condicoes.length === 1 ? 'marcada' : 'marcadas'}` : 'nada marcado', `${varios('condicoes', 'Marque se tiver', Object.entries(CONDICOES), p.condicoes)}<p class="apoio mt-3">Com qualquer um destes, o app só registra e não monta dieta. É para a sua segurança.</p>`, novo)}
      ${p.gastoMedido ? `<p class="aviso-caixa"><span>As metas usam o gasto medido em você: ${n0(p.gastoMedido)} kcal.</span><button type="button" class="botao texto" data-formula>Voltar para a fórmula</button></p>` : ''}<button class="botao largo alto salvar-perfil">Salvar e ver o plano</button></form></div>
    <div><section class="cartao"><h3>Conta</h3><p role="status">${esc(N.textoSituacao())}</p>${u ? `<p class="apoio">${esc(u.nome ?? u.email ?? '')}</p><div class="linha"><button type="button" class="botao secundario" data-sincronizar>Sincronizar agora</button><button type="button" class="botao texto" data-sair>Sair</button></div>` : '<button type="button" class="botao" data-entrar>Entrar com Google</button><p class="apoio">É a mesma conta do Tatame.</p>'}</section>
      <section class="cartao"><h3>Backup</h3><p class="apoio">Um arquivo com perfil, diário, medidas e alimentos seus. As fotos não entram.</p><div class="linha"><button type="button" class="botao secundario" data-exportar>Baixar backup</button><button type="button" class="botao texto" data-importar>Trazer backup</button></div></section>
      <details class="cartao"><summary>Seus alimentos e refeições (${meus.length + prontas.length})</summary>${meus.length + prontas.length ? `<ul class="lista">${meus.map((m) => `<li class="linha sem-quebra item-plano"><button type="button" class="item" data-meu="${esc(m.id)}"><span class="corpo"><span class="nome">${esc(m.nome)}</span><br><span class="meta">${n0(m.kcal)} kcal em 100 g</span></span></button><button type="button" class="icone-botao" data-tirar="alimentos.${esc(m.id)}" aria-label="Apagar ${esc(m.nome)}">${ICONES.lixo}</button></li>`).join('')}${prontas.map((m) => `<li class="linha sem-quebra item-plano"><span class="corpo"><span class="nome">${esc(m.nome)}</span><br><span class="meta">Refeição pronta · ${n0(E.somar(m.itens).kcal)} kcal</span></span><button type="button" class="icone-botao" data-tirar="prontas.${esc(m.id)}" aria-label="Apagar ${esc(m.nome)}">${ICONES.lixo}</button></li>`).join('')}</ul>` : '<p class="vazio">Nada cadastrado.</p>'}<button type="button" class="botao texto" data-novo>Cadastrar alimento</button></details>
      <details class="cartao"><summary>Seus dados</summary><ul class="dicas"><li>Diário, medidas e perfil ficam neste aparelho e, com login, na sua conta. Só você lê.</li><li>Fotos do corpo ficam só neste aparelho.</li><li>Foto de comida, de rótulo ou do corpo só sai daqui quando você pede uma leitura. Vai para a IA da Cloudflare, que diz não guardar nem usar para treinar.</li><li>A busca de produto manda só o código ou o nome digitado.</li></ul><button type="button" class="botao texto" data-limpar>Apagar a conversa deste aparelho</button></details>
      <a class="entrada" href="#/fontes"><span class="marca-ic">${ICONES.plano}</span><span><strong>Fontes</strong><span class="desc">Os estudos por trás de cada número.</span></span>${ICONES.seta}</a></div></div>`;
  const de = (q, f) => el.querySelectorAll(q).forEach((b) => { b.onclick = () => f(b); });
  el.querySelector('[data-perfil]').onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target), altura = lerNumero(d.get('altura')), alturaCm = altura > 0 && altura < 3 ? altura * 100 : altura, ps = lerNumero(d.get('peso'));
    const erro = !d.get('sexo') ? 'Escolha o sexo biológico.' : !d.get('nascimento') || d.get('nascimento') > hoje() || d.get('nascimento') < '1915-01-01' ? 'Confira a data de nascimento.' : alturaCm < 120 || alturaCm > 230 ? 'Confira a altura, em centímetros.' : ps < 30 || ps > 300 ? 'Confira o peso.' : !d.get('objetivo') ? 'Escolha o objetivo.' : '';
    if (erro) { toast(erro); const alvo = /sexo/.test(erro) ? 'sexo' : /nascimento/.test(erro) ? 'nascimento' : /altura/.test(erro) ? 'altura' : /objetivo/.test(erro) ? 'objetivo' : 'peso', c = e.target.querySelector(`[name=${alvo}]`); c.closest('details').open = true; c.focus(); return; }
    const LIM = { cintura: [45, 200], pescoco: [25, 70], quadril: [60, 200] }, fita = Object.fromEntries(Object.keys(LIM).map((k) => [k, lerNumero(d.get(k))]).filter(([, v]) => v > 0)), torta = Object.entries(fita).find(([k, v]) => v < LIM[k][0] || v > LIM[k][1]);
    if (torta) { toast(`Confira a medida de ${{ cintura: 'cintura', pescoco: 'pescoço', quadril: 'quadril' }[torta[0]]}, em centímetros.`); return; }
    // Uma medida nova leva a fita inteira para hoje: a conta precisa de cintura e pescoço do mesmo dia.
    const mudou = Object.entries(fita).some(([k, v]) => n1(v) !== ultimo(k));
    if (n1(ps) !== n1(peso) || mudou) E.medir(hoje(), { peso: ps, ...(mudou ? fita : {}) });
    const salvo = E.definirPerfil({ sexo: d.get('sexo'), nascimento: d.get('nascimento'), altura: Math.round(alturaCm), metaPeso: lerNumero(d.get('metaPeso')), objetivo: d.get('objetivo'), ritmo: d.get('ritmo') ?? 'normal', rotina: d.get('rotina') ?? 'sentado', treinosSemana: Math.min(14, lerNumero(d.get('treinosSemana'))), minutosTreino: Math.min(240, lerNumero(d.get('minutosTreino'))), refeicoesDia: +d.get('refeicoesDia') || 4, evitar: d.getAll('evitar'), condicoes: d.getAll('condicoes') });
    if (!salvo) toast('Sem espaço neste aparelho para salvar.');
    location.hash = '#/plano';
  };
  de('[data-formula]', () => { E.definirPerfil({ gastoMedido: 0 }); toast('Metas de volta para a fórmula.'); });
  de('[data-entrar]', async () => { try { await N.entrar(); } catch (e) { toast(e.message); } });
  de('[data-sair]', () => N.sair());
  de('[data-sincronizar]', () => N.sincronizar());
  de('[data-exportar]', () => baixar(`prato-${hoje()}.json`, E.exportar()));
  de('[data-importar]', () => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' }); i.onchange = async () => { if (!i.files[0]) return; try { E.importar(await i.files[0].text()); toast('Backup juntado ao que já estava aqui.'); } catch (e) { toast(e.message); } }; i.click(); });
  de('[data-novo]', () => folhaCadastro({}, () => toast('Alimento salvo.')));
  de('[data-meu]', (b) => { const m = meus.find((x) => x.id === b.dataset.meu); folhaCadastro({ ...m, ...Object.fromEntries(['kcal', 'p', 'c', 'g', 'fibra'].map((k) => [k, m[k] * m.porcao / 100])) }, () => toast('Alimento salvo. O que já está no diário não muda.')); });
  de('[data-tirar]', async (b) => { const [c, ...id] = b.dataset.tirar.split('.'); if (await confirmar('Apagar?', 'O que já entrou no diário continua lá.', 'Apagar')) { E.excluir(c, id.join('.')); refazerIndice(); } });
  de('[data-limpar]', () => { limparConversa(); toast('Conversa apagada. O diário continua igual.'); });
}
