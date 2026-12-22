import { inject, Injectable, signal } from '@angular/core';
import { DetalheDaTurma, PlacarDasTurmas, TurmaDaInstituicao } from '../domain/turmas';
import { TurmasDaInstituicaoCliente } from '../infrastructure/turmas-da-instituicao.cliente';

/** Relatório do gestor: turmas da instituição e o detalhe da escolhida. Fornecida pela tela. */
@Injectable()
export class TurmasDaInstituicaoFachada {
  private readonly cliente = inject(TurmasDaInstituicaoCliente);
  readonly turmas = signal<TurmaDaInstituicao[] | null>(null);
  readonly detalhe = signal<DetalheDaTurma | null>(null);
  /** Placar da semana. Nulo se não carregou: a lista de turmas continua. */
  readonly placar = signal<PlacarDasTurmas | null>(null);
  readonly ocupado = signal(false);
  readonly erro = signal('');

  carregar() {
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.placar().subscribe({
      next: placar => this.placar.set(placar),
      error: () => this.placar.set(null),
    });
    this.cliente.listar().subscribe({
      next: lista => {
        this.turmas.set(lista);
        this.ocupado.set(false);
        const atual = this.detalhe()?.turma.id;
        if (atual && lista.some(t => t.turma.id === atual)) this.abrir(atual);
        else this.detalhe.set(null);
      },
      error: () => {
        this.ocupado.set(false);
        this.erro.set('Não foi possível consultar as turmas da instituição.');
      },
    });
  }

  abrir(id: string) {
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.detalhe(id).subscribe({
      next: d => { this.detalhe.set(d); this.ocupado.set(false); },
      error: () => {
        this.ocupado.set(false);
        this.erro.set('Não foi possível abrir a turma. Atualize a lista e tente de novo.');
      },
    });
  }
}
