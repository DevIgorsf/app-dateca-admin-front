import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { LinhaDoModelo, ModeloDeProva, Sorteio } from '../domain/montagem';
import { MontagensCliente } from '../infrastructure/montagens.cliente';

/** Casos de uso dos modelos de prova para a tela do montador. Fornecida pela tela. */
@Injectable()
export class ModelosFachada {
  private readonly cliente = inject(MontagensCliente);

  listar(): Promise<ModeloDeProva[]> {
    return firstValueFrom(this.cliente.modelos());
  }

  /** Cria quando não há id; senão grava sobre o modelo existente. */
  salvar(id: string, nome: string, linhas: LinhaDoModelo[]): Promise<ModeloDeProva> {
    return firstValueFrom(id ? this.cliente.salvarModelo(id, nome, linhas) : this.cliente.criarModelo(nome, linhas));
  }

  excluir(id: string): Promise<void> {
    return firstValueFrom(this.cliente.excluirModelo(id));
  }

  sortear(id: string): Promise<Sorteio> {
    return firstValueFrom(this.cliente.sortear(id));
  }

  assuntos(materia: string): Promise<string[]> {
    return firstValueFrom(this.cliente.assuntos(materia));
  }
}
