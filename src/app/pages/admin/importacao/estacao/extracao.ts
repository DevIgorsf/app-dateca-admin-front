export function separarQuestao(texto: string) {
  return separarConteudo(texto.trim().replace(
    /^(?:quest[aã]o\s*\d+\s*[-.:)]?|\d+\s*[-:)]|\d+\.(?=\s))\s*/i, '',
  ));
}

function separarConteudo(texto: string) {
  const partes = texto.trim().split(/(?:^|\n)[ \t]*(?:\(([A-E])\)|([A-E])[ \t]*[).:\-–—])[ \t]*/i);
  const statement = partes[0].trim();
  const alternatives = [];
  for (let i = 1; i < partes.length; i += 3) {
    const label = (partes[i] || partes[i + 1]).toUpperCase();
    const text = partes[i + 2].trim();
    if (label !== 'ABCDE'[alternatives.length] || !text) return null;
    alternatives.push({ label, text });
  }
  return statement && alternatives.length >= 2 ? { statement, alternatives } : null;
}

export function separarQuestoes(texto: string, existentes: Set<number>) {
  const fonte = texto.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const inicio = /^[ \t]*(?:quest[aã]o[ \t]*(?:n[º°o.]?[ \t]*)?(\d{1,4})\b[ \t]*[.:)–—-]?|(\d{1,4})[ \t]*(?:[):]|\.(?!\d)|[–—-](?=\s)))[ \t]*/gim;
  const marcas = [...fonte.matchAll(inicio)];
  const numeros = marcas.map((m) => Number(m[1] || m[2]));
  const blocos = marcas.map((m, i) =>
    fonte.slice(m.index! + m[0].length, marcas[i + 1]?.index).trim(),
  );
  // Alguns PDFs repetem a identificação da prova logo abaixo de cada número.
  const cabecalhos = blocos.map((b) => b.split('\n', 1)[0].trim());
  const repetidos = new Set(cabecalhos.filter((s, i) =>
    /\b(?:19|20)\d{2}\b/.test(s) && s.includes('|') && cabecalhos.indexOf(s) !== i,
  ));
  const itens = blocos.map((bloco, i) => {
    const number = numeros[i];
    const conteudo = repetidos.has(cabecalhos[i]) ? bloco.slice(cabecalhos[i].length).trim() : bloco;
    const questao = separarConteudo(conteudo);
    let aviso = '';
    if (!number) aviso = 'Número inválido.';
    else if (existentes.has(number)) aviso = 'Já existe no rascunho.';
    else if (numeros.indexOf(number) !== numeros.lastIndexOf(number)) aviso = 'Número repetido na seleção.';
    else if (!questao) aviso = 'Confira o enunciado e a sequência de alternativas.';
    return { number, conteudo, questao, aviso, incluir: !aviso };
  });
  return { itens, inicioIgnorado: !!marcas.length && !!fonte.slice(0, marcas[0].index).trim() };
}

export function separarGabarito(texto: string) {
  const respostas = new Map<number, string>();
  const pares = /(\d+)\s*[-–.:)]?\s*(ANULADA|[A-EX])/gi;
  for (const [, numero, resposta] of texto.matchAll(pares)) {
    if (!+numero || respostas.has(+numero)) return null;
    respostas.set(+numero, resposta.length > 1 ? 'X' : resposta.toUpperCase());
  }
  return respostas.size && !texto.replace(pares, '').replace(/[\s,;|]/g, '') ? respostas : null;
}
