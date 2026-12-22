import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { motivoValido, ProvaDenunciada } from '../domain/denuncia';
import { DenunciasCliente } from '../infrastructure/denuncias.cliente';

/** Fila de denúncias de provas de alunos. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class DenunciasFachada {
  private readonly cliente = inject(DenunciasCliente);
  readonly lista = signal<ProvaDenunciada[]>([]);
  readonly carregou = signal(false);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  carregar() {
    this.ocupado.set(true);
    this.cliente.listar().subscribe({
      next: provas => {
        this.lista.set(provas);
        this.carregou.set(true);
        this.ocupado.set(false);
      },
      error: e => this.falha(e, 'Não foi possível consultar as denúncias. Tente novamente.'),
    });
  }

  retirar(prova: ProvaDenunciada, motivo: string) {
    if (motivoValido(motivo)) {
      this.decidir(this.cliente.retirar(prova.id, motivo), `${prova.titulo} foi retirada. O autor recebeu um aviso com o motivo.`);
    }
  }

  restaurar(prova: ProvaDenunciada) {
    this.decidir(this.cliente.restaurar(prova.id), `${prova.titulo} voltou a ficar disponível.`);
  }

  arquivar(prova: ProvaDenunciada) {
    this.decidir(this.cliente.arquivar(prova.id), `Denúncias de ${prova.titulo} arquivadas. A prova continua disponível.`);
  }

  private decidir(pedido: Observable<void>, aviso: string) {
    if (this.ocupado()) return;
    this.aviso.set('');
    this.erro.set('');
    this.ocupado.set(true);
    pedido.subscribe({
      next: () => {
        this.aviso.set(aviso);
        this.carregar();
      },
      error: e => this.falha(e, 'Não foi possível registrar a decisão. Atualize a lista e tente de novo.'),
    });
  }

  private falha(e: HttpErrorResponse, padrao: string) {
    this.ocupado.set(false);
    this.erro.set(e.status === 409 && e.error?.message ? e.error.message : padrao);
  }
}
