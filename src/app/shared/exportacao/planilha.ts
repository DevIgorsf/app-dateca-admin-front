import type { Row } from 'write-excel-file';

export type Valor = string | number | undefined | null;
export interface Planilha {
  nome: string;
  colunas: string[];
  linhas: Valor[][];
}

function campo(valor: Valor): string {
  if (typeof valor === 'number') return String(valor).replace('.', ',');
  const texto = valor ?? '';
  // Mesmo entre aspas, o Excel pode interpretar campos fornecidos pelo usuário como fórmulas.
  const seguro = /^[\s\p{Cc}]*[=+@-]/u.test(texto) ? "'" + texto : texto;
  return '"' + seguro.replaceAll('"', '""') + '"';
}

export function csv(dados: Planilha): string {
  return '\uFEFF' + [dados.colunas, ...dados.linhas].map(l => l.map(campo).join(';')).join('\r\n');
}

export async function xlsx({ colunas, linhas }: Planilha): Promise<Blob> {
  const { default: escrever } = await import('write-excel-file');
  const cabecalho: Row = colunas.map(value => ({
    value, fontWeight: 'bold', backgroundColor: '#17365D', color: '#FFFFFF', height: 24,
  }));
  const columns = colunas.map(value => ({ width: Math.max(15, value.length + 5) }));
  const corpo = linhas.map(linha => linha.map((value, i) => {
    if (value == null) return null;
    columns[i].width = Math.max(columns[i].width, Math.min(56, String(value).length + 3));
    return { value, wrap: true };
  }));
  return escrever([cabecalho, ...corpo], { columns, stickyRowsCount: 1 });
}

export function baixar(blob: Blob, nome: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
