import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable, Subscription } from 'rxjs';
import { Chamado, Filtros, ItemDaFila, Pessoa } from '../domain/chamado';
import { ChamadosCliente } from '../infrastructure/chamados.cliente';
import { ContagemDeChamadosFachada } from './contagem-de-chamados.fachada';

/** Fila e atendimento de chamados. Fornecida por cada tela. Numa falha, a tela mantém o que foi digitado. */
@Injectable()
export class ChamadosFachada {
  private readonly cliente = inject(ChamadosCliente);
  private readonly contagem = inject(ContagemDeChamadosFachada);
  private consulta?: Subscription;

  readonly fila = signal<ItemDaFila[] | null>(null);
  readonly total = signal(0);
  readonly responsaveis = signal<Pessoa[]>([]);
  readonly chamado = signal<Chamado | null>(null);
  readonly ocupado = signal(false);
  readonly erroAoCarregar = signal('');
  readonly erro = signal('');

  /** Um filtro novo descarta a consulta anterior. */
  listar(filtros: Filtros) {
    this.consulta?.unsubscribe();
    this.ocupado.set(true);
    this.erroAoCarregar.set('');
    this.consulta = this.cliente.fila(filtros).subscribe({
      next: pagina => {
        this.fila.set(pagina.content);
        this.total.set(pagina.totalElements);
        this.ocupado.set(false);
      },
      error: () => {
        this.fila.set(null);
        this.ocupado.set(false);
        this.erroAoCarregar.set('Não foi possível carregar os chamados.');
      },
    });
  }

  carregarResponsaveis() {
    this.cliente.responsaveis().subscribe({ next: lista => this.responsaveis.set(lista), error: () => undefined });
  }

  /** @param silencioso consulta periódica: uma falha não tira o chamado da tela */
  carregar(id: number, silencioso = false) {
    if (silencioso && this.ocupado()) return;
    this.consulta?.unsubscribe();
    this.erroAoCarregar.set('');
    this.consulta = this.cliente.detalhe(id).subscribe({
      next: chamado => {
        this.chamado.set(chamado);
        if (!silencioso) this.erro.set('');
      },
      error: (e: HttpErrorResponse) => {
        if (silencioso) return;
        this.chamado.set(null);
        this.erroAoCarregar.set(e.status === 404 ? 'Chamado não encontrado.' : 'Não foi possível abrir o chamado.');
      },
    });
  }

  responder(texto: string, aguardarAluno: boolean, imagens: File[]) {
    return this.executar(c => this.cliente.responder(c.id, texto.trim(), aguardarAluno, imagens));
  }

  anotar(texto: string) {
    return this.executar(c => this.cliente.anotar(c.id, texto.trim()));
  }

  mudar(campo: 'status' | 'prioridade' | 'responsavel', valor: string | number | null) {
    return this.executar(c => this.cliente.mudar(c.id, campo, valor, c.revisao));
  }

  imagem(anexo: number): Promise<Blob> {
    return firstValueFrom(this.cliente.anexo(this.chamado()!.id, anexo));
  }

  private async executar(pedido: (c: Chamado) => Observable<Chamado>): Promise<boolean> {
    const atual = this.chamado();
    if (!atual || this.ocupado()) return false;
    this.consulta?.unsubscribe();
    this.ocupado.set(true);
    this.erro.set('');
    try {
      this.chamado.set(await firstValueFrom(pedido(atual)));
      this.contagem.atualizar();
      return true;
    } catch (e) {
      const { status, error } = e as HttpErrorResponse;
      this.erro.set(status === 413 ? 'As imagens passaram do tamanho aceito. Envie imagens menores.'
        : [400, 409].includes(status) && error?.message ? error.message
          : 'Não foi possível concluir. O que você escreveu continua aqui. Tente novamente.');
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
}
