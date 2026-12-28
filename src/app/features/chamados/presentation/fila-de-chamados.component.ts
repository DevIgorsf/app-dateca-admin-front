import { DatePipe, KeyValuePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ChamadosFachada } from '../application/chamados.fachada';
import { Filtros, FILTROS, ORDENS, PRIORIDADES, SEM_RESPONSAVEL, STATUS, TIPOS } from '../domain/chamado';

const ler = (p: ParamMap): Filtros => Object.fromEntries(FILTROS.map(f => [f, p.get(f) ?? undefined]));

/** Fila de chamados. Os filtros ficam no endereço, então voltar do chamado mantém a mesma página. */
@Component({
  selector: 'app-fila-de-chamados',
  imports: [DatePipe, KeyValuePipe, MatPaginator, RouterLink],
  providers: [ChamadosFachada],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fila-de-chamados.component.html',
  styleUrl: './chamados.scss',
})
export class FilaDeChamadosComponent {
  readonly fachada = inject(ChamadosFachada);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly tipos = TIPOS;
  readonly status = STATUS;
  readonly prioridades = PRIORIDADES;
  readonly ordens = ORDENS;
  readonly semResponsavel = SEM_RESPONSAVEL;
  readonly naOrdem = () => 0;
  readonly filtros = toSignal(this.rota.queryParamMap.pipe(map(ler)), { requireSync: true });
  readonly pagina = computed(() => Number(this.filtros().page ?? 0));
  readonly tamanho = computed(() => Number(this.filtros().size ?? 20));
  readonly filtrando = computed(() => FILTROS.some(f => !['ordem', 'page', 'size'].includes(f) && !!this.filtros()[f]));

  constructor() {
    this.fachada.carregarResponsaveis();
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe(p => this.fachada.listar(ler(p)));
  }

  filtrar(nome: keyof Filtros, valor: string) {
    this.navegar({ [nome]: valor.trim() || null, page: null });
  }

  paginar(e: PageEvent) {
    this.navegar({ page: e.pageIndex || null, size: e.pageSize });
  }

  limpar() {
    void this.router.navigate([], { relativeTo: this.rota });
  }

  private navegar(queryParams: Record<string, string | number | null>) {
    void this.router.navigate([], { relativeTo: this.rota, queryParams, queryParamsHandling: 'merge' });
  }
}
