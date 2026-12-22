import { base } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import { calcularDNA } from '../regras/dna.js';
import { obter } from '../nucleo/estado.js';

const pct = n => n === null ? '<span aria-label="Sem dados">—</span>' : n + '%';
const ponto = (i, r) => [144 + Math.sin(i * Math.PI / 3) * r, 126 - Math.cos(i * Math.PI / 3) * r];
const poligono = valores => valores.map((v, i) => ponto(i, v)).join(' ');

function radar(eixos, selecionado) {
  const curva = (tipo) => {
    const valores = eixos.map(e => e[tipo]);
    const linhas = valores.map((v, i) => {
      if (v === null) return '';
      const [x, y] = ponto(i, v);
      const vizinho = valores[(i + 1) % 6];
      const [x2, y2] = ponto(i + 1, vizinho);
      const marca = tipo === 'teoria' ? `<circle cx="${x}" cy="${y}" r="4"/>`
        : `<rect x="${x - 3}" y="${y - 3}" width="6" height="6"/>`;
      return (vizinho === null ? '' : `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"/>`) + marca;
    });
    return `<g class="dna-${tipo}">${valores.includes(null) ? '' : `<polygon fill-opacity=".1" points="${poligono(valores)}"/>`}${linhas.join('')}</g>`;
  };
  return `<svg viewBox="0 0 288 252" aria-hidden="true">
    ${[25,50,75,100].map(v => `<polygon fill="none" stroke="var(--costura)" points="${poligono(Array(6).fill(v))}"/>`).join('')}
    ${eixos.map((e,i) => {
      const [x,y] = ponto(i,100);
      const [a,b] = ponto(i,118);
      return `<line x1="144" y1="126" x2="${x}" y2="${y}" stroke="var(--borda-campo)" stroke-dasharray="2 4"/>
        <circle cx="${a}" cy="${b}" r="8" fill="${i === selecionado ? 'var(--primaria)' : 'var(--superficie-2)'}"/>
        <text x="${a}" y="${b + 4}" text-anchor="middle" fill="${i === selecionado ? 'var(--sobre-primaria)' : 'var(--texto)'}">${i+1}</text>`;
    }).join('')}
    ${curva('teoria')}${curva('pratica')}
  </svg>`;
}

function leitura({ sessoes, total, motivo, n }) {
  if (sessoes < 3) return `Registre ações bem-sucedidas em mais ${3-sessoes} ${sessoes === 2 ? 'treino' : 'treinos'} para estimar seu estilo.`;
  return (motivo ? `${n} das ${total} ações foram ${motivo}.` : `Sem predominância entre ${total} ações.`) + ` Amostra de ${sessoes} treinos.`;
}

export function montarDNA(el) {
  const { eixos, perfil } = calcularDNA(obter(), base.tecnicas, hoje());
  el.classList.add('dna');
  const inicio = eixos.findIndex(e => e.perguntas || e.relatos);
  el.innerHTML = `<h3 id="t-dna">Meu jogo</h3>
    <p class="dna-estilo"><strong>${perfil.nome}</strong><span class="apoio">${perfil.amostra} · Últimos 90 dias</span></p>
    <p class="apoio">${leitura(perfil)}</p>
    ${perfil.passagens ? `<p class="apoio">Passagens por família · ${perfil.passagens.pressao} de pressão, ${perfil.passagens.movimento} de movimento e ${perfil.passagens.outras} sem classificação.</p>` : ''}
    <div class="linha">
      <button type="button" class="botao secundario" data-registrar>Registrar treino</button>
      <button type="button" class="botao texto" data-abrir-jogo>Ver mapa de conhecimento →</button>
    </div>
    <details class="mt-3" ${inicio >= 0 ? 'open' : ''}><summary>DNA do lutador</summary>
    <div class="dna-mapa">${inicio >= 0 ? '<div data-radar></div>' : ''}
      <div role="group" aria-label="Escolha uma área para conferir a amostra">
        <div class="dna-linha apoio" aria-hidden="true"><span>Área</span><span class="dna-teoria">● Quiz</span><span class="dna-pratica">■ Treino</span></div>
        ${eixos.map((e,i) => `<button class="dna-linha" data-eixo="${i}" aria-controls="dna-amostra">
          <span>${i+1} · ${e.nome}</span>
          <span><span class="visual-oculto">Quiz </span>${pct(e.teoria)}</span>
          <span><span class="visual-oculto">Treino </span>${pct(e.pratica)}</span>
        </button>`).join('')}
      </div>
    </div>
    <p id="dna-amostra" class="apoio" role="status"></p>
    <details><summary>Como ler o radar</summary>
      <p class="apoio">Cada anel vale 25 pontos. O centro representa 0% e a borda, 100%. Traços na lista indicam falta de dados.</p>
      <p class="apoio">Quiz mostra acertos de todo o histórico. Treino estima a execução nos últimos 90 dias. Vale um ponto se saiu, meio se quase saiu e zero na falha. Sem tentativa registrada, o placar pode destacar apenas os acertos.</p>
      <p class="apoio">Por técnica e treino, usamos primeiro o total de tentativas com o placar, depois os eventos detalhados, o plano, a falha marcada ou o placar simples. Controles entram em transições. Sofrer um golpe não reduz a nota de ataque.</p>
      <p class="apoio">O estilo estima a ação mais frequente a partir de três treinos. Contamos raspagens, passagens, finalizações, defesas ou recuperações, costas e quedas. Empate ou liderança abaixo de 40% indica jogo versátil. Entre três e sete treinos o perfil é preliminar. A partir de oito, indica uma tendência recorrente.</p>
      <p class="apoio">O subtipo de passador exige técnicas identificáveis em pelo menos três treinos e 60% das passagens na mesma família. O toreando conta como movimento e o body lock como pressão. A classificação usa a técnica registrada e não mede a velocidade real.</p>
    </details></details>`;
  const botoes = el.querySelectorAll('[data-eixo]');
  function selecionar(i) {
    const e = eixos[i];
    botoes.forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    if (inicio >= 0) el.querySelector('[data-radar]').innerHTML = radar(eixos, i);
    const quiz = e.perguntas ? `${e.acertos} de ${e.perguntas} no quiz` : 'sem quiz';
    const pratica = e.relatos ? `${e.pontos.toLocaleString('pt-BR')} de ${e.relatos} na prática` : 'sem execução registrada';
    el.querySelector('#dna-amostra').textContent = `${e.nome} · ${quiz} · ${pratica}`;
  }
  botoes.forEach((b,i) => b.addEventListener('click', () => selecionar(i)));
  selecionar(Math.max(0, inicio));
}
