import type { QuestaoRevisao } from './conferencia';

/** Do mais custoso ao mais simples. */
export type TipoDeTrabalho = 'SEM_PDF' | 'DIGITALIZADO' | 'COM_IMAGENS' | 'TEXTUAL';

export const ROTULO_DO_TIPO: Record<TipoDeTrabalho, string> = {
  SEM_PDF: 'Sem PDF',
  DIGITALIZADO: 'PDF digitalizado (OCR)',
  COM_IMAGENS: 'PDF com imagens',
  TEXTUAL: 'PDF textual',
};

/** O que a estação envia. Os quatro primeiros campos são acréscimos; os demais, o retrato do rascunho agora. */
export interface EnvioDeMedicao {
  segundos: number;
  correcoes: number;
  paginasOcr: number;
  figurasAnexadas: number;
  questoes: number;
  figurasPerdidas: number;
  divergencias: number | null;
  comPdf: boolean;
  aprovadas: number | null;
}

export interface ResumoDeMedicao {
  tipo: TipoDeTrabalho;
  importacoes: number;
  publicadas: number;
  aprovadas: number;
  minutosPorQuestao: number | null;
  correcoesPorQuestao: number | null;
  figurasPerdidas: number;
  divergencias: number;
  paginasOcr: number;
}

/** Uma pausa maior que esta não conta como tempo de trabalho. */
export const PAUSA_MAXIMA_MS = 2 * 60 * 1000;

const REFERE_FIGURA = [
  /\b(figuras?|imagens?|gr[áa]ficos?|ilustra[çc](?:[ãa]o|[õo]es)|esquemas?)\s+(?:\d+\s+)?(abaixo|acima|a seguir|ao lado|anexad|apresentad|mostrad)/i,
  /\b(observe|veja|analise|considere|examine)\s+(?:a|o|as|os)\s+(figura|imagem|gr[áa]fico|ilustra)/i,
  /\b(?:na|da|pela)\s+figura\b/i,
];

/** O enunciado cita uma figura que a questão não tem. */
export function perdeuFigura(q: QuestaoRevisao): boolean {
  if (q.images.length) return false;
  const texto = (q.sharedText?.text ?? '') + '\n' + q.statement;
  return REFERE_FIGURA.some(padrao => padrao.test(texto));
}

/**
 * Conta o trabalho da sessão na estação. Tempo ativo soma os intervalos entre interações, sem as pausas longas.
 * Correções são passos do desfazer, ou seja, edições manuais separadas por uma pausa. A divergência de gabarito compara
 * a resposta que o gabarito aplicou com a que ficou depois da revisão.
 */
export class MedicaoDaEstacao {
  private ultimo?: number;
  private milissegundos = 0;
  private correcoes = 0;
  private paginasOcr = 0;
  private figurasAnexadas = 0;
  private gabarito = new Map<number, string>();

  reiniciar() {
    this.ultimo = undefined;
    this.milissegundos = this.correcoes = this.paginasOcr = this.figurasAnexadas = 0;
    this.gabarito = new Map();
  }

  tocar(agora = Date.now()) {
    if (this.ultimo !== undefined) {
      const intervalo = agora - this.ultimo;
      if (intervalo > 0 && intervalo <= PAUSA_MAXIMA_MS) this.milissegundos += intervalo;
    }
    this.ultimo = agora;
  }

  corrigiu() { this.correcoes++; }
  leuComOcr(paginas = 1) { this.paginasOcr += paginas; }
  anexou(figuras = 1) { this.figurasAnexadas += figuras; }

  /** Respostas por número, com X para anulada. Um gabarito novo vale por cima do anterior. */
  aplicouGabarito(respostas: Map<number, string>) {
    for (const [numero, letra] of respostas) this.gabarito.set(numero, letra);
  }

  /** Há acréscimo ainda não enviado. */
  get pendente() {
    return this.milissegundos >= 1000 || this.correcoes > 0 || this.paginasOcr > 0 || this.figurasAnexadas > 0;
  }

  divergencias(questoes: QuestaoRevisao[]): number | null {
    if (!this.gabarito.size) return null;
    let total = 0;
    for (const [numero, letra] of this.gabarito) {
      const iguais = questoes.filter(q => q.number === numero);
      if (iguais.length !== 1) continue;
      const atual = iguais[0].annulled ? 'X' : iguais[0].correctAlternativeLabel;
      if (atual !== letra) total++;
    }
    return total;
  }

  /** Monta o envio e zera os acréscimos. Se o envio falhar, `devolver` os recupera. */
  retirar(questoes: QuestaoRevisao[], comPdf: boolean, aprovadas: number | null = null): EnvioDeMedicao {
    const segundos = Math.floor(this.milissegundos / 1000);
    const envio: EnvioDeMedicao = {
      segundos, correcoes: this.correcoes, paginasOcr: this.paginasOcr, figurasAnexadas: this.figurasAnexadas,
      questoes: questoes.length, figurasPerdidas: questoes.filter(perdeuFigura).length,
      divergencias: this.divergencias(questoes), comPdf, aprovadas,
    };
    this.milissegundos -= segundos * 1000;
    this.correcoes = this.paginasOcr = this.figurasAnexadas = 0;
    return envio;
  }

  devolver(envio: EnvioDeMedicao) {
    this.milissegundos += envio.segundos * 1000;
    this.correcoes += envio.correcoes;
    this.paginasOcr += envio.paginasOcr;
    this.figurasAnexadas += envio.figurasAnexadas;
  }
}
