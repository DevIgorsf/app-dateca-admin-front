import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentralDeAvisosFachada } from '../application/central-de-avisos.fachada';
import { AvisoDoPainel, haQuantoTempo, iconeDoAviso, rotuloDoSino } from '../domain/aviso';

/** Sino da navbar do painel. A lista é buscada ao abrir. */
@Component({
  selector: 'app-sino-de-avisos',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CentralDeAvisosFachada],
  template: `
    <button type="button" class="sino" (click)="alternar()" [attr.aria-expanded]="aberto()"
      aria-controls="avisos-do-painel" [attr.aria-label]="rotulo()" [title]="rotulo()">
      <i class="bi bi-bell" aria-hidden="true"></i>
      @if (central.naoLidas() > 0) {
        <span class="contador" aria-hidden="true">{{ central.naoLidas() > 99 ? '99+' : central.naoLidas() }}</span>
      }
    </button>

    @if (aberto()) {
      <div id="avisos-do-painel" class="painel" role="region" aria-label="Notificações">
        <div class="cabecalho">
          <h2>Notificações</h2>
          @if (central.naoLidas() > 0) {
            <button type="button" class="link" (click)="central.marcarTodas()">Marcar todas como lidas</button>
          }
        </div>
        @if (central.erro()) {
          <p class="vazio" role="alert">{{ central.erro() }}</p>
        } @else if (central.avisos(); as lista) {
          <ul>
            @for (a of lista; track a.id) {
              <li>
                <button type="button" class="item" [class.item--nova]="!a.lida" (click)="abrir(a)">
                  <i class="bi" [class]="icone(a.tipo)" aria-hidden="true"></i>
                  <span class="texto">
                    <span class="titulo">@if (!a.lida) { <span class="visually-hidden">Nova: </span> }{{ a.titulo }}</span>
                    <span class="mensagem">{{ a.mensagem }}</span>
                    <span class="quando">{{ quando(a.criadaEm) }}</span>
                  </span>
                </button>
              </li>
            } @empty {
              <li class="vazio">Nada por aqui. Avisamos quando um aluno entrar na turma, chegarem respostas ou algo pedir sua atenção.</li>
            }
          </ul>
        } @else {
          <p class="vazio" role="status">Carregando…</p>
        }
        <a class="rodape" routerLink="/admin/notificacoes" (click)="aberto.set(false)">Ver todas e escolher o que receber</a>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    .sino { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px;
      color: var(--app-text-muted); background: transparent; border: 1px solid transparent; border-radius: var(--app-radius-sm);
      font-size: 1.25rem; cursor: pointer; }
    .sino:hover { background: var(--app-surface-hover); color: var(--app-text); }
    .sino:focus-visible { outline: none; box-shadow: var(--app-ring); }
    .contador { position: absolute; top: 2px; right: 0; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 999px;
      background: var(--app-danger, #dc3545); color: #fff; font-size: 0.6875rem; font-weight: 700; line-height: 18px; text-align: center; }
    .painel { position: absolute; top: calc(100% + 0.5rem); right: 0; z-index: 1050; width: min(380px, 92vw);
      max-height: 70vh; overflow: auto; background: var(--app-surface); color: var(--app-text);
      border: 1px solid var(--app-border); border-radius: var(--app-radius); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18); }
    .cabecalho { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--app-border); }
    h2 { margin: 0; font-size: 1rem; font-weight: 600; }
    ul { list-style: none; margin: 0; padding: 0; }
    .item { display: flex; gap: 0.75rem; width: 100%; padding: 0.75rem 1rem; text-align: left; background: none; border: 0;
      border-bottom: 1px solid var(--app-border); color: inherit; cursor: pointer; }
    .item:hover, .item:focus-visible { background: var(--app-surface-hover); outline: none; }
    .item--nova { background: color-mix(in srgb, var(--app-brand) 7%, transparent); }
    .item--nova .titulo { font-weight: 600; }
    .item > i { font-size: 1.125rem; color: var(--app-brand); }
    .texto { display: flex; flex-direction: column; gap: 0.125rem; min-width: 0; }
    .mensagem { color: var(--app-text-muted); font-size: 0.875rem; }
    .quando { color: var(--app-text-subtle, var(--app-text-muted)); font-size: 0.75rem; }
    .vazio { padding: 1rem; margin: 0; color: var(--app-text-muted); font-size: 0.875rem; }
    .link { padding: 0; background: none; border: 0; color: var(--app-brand); font-size: 0.8125rem; text-decoration: underline; cursor: pointer; }
    .rodape { display: block; padding: 0.75rem 1rem; font-size: 0.875rem; color: var(--app-brand); text-align: center; }
  `,
})
export class SinoDeAvisosComponent {
  readonly central = inject(CentralDeAvisosFachada);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly aberto = signal(false);
  readonly icone = iconeDoAviso;
  readonly quando = (data: string) => haQuantoTempo(data);

  constructor() {
    this.central.acompanhar();
  }

  rotulo(): string {
    return rotuloDoSino(this.central.naoLidas());
  }

  alternar() {
    this.aberto.update(a => !a);
    if (this.aberto()) this.central.carregar();
  }

  abrir(aviso: AvisoDoPainel) {
    this.aberto.set(false);
    this.central.abrir(aviso);
  }

  @HostListener('document:click', ['$event'])
  fecharAoClicarFora(evento: MouseEvent) {
    if (this.aberto() && !this.host.nativeElement.contains(evento.target as Node)) this.aberto.set(false);
  }

  @HostListener('document:keydown.escape')
  fecharComEsc() {
    this.aberto.set(false);
  }
}
