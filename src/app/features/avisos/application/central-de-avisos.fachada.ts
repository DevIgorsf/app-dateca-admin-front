import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { EMPTY, catchError, distinctUntilChanged, fromEvent, interval, map, merge, of, startWith, switchMap } from 'rxjs';
import { AvisoDoPainel, INTERVALO_POLLING_MS, PreferenciaDeAviso, rotaInterna } from '../domain/aviso';
import { AvisosCliente } from '../infrastructure/avisos.cliente';

/** Central de avisos da conta do painel: contagem, lista, leitura e preferências. Fornecida pela tela. */
@Injectable()
export class CentralDeAvisosFachada {
  private readonly cliente = inject(AvisosCliente);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly naoLidas = signal(0);
  readonly avisos = signal<AvisoDoPainel[] | null>(null);
  readonly preferencias = signal<PreferenciaDeAviso[]>([]);
  readonly salvando = signal(false);
  readonly erro = signal('');

  /** Consulta a contagem a cada minuto, só com a aba visível. */
  acompanhar() {
    merge(of(null), fromEvent(this.document, 'visibilitychange')).pipe(
      map(() => this.document.visibilityState !== 'hidden'),
      distinctUntilChanged(),
      switchMap(visivel => (visivel ? interval(INTERVALO_POLLING_MS).pipe(startWith(0)) : EMPTY)),
      switchMap(() => this.cliente.contarNaoLidas().pipe(catchError(() => EMPTY))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(total => this.naoLidas.set(total));
  }

  carregar(limite = 10) {
    this.erro.set('');
    this.cliente.listar(limite).subscribe({
      next: lista => this.avisos.set(lista),
      error: () => this.erro.set('Não foi possível carregar as notificações.'),
    });
  }

  abrir(aviso: AvisoDoPainel) {
    if (!aviso.lida) {
      this.naoLidas.update(total => Math.max(0, total - 1));
      this.avisos.update(lista => lista?.map(a => (a.id === aviso.id ? { ...a, lida: true } : a)) ?? null);
      this.cliente.marcarLida(aviso.id).subscribe({ error: () => undefined });
    }
    const rota = rotaInterna(aviso.link);
    if (rota) void this.router.navigateByUrl(rota);
  }

  marcarTodas() {
    this.cliente.marcarTodasLidas().subscribe({
      next: () => {
        this.naoLidas.set(0);
        this.avisos.update(lista => lista?.map(a => ({ ...a, lida: true })) ?? null);
      },
      error: () => this.erro.set('Não foi possível marcar as notificações como lidas.'),
    });
  }

  carregarPreferencias() {
    this.cliente.preferencias().subscribe({
      next: lista => this.preferencias.set(lista),
      error: () => this.erro.set('Não foi possível carregar suas preferências.'),
    });
  }

  alternar(p: PreferenciaDeAviso) {
    if (!p.opcional || this.salvando()) return;
    this.salvando.set(true);
    this.erro.set('');
    this.cliente.alterar(p.categoria, !p.ligada).subscribe({
      next: lista => {
        this.preferencias.set(lista);
        this.salvando.set(false);
      },
      error: () => {
        this.salvando.set(false);
        this.erro.set('Não foi possível salvar. Tente novamente.');
      },
    });
  }
}
