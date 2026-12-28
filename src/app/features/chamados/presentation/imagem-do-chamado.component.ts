import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { ChamadosFachada } from '../application/chamados.fachada';

@Component({
  selector: 'app-imagem-do-chamado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (endereco(); as url) { <a [href]="url" target="_blank" rel="noopener"><img [src]="url" [alt]="descricao()"></a> }
    @else if (falhou()) { <button type="button" class="btn btn-link p-0" (click)="carregar()">Imagem não carregada. Tentar de novo</button> }
    @else { <span role="status">Carregando imagem…</span> }`,
  styles: `
    :host { display: inline-block; margin: .5rem .5rem 0 0 }
    img { max-width: 100%; max-height: 14rem; border: 1px solid var(--app-border); border-radius: var(--app-radius-sm) }
  `,
})
export class ImagemDoChamadoComponent implements OnInit {
  private readonly fachada = inject(ChamadosFachada);
  readonly anexo = input.required<number>();
  readonly descricao = input.required<string>();
  readonly endereco = signal('');
  readonly falhou = signal(false);
  private saiu = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.saiu = true;
      if (this.endereco()) URL.revokeObjectURL(this.endereco());
    });
  }

  ngOnInit() {
    void this.carregar();
  }

  async carregar() {
    this.falhou.set(false);
    try {
      const imagem = await this.fachada.imagem(this.anexo());
      if (!this.saiu) this.endereco.set(URL.createObjectURL(imagem));
    } catch {
      this.falhou.set(true);
    }
  }
}
