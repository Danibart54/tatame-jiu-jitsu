import { editarMissoes } from './missoes.js';
﻿// Registro de treino em ~30 segundos: quase tudo por toques.
import { editarRolas } from './rolas.js';
import { normalizarRolas } from '../regras/rolas.js';
import { base, guiasDefesa, tecnica } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { abrirFolha, fecharFolha, esc, escolherTecnica, toast, ICONES } from '../nucleo/ui.js';
import { dataLonga, dataCurta, hoje } from '../nucleo/datas.js';
import { regraAceita } from './regra.js';
import { CUMPRIU, normalizarRegra, regra } from '../jogos/regra-do-dia.js';
import { MAX_TEXTO } from '../regras/caderno.js';
import { mostrarBalanco } from './balanco.js';
import { aoMudarSituacao } from '../nucleo/sincronizacao.js';
import { escopoRascunho, novaChave, guardarRascunho, apagarRascunho, rascunhoDoTreino, rascunhoNovo } from '../regras/rascunho-treino.js';
// Ao trocar de conta, remova a folha antes que dados do perfil anterior
// possam ser vistos ou gravados pelo novo usuário.
let escopoAtivo = escopoRascunho();
aoMudarSituacao(() => {
  const agora = escopoRascunho();
  if (escopoAtivo === agora) return;
  escopoAtivo = agora;
  const folha = document.getElementById('folha');
  if (folha?.open && folha.querySelector('[data-form-treino], [data-balanco-treino], [data-form-caderno]')) fecharFolha();
});
const nomesGuias = (id) => guiasDefesa(id).map((g) => g.nome).join(', ');

const OPCOES = {
  tipos: [['aula', 'Aula'], ['rola', 'Rola'], ['drill', 'Drill']],
  kimono: [['gi', 'Com kimono'], ['nogi', 'Sem kimono']],
  intensidade: [['leve', 'Leve'], ['media', 'Média'], ['forte', 'Forte']],
  duracaoMin: [['45', '45 min'], ['60', '1 h'], ['90', '1h30'], ['120', '2 h']],
  dor: [['nao', 'Sem dor'], ['sim', 'Com dor/lesão']],
  // "Testou a técnica?" preenche plano.tentou e plano.funcionou (ver E.TESTOU).
  testou: [['saiu', 'Saiu'], ['quase', 'Quase'], ['nao', 'Não tentei']],
};
const MULTIPLOS = new Set(['tipos']); // grupos em que dá para marcar mais de uma opção

const grupo = (campo, legenda, valor, dica = '') => `
  <fieldset><legend>${legenda}${dica ? ` <span class="sutil pequeno dica-legenda">${dica}</span>` : ''}</legend><div class="chips" data-campo="${campo}">
    ${OPCOES[campo].map(([v, r]) => `<button type="button" class="chip" data-valor="${v}" aria-pressed="${MULTIPLOS.has(campo) ? valor.includes(v) : String(valor) === v}">${r}</button>`).join('')}
  </div></fieldset>`;

const chipsTecnicas = (ids, atributo, rotuloAdd) => ids.map((id) => `<button type="button" class="chip" data-${atributo}="${id}" aria-label="Remover ${esc(tecnica(id)?.nome ?? id)}">${esc(tecnica(id)?.nome ?? id)} ✕</button>`).join('')
  + `<button type="button" class="chip tecnica" data-add-${atributo}>${rotuloAdd}</button>`;

const placarVazio = () => ({ inicio: '', eu: [], sofri: [] });
const LADOS = { eu: 'Eu consegui', sofri: 'Fizeram comigo' };

/** Resumo curto do placar ("por baixo · 3 a 1"), usado no título recolhido e no calendário. */
export function resumoPlacar(p) {
  if (!p) return '';
  const partes = [];
  if (p.inicio) partes.push(`começou ${E.INICIOS_ROLA[p.inicio]}`);
  if (p.eu.length || p.sofri.length) partes.push(`${p.eu.length} a ${p.sofri.length}`);
  return partes.join(' · ');
}

/** Lista "Raspei 2 (Raspagem de gancho), Finalizei 1" de um lado do placar. */
export function ladoPlacarTexto(lista, lado) {
  const grupos = new Map();
  for (const x of lista) {
    const g = grupos.get(x.resultado) ?? { n: 0, tecs: [] };
    g.n++;
    if (x.tecnicaId && tecnica(x.tecnicaId)) g.tecs.push(tecnica(x.tecnicaId).nome + (x.posicao ? ' · ' + x.posicao : ''));
    else if (x.posicao) g.tecs.push(x.posicao);
    grupos.set(x.resultado, g);
  }
  return [...grupos].map(([r, g]) => `${E.RESULTADOS_ROLA[r][lado]} ${g.n}${g.tecs.length ? ` (${[...new Set(g.tecs)].join(', ')})` : ''}`).join(', ');
}

/** Treinos antigos (Tentei / Funcionou) aparecem na pergunta nova "Testou a técnica?". */
function testouDe(plano) {
  if (!plano) return '';
  if (plano.testou) return plano.testou;
  if (plano.tentou === 'nao') return 'nao';
  if (plano.tentou === 'sim') return plano.funcionou === 'sim' ? 'saiu' : plano.funcionou ? 'quase' : '';
  return '';
}

const planoDoDia = (data) => { const id = E.plano(data)?.tecnicaId; return id ? { tecnicaId: id, testou: '', tentou: '', funcionou: '' } : null; };
const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Abre o formulário (novo ou edição).
 * opcoes.tecnicaId: técnica que já vem marcada em "Posições do dia" (ex.: vindo do modo tatame).
 * Cada mudança fica num rascunho deste aparelho: fechar sem querer não perde nada, e abrir de novo continua.
 * opcoes.sessao: uso interno, quando o próprio formulário se reabre (ex.: depois de escolher uma técnica).
 * aoSalvar(data): recebe o dia do treino salvo, ou nada quando a folha fechou com rascunho.
 */
export function abrirTreino(data, existente, aoSalvar, opcoes = {}) {
  if (opcoes.sessao && opcoes.sessao.escopo !== escopoRascunho()) return;
  const plano = planoDoDia(data);
  const marcadas = [...new Set([plano?.tecnicaId, opcoes.tecnicaId].filter(Boolean))];
  const t = existente ? E.normalizarTreino(existente) : {
    data,
    tecnicaIds: marcadas,
    tipos: ['aula', 'rola'], // quase sempre tem aula e rola
    kimono: E.obter().config.foco === 'nogi' ? 'nogi' : 'gi', intensidade: 'media', duracaoMin: '60', dor: 'nao', dorLocal: '',
    funcionou: '', funcionouRola: '', naoFuncionou: '', naoFuncionouIds: [], duvidas: '',
    plano,
  };
  t.caderno ??= E.notaDoTreino(existente?.id)?.texto ?? '';
  if (t.plano) t.plano = { ...t.plano, testou: testouDe(t.plano) };
  const ehEdicao = !!existente && !existente._novo;
  const salvo = opcoes.sessao ? null : ehEdicao ? rascunhoDoTreino(existente.id) : rascunhoNovo(data);
  const dados = structuredClone(salvo?.dados ?? t);
  dados.placar = dados.placar ?? placarVazio();
  dados.regra = dados.regra ?? regraAceita(dados.data);
  if (salvo && opcoes.tecnicaId && !dados.tecnicaIds.includes(opcoes.tecnicaId)) dados.tecnicaIds.push(opcoes.tecnicaId);
  // `base` é o formulário como abriu: igual a ela, não há o que guardar.
  const sessao = opcoes.sessao ?? {
    escopo: escopoRascunho(), chave: salvo?.chave ?? (ehEdicao ? existente.id : novaChave()), base: salvo?.base ?? null,
    editadoEm: salvo ? salvo.editadoEm : existente?.editadoEm ?? null, retomadoEm: salvo?.em ?? null,
    mudouFora: !!salvo && ehEdicao && (existente.editadoEm ?? null) !== salvo.editadoEm,
  };
  let encerrado = false;
  const rota = location.hash;
  const reabrir = (extra) => abrirTreino(dados.data, { ...dados, _novo: !ehEdicao }, aoSalvar, { ...extra, sessao });

  const corpo = abrirFolha(ehEdicao ? 'Editar treino' : 'Registrar treino', `
    <form data-form data-form-treino>
      ${sessao.retomadoEm ? `<div class="aviso-ajustes rascunho-treino"><p class="sem-margem">Continuando de onde você parou (${esc(quando(sessao.retomadoEm))}).${sessao.mudouFora ? ' <strong>Este treino mudou depois disso, em outro aparelho.</strong> Salvar aqui substitui aquela versão.' : ''}</p>
        <button type="button" class="botao discreto" data-descartar>${ehEdicao ? 'Descartar alterações' : 'Começar do zero'}</button></div>` : ''}
      <label class="campo" for="dia-treino">Dia do treino</label>
      <input id="dia-treino" type="date" required min="2000-01-01" max="${hoje()}" value="${esc(dados.data)}" aria-describedby="dia-por-extenso">
      <p class="apoio" id="dia-por-extenso">${esc(dataLonga(dados.data))}</p>
      <fieldset><legend>Posições do dia <span class="sutil pequeno dica-legenda">(uma ou mais)</span></legend>
        <div class="linha" data-pos-lista></div></fieldset>
      ${grupo('tipos', 'Tipo de treino', dados.tipos, '(marque todos que teve)')}
      ${grupo('kimono', 'Kimono', dados.kimono)}
      ${grupo('intensidade', 'Intensidade', dados.intensidade)}
      ${grupo('duracaoMin', 'Duração', dados.duracaoMin)}
      ${grupo('dor', 'Dor ou lesão?', dados.dor)}
      <div data-dor-local ${dados.dor === 'sim' ? '' : 'hidden'}>
        <label class="campo" for="dor-local">Onde?</label>
        <input id="dor-local" type="text" maxlength="60" value="${esc(dados.dorLocal)}" placeholder="Ex.: joelho direito">
      </div>
      <label class="campo" for="caderno-treino">O que o professor ensinou <span class="sutil pequeno dica-legenda">(caderno da aula)</span></label>
      <textarea id="caderno-treino" rows="3" maxlength="${MAX_TEXTO}" placeholder="Aparece quando você revisar as posições do dia">${esc(dados.caderno)}</textarea>
      <div data-plano></div>
      <div data-regra></div>
      <div data-missoes></div>
      <div data-rola ${dados.tipos.includes('rola') ? '' : 'hidden'}>
        <fieldset class="cartao mt-3"><legend>Finalizações do dia</legend>
          <p class="apoio sem-margem">Some uma por vez. Marque onde aconteceu e qual foi o golpe para acompanhar seu jogo.</p>
          <div data-finais></div>
        </fieldset>
        <details class="placar mt-3" data-placar${opcoes.placarAberto ? ' open' : ''}>
          <summary><span>Placar do rola</span> <span class="apoio" data-placar-resumo></span></summary>
          <div data-placar-corpo></div>
        </details>
        <details class="placar mt-3" data-editar-rolas></details>
        <label class="campo" for="funcionou-rola">O que funcionou no rola</label>
        <input id="funcionou-rola" type="text" maxlength="160" value="${esc(dados.funcionouRola)}" placeholder="Ex.: raspagem de gancho, passei 2 vezes no toreando">
      </div>
      <label class="campo" for="funcionou">${dados.tipos.includes('rola') ? 'O que funcionou na aula' : 'O que funcionou'}</label>
      <input id="funcionou" type="text" maxlength="140" value="${esc(dados.funcionou)}">
      <label class="campo" for="nao-funcionou">O que não funcionou</label>
      <input id="nao-funcionou" type="text" maxlength="140" value="${esc(dados.naoFuncionou)}">
      <div class="linha mt-2" data-nf-lista></div>
      <p class="sutil pequeno mt-2 sem-margem">Técnicas marcadas aqui entram na fila de revisão do quiz.</p>
      <label class="campo" for="duvidas">Dúvidas</label>
      <input id="duvidas" type="text" maxlength="140" value="${esc(dados.duvidas)}">
      <div class="grade-2 rodape-form">
        ${ehEdicao ? '<button type="button" class="botao perigo" data-excluir>Excluir</button>' : '<span></span>'}
        <button type="submit" class="botao alto">Salvar treino</button>
      </div>
      <p class="apoio" data-guardado></p>
    </form>`, () => {
    // Fechou sem salvar: o rascunho já está guardado.
    if (encerrado || sessao.escopo !== escopoRascunho()) return;
    if (temRascunho) toast('Rascunho guardado. Abra este dia para continuar.');
    if (location.hash === rota) aoSalvar?.();
  });
  let temRascunho = false;

  const desenharListas = () => {
    corpo.querySelector('[data-pos-lista]').innerHTML = chipsTecnicas(dados.tecnicaIds, 'remover-pos', dados.tecnicaIds.length ? '+ Outra posição' : 'Escolher da base…');
    corpo.querySelector('[data-nf-lista]').innerHTML = chipsTecnicas(dados.naoFuncionouIds, 'remover-nf', '+ Marcar técnica que não funcionou');
  };
  desenharListas();
  const desenharPlano = () => {
    corpo.querySelector('[data-plano]').innerHTML = dados.plano ? `
        <div class="cartao mt-4">
          <h3>Planejado x realizado</h3>
          ${grupo('testou', `Testou ${esc(tecnica(dados.plano.tecnicaId)?.nome ?? 'a técnica')}?`, dados.plano.testou)}
          <p class="apoio sem-margem mt-2">"Quase" coloca a técnica na revisão de amanhã. "Saiu" fica registrado.</p>
        </div>` : '';
  };
  desenharPlano();
  const desenharRegra = () => {
    const r = regra(dados.regra?.id);
    corpo.querySelector('[data-regra]').innerHTML = r ? `<div class="cartao mt-4"><h3>Regra do dia</h3><p>${esc(r.texto)}</p>
      <fieldset><legend>Cumpriu?</legend><div class="chips">${Object.entries(CUMPRIU).map(([v, n]) => `<button type="button" class="chip" data-cumpriu="${v}" aria-pressed="${dados.regra.cumpriu === v}">${n}</button>`).join('')}</div></fieldset>
      <label class="campo" for="descobriu">O que você descobriu?</label>
      <input id="descobriu" type="text" maxlength="200" value="${esc(dados.regra.descobriu)}" placeholder="Ex.: só raspo quando puxo a manga antes"></div>` : '';
  };
  desenharRegra();
  corpo.querySelector('[data-regra]').addEventListener('input', ({ target }) => { dados.regra.descobriu = target.value; });
  corpo.querySelector('[data-regra]').addEventListener('click', ({ target }) => {
    const b = target.closest('[data-cumpriu]');
    if (!b) return;
    dados.regra.cumpriu = b.dataset.cumpriu;
    corpo.querySelectorAll('[data-cumpriu]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });

  // Placar do rola: recolhido por padrão; cada toque num resultado soma 1, com técnica opcional.
  const golpes = base.tecnicas.filter((t) => t.objetivo_tipo === 'finalizar').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  editarMissoes(corpo.querySelector('[data-missoes]'), dados);
  const validarRolas = editarRolas(corpo.querySelector('[data-editar-rolas]'), dados, golpes, base.tecnicas);
  const desenharPlacar = () => {
    const p = dados.placar;
    corpo.querySelector('[data-placar-resumo]').textContent = resumoPlacar(p) ? `· ${resumoPlacar(p)}` : '(opcional)';
    corpo.querySelector('[data-finais]').innerHTML = ['eu', 'sofri'].map((lado) => {
      const rotulo = E.RESULTADOS_ROLA.finalizacao[lado];
      const finais = p[lado].map((x, i) => ({ ...x, i })).filter((x) => x.resultado === 'finalizacao');
      return `<button type="button" class="botao discreto largo mt-2" data-somar="${lado}:finalizacao">${ICONES.mais}${rotulo} · ${finais.length}</button>
        ${finais.map(({ tecnicaId, posicao, i }, n) => {
          const tec = tecnica(tecnicaId);
          const opcoes = tec && !golpes.includes(tec) ? [tec, ...golpes] : golpes;
          const defesas = lado === 'sofri' && tec ? E.defesasDe(tec.id) : [];
          const nome = `${rotulo} ${n + 1}`;
          return `<div class="final-dia mt-2">
            <select data-final="${lado}:${i}" aria-label="Golpe · ${nome}">
              <option value="">Qual golpe?</option>
              ${opcoes.map((t) => `<option value="${t.id}" ${t === tec ? 'selected' : ''}>${esc(t.nome)} · ${esc(t.posicao_partida ?? t.id)}</option>`).join('')}
            </select>
            <select data-posicao="${lado}:${i}" aria-label="Posição · ${nome}">
              <option value="">De qual posição?</option>
              ${E.POSICOES_FINAL.map((v) => `<option ${v === posicao ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
            <button type="button" class="icone-botao" data-rem="${lado}:${i}" aria-label="Remover ${nome}">${ICONES.x}</button>
          </div>${lado === 'sofri' && tec ? `<p class="apoio">${defesas.length ? 'Revisar amanhã · ' + esc(defesas.map((id) => tecnica(id).nome).join(', ')) : nomesGuias(tec.id) ? 'Leia a defesa depois · ' + esc(nomesGuias(tec.id)) : 'Sem defesa vinculada. Peça orientação ao professor.'}</p>` : ''}`;
        }).join('')}`;
    }).join('');
    const itens = (lado) => p[lado].map((x, i) => {
      if (x.resultado === 'finalizacao') return '';
      const tec = x.tecnicaId && tecnica(x.tecnicaId);
      const defesas = lado === 'sofri' && tec ? E.defesasDe(tec.id) : [];
      const nota = lado === 'sofri' && tec ? `<span class="apoio placar-nota">${defesas.length ? `Revisão da defesa: ${esc(defesas.map((d) => tecnica(d).nome).join(', '))}` : nomesGuias(tec.id) ? `Guia da defesa: ${esc(nomesGuias(tec.id))}` : 'Defesa em breve na base'}</span>` : '';
      return `<li><span class="placar-res">${esc(E.RESULTADOS_ROLA[x.resultado][lado])}</span>
        <button type="button" class="chip tecnica" data-tec="${lado}:${i}">${tec ? esc(tec.nome) : '+ Técnica'}</button>
        <button type="button" class="icone-botao" data-rem="${lado}:${i}" aria-label="Remover ${esc(E.RESULTADOS_ROLA[x.resultado][lado])}">${ICONES.x}</button>${nota}</li>`;
    }).join('');
    corpo.querySelector('[data-placar-corpo]').innerHTML = `
      <fieldset><legend>Onde o rola começou</legend><div class="chips">
        ${Object.entries(E.INICIOS_ROLA).map(([v, r]) => `<button type="button" class="chip" data-inicio="${v}" aria-pressed="${p.inicio === v}">${r.charAt(0).toUpperCase() + r.slice(1)}</button>`).join('')}
      </div></fieldset>
      ${Object.entries(LADOS).map(([lado, titulo]) => `
        <fieldset class="placar-lado" data-lado="${lado}"><legend>${titulo} <span class="sutil pequeno dica-legenda">(toque para somar)</span></legend>
          <div class="chips">${Object.entries(E.RESULTADOS_ROLA).filter(([r]) => r !== 'finalizacao').map(([r, rot]) => {
            const n = p[lado].filter((x) => x.resultado === r).length;
            return `<button type="button" class="chip soma" data-somar="${lado}:${r}">${ICONES.mais}${esc(rot[lado])}${n ? ` <span class="contador">${n}</span>` : ''}</button>`;
          }).join('')}</div>
          ${p[lado].some((x) => x.resultado !== 'finalizacao') ? `<ul class="placar-lista">${itens(lado)}</ul>` : ''}
        </fieldset>`).join('')}
      <p class="apoio sem-margem mt-2">A técnica é opcional. Em "Fizeram comigo", ela agenda a revisão da defesa.</p>`;
  };
  desenharPlacar();

  // Seletores de técnica reabrem o formulário depois (a folha é única).
  const lerTextos = () => ({
    dorLocal: corpo.querySelector('#dor-local')?.value ?? '',
    funcionou: corpo.querySelector('#funcionou').value.trim(),
    funcionouRola: corpo.querySelector('#funcionou-rola').value.trim(),
    naoFuncionou: corpo.querySelector('#nao-funcionou').value.trim(),
    duvidas: corpo.querySelector('#duvidas').value.trim(),
    caderno: corpo.querySelector('#caderno-treino').value.trim(),
  });
  /** Guarda o que está na tela, se algo mudou desde que o formulário abriu. */
  function guardar() {
    if (encerrado || sessao.escopo !== escopoRascunho() || !corpo.isConnected || !corpo.querySelector('[data-form]')) return;
    const { _novo, ...foto } = { ...dados, ...lerTextos() };
    const agora = JSON.stringify(foto);
    sessao.base ??= agora;
    const mudou = agora !== sessao.base;
    if (mudou) temRascunho = guardarRascunho(sessao.chave, { dados: JSON.parse(agora), base: sessao.base, editadoEm: sessao.editadoEm, em: new Date().toISOString() });
    else { temRascunho = false; apagarRascunho(sessao.chave); }
    corpo.querySelector('[data-guardado]').textContent = !mudou ? '' : temRascunho ? 'Guardado neste aparelho. Toque em Salvar treino para registrar.' : 'Não deu para guardar o rascunho neste aparelho. Salve antes de sair.';
  }
  guardar();
  // Depois dos outros ouvintes: eles mudam `dados`, este só guarda.
  for (const evento of ['input', 'change', 'click']) corpo.addEventListener(evento, () => setTimeout(guardar));

  corpo.querySelector('#dia-treino').addEventListener('change', ({ target }) => {
    const novo = target.value;
    if (!target.validity.valid || novo === dados.data) return; // vazio, futuro ou ano pela metade: o Salvar avisa
    // Treino novo segue o plano do dia certo, se a pergunta ainda não foi respondida.
    if (!ehEdicao && !dados.plano?.testou) {
      const antigo = dados.plano?.tecnicaId;
      dados.plano = planoDoDia(novo);
      dados.tecnicaIds = [...new Set([dados.plano?.tecnicaId, ...dados.tecnicaIds.filter((id) => id !== antigo)].filter(Boolean))];
      desenharPlano();
      desenharListas();
    }
    dados.data = novo;
    // A regra é do dia: muda junto, se ainda não foi respondida.
    if (!normalizarRegra(dados.regra)) { dados.regra = regraAceita(novo); desenharRegra(); }
    corpo.querySelector('#dia-por-extenso').textContent = dataLonga(novo);
  });
  corpo.querySelector('[data-descartar]')?.addEventListener('click', () => {
    if (sessao.escopo !== escopoRascunho()) return;
    if (!confirm(ehEdicao ? 'Descartar as alterações não salvas deste treino?' : 'Apagar este rascunho e começar do zero?')) return;
    encerrado = true;
    apagarRascunho(sessao.chave);
    abrirTreino(data, ehEdicao ? E.obter().treinos.find((x) => x.id === dados.id) : null, aoSalvar);
  });

  const escolherE = (titulo, lista) => {
    Object.assign(dados, lerTextos());
    const placarAberto = corpo.querySelector('[data-placar]').open;
    escolherTecnica(titulo, (id) => {
      if (!dados[lista].includes(id)) dados[lista].push(id);
      reabrir({ placarAberto });
    }, () => reabrir({ placarAberto }));
  };

  corpo.querySelector('[data-finais]').addEventListener('change', ({ target }) => {
    const campo = target.hasAttribute('data-final') ? 'final' : 'posicao';
    const [lado, i] = target.dataset[campo].split(':');
    dados.placar[lado][i][campo === 'final' ? 'tecnicaId' : 'posicao'] = target.value;
    desenharPlacar();
    corpo.querySelector(`[data-${campo}="${lado}:${i}"]`).focus();
  });
  corpo.addEventListener('click', (e) => {
    const ini = e.target.closest('[data-inicio]');
    if (ini) { dados.placar.inicio = dados.placar.inicio === ini.dataset.inicio ? '' : ini.dataset.inicio; desenharPlacar(); return; }
    const somar = e.target.closest('[data-somar]');
    if (somar) {
      const [lado, resultado] = somar.dataset.somar.split(':');
      dados.placar[lado].push({ resultado });
      desenharPlacar();
      corpo.querySelector(`[data-somar="${lado}:${resultado}"]`)?.focus();
      return;
    }
    const rem = e.target.closest('[data-rem]');
    if (rem) { const [lado, i] = rem.dataset.rem.split(':'); dados.placar[lado].splice(Number(i), 1); desenharPlacar(); return; }
    const tec = e.target.closest('[data-tec]');
    if (tec) {
      const [lado, i] = tec.dataset.tec.split(':');
      Object.assign(dados, lerTextos());
      escolherTecnica(lado === 'eu' ? 'Técnica que deu certo' : 'Técnica que fizeram com você', (id) => {
        dados.placar[lado][Number(i)].tecnicaId = id;
        reabrir({ placarAberto: true });
      }, () => reabrir({ placarAberto: true }));
      return;
    }
    const chip = e.target.closest('[data-campo] [data-valor]');
    if (chip) {
      const campo = chip.parentElement.dataset.campo;
      const v = chip.dataset.valor;
      if (MULTIPLOS.has(campo)) {
        const marcado = dados[campo].includes(v);
        if (marcado && dados[campo].length === 1) return; // pelo menos um tipo
        dados[campo] = marcado ? dados[campo].filter((x) => x !== v) : [...dados[campo], v];
        chip.setAttribute('aria-pressed', String(!marcado));
        if (campo === 'tipos') {
          const temRola = dados.tipos.includes('rola');
          if (!temRola && (E.normalizarPlacar(dados.placar) || normalizarRolas(dados.rolas)) && !confirm('Salvar sem rola vai remover o placar, as finalizações e os detalhes dos rolas deste treino. Continuar?')) {
            dados.tipos.push('rola');
            chip.setAttribute('aria-pressed', 'true');
            return;
          }
          corpo.querySelector('[data-rola]').hidden = !temRola;
          corpo.querySelectorAll('[data-total-rola]').forEach(c => { c.disabled = !temRola; });
          corpo.querySelector('label[for="funcionou"]').textContent = temRola ? 'O que funcionou na aula' : 'O que funcionou';
        }
        return;
      }
      chip.parentElement.querySelectorAll('[data-valor]').forEach((b) => b.setAttribute('aria-pressed', String(b === chip)));
      if (campo === 'testou') dados.plano = { ...dados.plano, testou: v, ...E.TESTOU[v] };
      else dados[campo] = v;
      if (campo === 'dor') corpo.querySelector('[data-dor-local]').hidden = v !== 'sim';
      return;
    }
    const remPos = e.target.closest('[data-remover-pos]');
    if (remPos) { dados.tecnicaIds = dados.tecnicaIds.filter((x) => x !== remPos.dataset.removerPos); desenharListas(); return; }
    const remNf = e.target.closest('[data-remover-nf]');
    if (remNf) { dados.naoFuncionouIds = dados.naoFuncionouIds.filter((x) => x !== remNf.dataset.removerNf); desenharListas(); return; }
    if (e.target.closest('[data-add-remover-pos]')) return escolherE('Posição do dia', 'tecnicaIds');
    if (e.target.closest('[data-add-remover-nf]')) return escolherE('O que não funcionou', 'naoFuncionouIds');
  });

  corpo.querySelector('[data-excluir]')?.addEventListener('click', () => {
    if (sessao.escopo !== escopoRascunho()) return;
    if (!confirm('Excluir este treino?')) return;
    encerrado = true;
    apagarRascunho(sessao.chave);
    E.excluirTreino(dados.id);
    fecharFolha();
    toast('Treino excluído.');
    aoSalvar?.();
  });
  corpo.querySelector('[data-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    if (sessao.escopo !== escopoRascunho()) return;
    Object.assign(dados, lerTextos());
    if (dados.tipos.includes('rola') && !validarRolas()) return;
    if (!dados.tipos.includes('rola')) dados.funcionouRola = '';
    const rolas = dados.tipos.includes('rola') ? normalizarRolas(dados.rolas) : null;
    if (rolas) dados.rolas = rolas; else delete dados.rolas;
    const placar = dados.tipos.includes('rola') ? E.normalizarPlacar(dados.placar) : null;
    if (placar) dados.placar = placar; else delete dados.placar;
    const doDia = normalizarRegra(dados.regra);
    if (doDia) dados.regra = doDia; else delete dados.regra;
    const novo = dados._novo || !dados.id;
    delete dados._novo;
    if (novo) delete dados.id;
    // Técnicas de "Fizeram comigo" que entraram agora (para o aviso da defesa).
    const antes = novo ? [] : (E.obter().treinos.find((x) => x.id === dados.id)?.placar?.sofri ?? []).map((x) => x.tecnicaId);
    const sofridas = (placar?.sofri ?? []).map((x) => x.tecnicaId).filter((id) => id && tecnica(id));
    const novas = sofridas.filter((id) => { const k = antes.indexOf(id); if (k >= 0) { antes.splice(k, 1); return false; } return true; });
    encerrado = true;
    const diaAntes = novo ? data : E.obter().treinos.find((x) => x.id === dados.id)?.data;
    const { caderno, ...treino } = dados;
    const posicoesAntes = novo ? [] : E.obter().treinos.find((x) => x.id === dados.id)?.tecnicaIds ?? [];
    const registrado = E.salvarTreino(treino);
    E.anotarTreino(registrado, caderno, posicoesAntes);
    apagarRascunho(sessao.chave);
    fecharFolha();
    const comDefesa = novas.filter((id) => E.defesasDe(id).length);
    const semTecnica = [...new Set(novas)].filter((id) => !E.defesasDe(id).length);
    const comGuia = [...new Set(semTecnica.map(nomesGuias).filter(Boolean))];
    const semDefesa = semTecnica.filter((id) => !nomesGuias(id));
    const extra = [
      comDefesa.length ? `Revisão da defesa: ${[...new Set(comDefesa.flatMap(E.defesasDe))].map((d) => tecnica(d).nome).join(', ')}.` : '',
      comGuia.length ? `Leia em Guias: ${comGuia.join(', ')}.` : '',
      semDefesa.length ? `Defesa de ${[...new Set(semDefesa)].map((d) => tecnica(d).nome).join(', ')} em breve na base.` : '',
    ].filter(Boolean).join(' ');
    const salvoEm = dados.data === diaAntes ? 'Treino salvo.' : `Treino salvo em ${dataCurta(dados.data)}.`;
    toast(`${salvoEm}${dados.naoFuncionouIds.length || dados.plano?.funcionou === 'nao' ? ' O que não funcionou foi para a revisão.'
      : dados.plano?.testou === 'quase' ? ' A técnica volta na revisão de amanhã.' : ''}${extra ? ` ${extra}` : ''}`);
    aoSalvar?.(dados.data);
    if (novo && sessao.escopo === escopoRascunho()) mostrarBalanco(registrado);
  });
}
