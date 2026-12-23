import { computed, inject, Injectable, signal } from '@angular/core';
import { agenda, Filtro, FILTRO_INICIAL, filtrar, ProvaDoProfessor, turmasDasProvas } from '../domain/provas';
import { ProvasDoProfessorCliente } from '../infrastructure/provas-do-professor.cliente';

/** Provas do professor autenticado, com filtros e agenda. Fornecida pela tela. */
@Injectable()
export class ProvasDoProfessorFachada {
  private readonly cliente = inject(ProvasDoProfessorCliente);
  readonly provas = signal<ProvaDoProfessor[] | null>(null);
  readonly filtro = signal<Filtro>(FILTRO_INICIAL);
  readonly ocupado = signal(false);
  readonly erro = signal('');

  readonly filtradas = computed(() => filtrar(this.provas() ?? [], this.filtro()));
  readonly turmas = computed(() => turmasDasProvas(this.provas() ?? []));
  readonly agenda = computed(() => agenda(this.provas() ?? []));

  carregar() {
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.listar().subscribe({
      next: lista => { this.provas.set(lista); this.ocupado.set(false); },
      error: () => {
        this.ocupado.set(false);
        this.erro.set('Não foi possível carregar as suas provas.');
      },
    });
  }

  filtrar(parcial: Partial<Filtro>) {
    this.filtro.update(f => ({ ...f, ...parcial }));
  }

  limpar() {
    this.filtro.set(FILTRO_INICIAL);
  }
}
