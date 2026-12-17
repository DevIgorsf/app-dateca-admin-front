import { Component, inject, input, signal } from '@angular/core';
import { NotificationService } from '../../service/notification.service';
import { Planilha, baixar, csv, xlsx } from './planilha';

@Component({
  selector: 'app-exportar',
  template: `
    <div class="btn-group" role="group" aria-label="Exportar dados" [attr.aria-busy]="ocupado()">
      @for (tipo of formatos; track tipo) {
        <button type="button" class="btn btn-sm btn-outline-primary" [disabled]="ocupado()"
                [attr.aria-label]="'Exportar em ' + tipo" (click)="exportar(tipo)">
          <i class="bi bi-download" aria-hidden="true"></i> {{ tipo }}
        </button>
      }
    </div>
    @if (ocupado()) { <small class="ms-2" role="status">Exportando…</small> }
  `,
})
export class ExportarComponent {
  readonly dados = input.required<() => Planilha | Promise<Planilha>>();
  readonly ocupado = signal(false);
  readonly formatos = ['CSV', 'XLSX'] as const;
  private readonly avisos = inject(NotificationService);

  async exportar(tipo: 'CSV' | 'XLSX') {
    this.ocupado.set(true);
    try {
      const dados = await this.dados()();
      if (!dados.linhas.length) {
        this.avisos.error('Não há registros para exportar.');
        return;
      }
      const arquivo = tipo === 'CSV' ? new Blob([csv(dados)], { type: 'text/csv;charset=utf-8' }) : await xlsx(dados);
      baixar(arquivo, dados.nome + '.' + tipo.toLowerCase());
    } catch {
      this.avisos.error('Não foi possível concluir a exportação. Tente novamente.');
    } finally {
      this.ocupado.set(false);
    }
  }
}
