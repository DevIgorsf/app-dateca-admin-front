import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Worker } from 'tesseract.js';

export function colunas(itens: { x: number; y: number; texto: string; largura?: number }[], largura: number) {
  const lados: typeof itens[] = [[], []];
  // Busca um corredor vertical livre entre fragmentos da mesma linha.
  // A largura das margens externas nem sempre é simétrica.
  const linhas = itens.filter(i => i.texto.trim()).sort((a, b) => a.y - b.y);
  const espacos: { de: number; ate: number }[] = [];
  for (let i = 0; i < linhas.length;) {
    const inicio = i++;
    while (i < linhas.length && linhas[i].y - linhas[inicio].y <= 3) i++;
    const linha = linhas.slice(inicio, i).sort((a, b) => a.x - b.x);
    for (let k = 1; k < linha.length; k++) {
      const anterior = linha[k - 1];
      if (!anterior.largura) continue;
      const de = anterior.x + anterior.largura, ate = linha[k].x;
      if (ate - de > largura * .035 && ate > largura * .25 && de < largura * .75) espacos.push({ de, ate });
    }
  }
  let eixo = largura / 2, melhor = 1;
  for (let i = 25; i <= 75; i++) {
    const x = largura * i / 100;
    const pontos = espacos.filter(e => x > e.de && x < e.ate).length;
    if (pontos > melhor || (pontos === melhor && Math.abs(i - 50) < Math.abs(eixo * 100 / largura - 50))) {
      eixo = x;
      melhor = pontos;
    }
  }
  for (const item of itens) lados[Number(item.x >= eixo)].push(item);
  return lados.map(lado => {
    const linhas: { y: number; itens: typeof itens }[] = [];
    for (const item of lado.sort((a, b) => a.y - b.y)) {
      const ultima = linhas.at(-1);
      if (ultima && Math.abs(ultima.y - item.y) <= 3) ultima.itens.push(item);
      else linhas.push({ y: item.y, itens: [item] });
    }
    return linhas.map(l => l.itens.sort((a, b) => a.x - b.x).map(i => i.texto).join('').trim()).filter(Boolean).join('\n');
  }).join('\n');
}

export function limparMargens(paginas: string[]) {
  const linhas = paginas.map(p => p.split(/\r?\n/).map(l => l.trim()).filter(Boolean));
  const paginasLongas = linhas.filter(l => l.length >= 5);
  const removidas = new Set<string>();
  const normalizar = (s: string) => s.replace(/\s+/g, ' ').replace(/\b(p[áa]g(?:ina)?\.?)\s*\d+/i, '$1 #');
  for (const topo of [true, false]) {
    const contagem = new Map<string, number>();
    for (const l of paginasLongas) {
      const valor = normalizar(topo ? l[0] : l[l.length - 1]);
      if (!valor || valor.length > 150 || /^(?:quest[aã]o\b|\d+[.):]|[A-E][).:]|\([A-E]\)|gabarito|respostas)/i.test(valor)) continue;
      contagem.set(valor, (contagem.get(valor) ?? 0) + 1);
    }
    for (const l of paginasLongas) {
      const i = topo ? 0 : l.length - 1;
      const valor = normalizar(l[i]);
      if ((contagem.get(valor) ?? 0) >= Math.max(3, paginasLongas.length * .6)) {
        removidas.add(valor);
        l.splice(i, 1);
      }
    }
  }
  return { paginas: linhas.map(l => l.join('\n')), removidas: [...removidas] };
}

export class LeitorOcr {
  private worker?: Worker;
  async reconhecer(pagina: PDFPageProxy, duas: boolean) {
    if (!this.worker) {
      const { createWorker } = await import('tesseract.js');
      const url = new URL('assets/ocr/', document.baseURI).href;
      this.worker = await createWorker('por', 1, { workerPath: url + 'worker.min.js', corePath: url, langPath: url });
    }
    const base = pagina.getViewport({ scale: 1 });
    const viewport = pagina.getViewport({ scale: Math.min(3, Math.sqrt(7000000 / (base.width * base.height))) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    try {
      await pagina.render({ canvas, viewport }).promise;
      const partes = [];
      const largura = Math.floor(canvas.width / (duas ? 2 : 1));
      for (let left = 0; left < (duas ? 2 : 1); left++) {
        const resultado = await this.worker.recognize(canvas, { rectangle: {
          left: left * largura, top: 0, width: largura, height: canvas.height,
        } });
        partes.push(resultado.data.text);
      }
      return partes.join('\n');
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  async fechar() { await this.worker?.terminate(); }
}
