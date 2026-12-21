import { separarGabarito } from '../domain/extracao';

export function lerTabela(linhas: unknown[][], gabarito = false) {
  const limpar = (v: unknown) => String(v ?? '').trim();
  const nomes = (linhas[0] ?? []).map(v => limpar(v).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
  const numero = nomes.findIndex(n => ['numero', 'questao', 'nº', 'n°'].includes(n));
  const enunciado = nomes.indexOf('enunciado');
  const chave = nomes.findIndex(n => ['gabarito', 'resposta', 'correta'].includes(n));
  if (numero < 0 || (gabarito ? chave < 0 : enunciado < 0 || !nomes.includes('a') || !nomes.includes('b'))) {
    throw new Error(gabarito ? 'Use as colunas Número e Gabarito.' : 'Use as colunas Número, Enunciado, A, B e, se necessário, C, D, E e Gabarito.');
  }
  const blocos: string[] = [];
  const respostas: string[] = [];
  for (const [i, linha] of linhas.slice(1).entries()) {
    if (linha.every(c => !limpar(c))) continue;
    const n = limpar(linha[numero]);
    const erro = () => new Error('Confira o número, as alternativas e a resposta na linha ' + (i + 2) + '.');
    if (!/^\d{1,4}$/.test(n) || !Number(n)) throw erro();
    const letra = limpar(linha[chave]).toUpperCase();
    if (letra) {
      if (!/^(?:[A-EX]|ANULADA)$/.test(letra)) throw erro();
      respostas.push(n + ' ' + letra);
    } else if (gabarito) throw erro();
    if (gabarito) continue;
    const texto = limpar(linha[enunciado]);
    if (!texto) throw erro();
    const opcoes = [...'ABCDE'].map(l => limpar(linha[nomes.indexOf(l.toLowerCase())]));
    if (letra && /^[A-E]$/.test(letra) && !opcoes['ABCDE'.indexOf(letra)]) throw erro();
    blocos.push(n + '. ' + texto + '\n' + opcoes.map((v, ix) => v && 'ABCDE'[ix] + ') ' + v).filter(Boolean).join('\n'));
  }
  return (gabarito ? respostas : blocos).join('\n') +
    (!gabarito && respostas.length ? '\nGABARITO\n' + respostas.join('\n') : '');
}

async function lerWord(file: File) {
  const { default: Zip } = await import('jszip');
  const doc = (await Zip.loadAsync(file)).file('word/document.xml');
  if (!doc) throw new Error('Documento Word inválido.');
  const xml = new DOMParser().parseFromString(await doc.async('string'), 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Não foi possível ler o documento Word.');
  return Array.from(xml.getElementsByTagNameNS('*', 'p'), p =>
    Array.from(p.getElementsByTagNameNS('*', '*'), n =>
      n.localName === 't' ? n.textContent : n.localName === 'br' ? '\n' : n.localName === 'tab' ? ' ' : ''
    ).join('')).join('\n');
}

async function lerPdf(file: File) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('assets/pdf/pdf.worker.min.mjs', document.baseURI).href;
  const tarefa = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await tarefa.promise;
    if (pdf.numPages > 60) throw new Error('O gabarito pode ter até 60 páginas.');
    const paginas = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const { items } = await (await pdf.getPage(i)).getTextContent();
      paginas.push(items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join(''));
    }
    return paginas.join('\n');
  } finally { await tarefa.destroy(); }
}

export async function lerArquivo(file: File, gabarito: boolean) {
  if (file.size > 20 * 1024 * 1024) throw new Error('O arquivo deve ter até 20 MB.');
  const tipo = file.name.split('.').pop()?.toLowerCase();
  let texto: string;
  if (tipo === 'xlsx') {
    const { default: ler } = await import('read-excel-file');
    texto = lerTabela(await ler(file), gabarito);
  } else if (tipo === 'docx') texto = await lerWord(file);
  else if (tipo === 'pdf' && gabarito) texto = await lerPdf(file);
  else if (tipo === 'txt') texto = await file.text();
  else throw new Error('Formato de arquivo não aceito.');
  if (!texto.trim()) throw new Error('Nenhum texto legível no arquivo.');
  if (gabarito) {
    texto = texto.replace(/^[ \t]*(?:gabarito(?: oficial)?|respostas)[ \t]*:?[ \t]*$/gim, '').trim();
    if (!separarGabarito(texto)) throw new Error('Confira o gabarito. Use pares como 1 A, 2 B, 3 X, sem repetições.');
  }
  return texto.trim();
}
