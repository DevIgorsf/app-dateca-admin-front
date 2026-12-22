import type { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ATUALIZACAO_MS, Painel } from '../domain/aula-ao-vivo';
import { AulaAoVivoCliente } from '../infrastructure/aula-ao-vivo.cliente';

/**
 * Conduz a aula ao vivo de uma turma. Enquanto a aula está aberta, consulta a cada dois segundos para mostrar quem já
 * respondeu. Fornecida pela tela, que encerra a consulta ao sair.
 */
@Injectable()
export class AulaAoVivoFachada {
  private readonly cliente = inject(AulaAoVivoCliente);
  readonly painel = signal<Painel | null>(null);
  /** Falso até a primeira consulta responder. */
  readonly carregado = signal(false);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  private turma = '';
  private relogio?: ReturnType<typeof setInterval>;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.parar());
  }

  abrir(turma: string) {
    this.turma = turma;
    this.consultar();
    this.parar();
    this.relogio = setInterval(() => this.consultar(), ATUALIZACAO_MS);
  }

  iniciar(prova: string) {
    this.enviar(this.cliente.iniciar(this.turma, prova));
  }

  revelar() {
    const p = this.painel();
    if (p) this.enviar(this.cliente.revelar(this.turma, p.numero));
  }

  proxima() {
    const p = this.painel();
    if (p) this.enviar(this.cliente.proxima(this.turma, p.numero));
  }

  encerrar() {
    this.enviar(this.cliente.encerrar(this.turma), true);
  }

  private consultar() {
    // Não sobrescreve o placar final, que só existe na resposta do encerramento.
    if (this.ocupado() || this.painel()?.fase === 'ENCERRADA') return;
    this.cliente.atual(this.turma).subscribe({
      next: p => {
        if (this.painel()?.fase === 'ENCERRADA') return;
        this.painel.set(p);
        this.carregado.set(true);
      },
      error: (e: HttpErrorResponse) => {
        this.carregado.set(true);
        if (e.status === 403 || e.status === 404) {
          this.parar();
          this.erro.set('Turma não encontrada entre as suas.');
        }
      },
    });
  }

  private enviar(pedido: Observable<Painel>, final = false) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    pedido.subscribe({
      next: p => {
        this.painel.set(p);
        this.ocupado.set(false);
        if (final) this.parar();
      },
      error: (e: HttpErrorResponse) => {
        this.ocupado.set(false);
        this.erro.set(e.error?.message || 'Não foi possível concluir. Tente de novo.');
      },
    });
  }

  private parar() {
    if (this.relogio) clearInterval(this.relogio);
    this.relogio = undefined;
  }
}
