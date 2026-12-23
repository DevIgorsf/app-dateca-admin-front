import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { UserService } from 'src/app/service/auth/user.service';

export type Visao = 'admin' | 'professor';

/**
 * Início do painel. O professor vê o próprio painel; o administrador vê o da gestão e pode trocar para a visão do
 * professor, com as provas que ele montou. A visão fica no endereço (?visao=professor) para o voltar do navegador.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class DashboardComponent {
  readonly admin = inject(UserService).admin;
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly pedida = toSignal(this.rota.queryParamMap.pipe(map(p => p.get('visao'))), { initialValue: null });

  readonly visao = computed<Visao>(() => !this.admin || this.pedida() === 'professor' ? 'professor' : 'admin');

  trocar(visao: Visao) {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { visao: visao === 'professor' ? 'professor' : null },
    });
  }
}
