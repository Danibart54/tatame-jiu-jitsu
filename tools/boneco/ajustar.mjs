// Troca quadros de receitas em data/boneco/movimentos.json sem mexer no resto do arquivo.
// Uso: node tools/boneco/ajustar.mjs rascunho.json   com {"S07":{"q0":{…},"x1":{…},"fontes":["https://…","https://…"]}}
// q = quadro certo, x = quadro do erro; `camera` = [giro, altura]; `fontes` (duas páginas) tira o aviso de boneco feito só pela ficha. Veja antes com RASCUNHO= no ver.mjs.
import { readFileSync, writeFileSync } from 'node:fs';

/** Devolve o texto do arquivo com os quadros trocados; cada quadro ocupa uma linha. */
export function ajustar(texto, pedido) {
  const crlf = texto.includes('\r\n'); let s = texto.replaceAll('\r\n', '\n');
  for (const [id, mudancas] of Object.entries(pedido)) {
    const antes = JSON.parse(s)[id], linhas = s.split('\n'), inicio = linhas.findIndex((l) => l.trim().startsWith(`"${id}": {`));
    if (!antes || inicio < 0) throw Error(id + ' · técnica sem boneco');
    const depois = (chave) => linhas.findIndex((l, i) => i > inicio && l.trim().startsWith(`"${chave}":`));
    for (const [k, novo] of Object.entries(mudancas)) {
      if (k === 'camera') {
        if (novo.length !== 2 || !novo.every(Number.isFinite)) throw Error(id + ' · câmera é [giro, altura]');
        linhas[depois('camera')] = `  "camera": ${JSON.stringify(novo)},`;
        continue;
      }
      if (k === 'fontes') {
        if (new Set(novo).size < 2 || !novo.every((u) => /^https:\/\/\S+$/.test(u))) throw Error(id + ' · informe duas páginas https');
        const fim = depois('fim'), linha = `  "fontes": ${JSON.stringify(novo)},`;
        if (depois('fontes') === fim + 1) linhas[fim + 1] = linha; else linhas.splice(fim + 1, 0, linha);
        continue;
      }
      const [, tipo, n] = /^([qx])(\d+)$/.exec(k) ?? [], lista = tipo === 'q' ? 'quadros' : 'erro', velho = antes[lista]?.[+n];
      if (!velho) throw Error(`${id} ${k} · quadro inexistente`);
      const alvo = linhas.findIndex((l, i) => i > inicio && l.includes(`"${lista}": [`)) + 1 + +n, virgula = linhas[alvo].trimEnd().endsWith(',');
      if (JSON.stringify(JSON.parse(linhas[alvo].trim().replace(/,$/, ''))) !== JSON.stringify(velho)) throw Error(`${id} ${k} · linha inesperada`);
      linhas[alvo] = '    ' + JSON.stringify(novo) + (virgula ? ',' : '');
    }
    s = linhas.join('\n');
  }
  JSON.parse(s);
  return crlf ? s.replaceAll('\n', '\r\n') : s;
}

if (process.argv[1]?.endsWith('ajustar.mjs')) {
  const arquivo = new URL('../../data/boneco/movimentos.json', import.meta.url), pedido = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  writeFileSync(arquivo, ajustar(readFileSync(arquivo, 'utf8'), pedido));
  console.log('Receitas ajustadas: ' + Object.keys(pedido).join(', ') + '. Agora rode montar.mjs e gerar-dados.mjs.');
}
