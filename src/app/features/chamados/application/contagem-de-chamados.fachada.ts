import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, distinctUntilChanged, EMPTY, fromEvent, map, merge, of, Subject, switchMap, timer } from 'rxjs';
import { ChamadosCliente } from '../infrastructure/chamados.cliente';

/** Chamados abertos, para o menu. Consulta a cada minuto, só com a aba visível e enquanto alguém acompanha. */
@Injectable({ providedIn: 'root' })
export class ContagemDeChamadosFachada {
  private readonly cliente = inject(ChamadosCliente);
  private readonly document = inject(DOCUMENT);
  private readonly mudou = new Subject<void>();
  readonly abertos = signal(0);

  acompanhar() {
    const visivel = merge(of(null), fromEvent(this.document, 'visibilitychange')).pipe(
      map(() => this.document.visibilityState !== 'hidden'), distinctUntilChanged(),
      switchMap(v => (v ? timer(0, 60_000) : EMPTY)));
    return merge(visivel, this.mudou).pipe(
      switchMap(() => this.cliente.abertos().pipe(catchError(() => EMPTY))),
    ).subscribe(total => this.abertos.set(total));
  }

  atualizar() {
    this.mudou.next();
  }
}
