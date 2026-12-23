import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentralDeAvisosFachada } from '../application/central-de-avisos.fachada';
import { haQuantoTempo, iconeDoAviso } from '../domain/aviso';

/** Página da central de avisos do painel: as 50 mais recentes e o que receber. */
@Component({
  selector: 'app-notificacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CentralDeAvisosFachada],
  template: `
    <div class="container-fluid py-3">
      <h1 class="h3 mb-3">Notificações</h1>
      @if (central.erro()) { <div class="alert alert-danger" role="alert">{{ central.erro() }}</div> }

      <div class="row g-3">
        <section class="col-lg-7" aria-labelledby="recentes">
          <div class="card h-100">
            <div class="card-header d-flex align-items-center justify-content-between">
              <h2 id="recentes" class="h6 mb-0">Recentes</h2>
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="central.marcarTodas()"
                [disabled]="!temNaoLidas()">Marcar todas como lidas</button>
            </div>
            @if (central.avisos(); as lista) {
              <ul class="list-group list-group-flush">
                @for (a of lista; track a.id) {
                  <li class="list-group-item list-group-item-action d-flex gap-3" [class.fw-semibold]="!a.lida"
                    role="button" tabindex="0" (click)="central.abrir(a)" (keydown.enter)="central.abrir(a)">
                    <i class="bi fs-5 text-primary" [class]="icone(a.tipo)" aria-hidden="true"></i>
                    <div class="flex-grow-1">
                      <div>@if (!a.lida) { <span class="badge text-bg-primary me-2">nova</span> }{{ a.titulo }}</div>
                      <div class="text-body-secondary fw-normal small">{{ a.mensagem }}</div>
                    </div>
                    <small class="text-body-secondary fw-normal text-nowrap">{{ quando(a.criadaEm) }}</small>
                  </li>
                } @empty {
                  <li class="list-group-item text-body-secondary">Nenhuma notificação por enquanto.</li>
                }
              </ul>
            } @else {
              <p class="p-3 mb-0 text-body-secondary" role="status">Carregando…</p>
            }
          </div>
        </section>

        <section class="col-lg-5" aria-labelledby="receber">
          <div class="card h-100">
            <div class="card-header"><h2 id="receber" class="h6 mb-0">O que receber</h2></div>
            <div class="card-body">
              @for (p of central.preferencias(); track p.categoria) {
                <div class="form-check form-switch mb-2">
                  <input class="form-check-input" type="checkbox" role="switch" [id]="'pref-' + p.categoria"
                    [checked]="p.ligada" [disabled]="!p.opcional || central.salvando()" (change)="central.alternar(p)" />
                  <label class="form-check-label" [for]="'pref-' + p.categoria">
                    {{ p.rotulo }}
                    @if (!p.opcional) { <span class="badge text-bg-light border ms-1">sempre</span> }
                  </label>
                </div>
              } @empty {
                <p class="text-body-secondary mb-0">Sua conta ainda não tem tipos de aviso.</p>
              }
              <p class="small text-body-secondary mt-3 mb-0">
                Os marcados como “sempre” pedem uma ação sua e não podem ser desligados. Notificações lidas somem
                depois de 90 dias; as não lidas, depois de 180.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class NotificacoesComponent {
  readonly central = inject(CentralDeAvisosFachada);
  readonly icone = iconeDoAviso;
  readonly quando = (data: string) => haQuantoTempo(data);

  constructor() {
    this.central.carregar(50);
    this.central.carregarPreferencias();
  }

  temNaoLidas(): boolean {
    return (this.central.avisos() ?? []).some(a => !a.lida);
  }
}
