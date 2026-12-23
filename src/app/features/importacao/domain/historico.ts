import type { QuestaoRevisao, Rascunho } from './conferencia';

type Passo = {
  dados: Omit<Rascunho, 'questions'>;
  questoes: (Omit<QuestaoRevisao, 'id' | 'images'> & { chave: number })[];
};

/**
 * Desfazer e refazer da estação. Cada passo guarda o texto, o gabarito, a ordem e os dados da prova. As figuras ficam
 * de fora: anexar e remover figura vale na hora, porque a API guarda o arquivo assim que ele chega.
 *
 * Cada questão recebe uma chave local que sobrevive ao salvamento. Assim, a questão restaurada recupera o id que a
 * API deu depois do passo, e o salvamento seguinte não a confunde com uma nova. A questão que já não existe na tela
 * volta como nova, sem id e sem figuras.
 */
export class HistoricoDoRascunho {
  private readonly chaves = new WeakMap<QuestaoRevisao, number>();
  private proxima = 1;
  private passos: string[] = [];
  private posicao = -1;

  constructor(private readonly limite = 100) {}

  get podeDesfazer() {
    return this.posicao > 0;
  }

  get podeRefazer() {
    return this.posicao >= 0 && this.posicao < this.passos.length - 1;
  }

  /** Começa um histórico novo a partir do rascunho aberto. */
  iniciar(rascunho: Rascunho) {
    this.passos = [this.foto(rascunho)];
    this.posicao = 0;
  }

  /** Guarda o estado atual como passo, se mudou. Um passo novo apaga o que dava para refazer. */
  registrar(rascunho: Rascunho): boolean {
    if (this.posicao < 0) {
      this.iniciar(rascunho);
      return false;
    }
    const foto = this.foto(rascunho);
    if (foto === this.passos[this.posicao]) return false;
    this.passos = [...this.passos.slice(0, this.posicao + 1), foto];
    if (this.passos.length > this.limite) this.passos.shift();
    this.posicao = this.passos.length - 1;
    return true;
  }

  /** Volta um passo no próprio rascunho. Antes, guarda o que ainda não tinha virado passo. */
  desfazer(rascunho: Rascunho): boolean {
    this.registrar(rascunho);
    if (!this.podeDesfazer) return false;
    this.aplicar(rascunho, this.passos[--this.posicao]);
    return true;
  }

  refazer(rascunho: Rascunho): boolean {
    if (this.registrar(rascunho) || !this.podeRefazer) return false;
    this.aplicar(rascunho, this.passos[++this.posicao]);
    return true;
  }

  private chave(q: QuestaoRevisao) {
    let chave = this.chaves.get(q);
    if (chave === undefined) this.chaves.set(q, chave = this.proxima++);
    return chave;
  }

  private foto(rascunho: Rascunho): string {
    const { questions, ...dados } = rascunho;
    const passo: Passo = {
      dados,
      questoes: questions.map(q => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, images, ...resto } = q;
        return { ...resto, alternatives: q.alternatives.map(a => ({ label: a.label, text: a.text })), chave: this.chave(q) };
      }),
    };
    return JSON.stringify(passo);
  }

  private aplicar(rascunho: Rascunho, foto: string) {
    const passo = JSON.parse(foto) as Passo;
    const atuais = new Map(rascunho.questions.map(q => [this.chave(q), q]));
    Object.assign(rascunho, passo.dados);
    rascunho.questions = passo.questoes.map(({ chave, ...q }) => {
      const atual = atuais.get(chave);
      const restaurada: QuestaoRevisao = {
        ...q,
        images: atual?.images ?? [],
        alternatives: q.alternatives.map(a => {
          const imageIds = atual?.alternatives.find(x => x.label === a.label)?.imageIds;
          return imageIds ? { ...a, imageIds } : a;
        }),
      };
      if (atual?.id) restaurada.id = atual.id;
      this.chaves.set(restaurada, chave);
      return restaurada;
    });
  }
}
