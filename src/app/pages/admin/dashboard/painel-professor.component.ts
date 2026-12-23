import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ProvasDoProfessorFachada } from 'src/app/features/provas-do-professor/application/provas-do-professor.fachada';

/**
 * Painel do professor: números das próprias provas, agenda e atalhos. O administrador também o abre, como prévia,
 * com as provas que ele montou.
 */
@Component({
  selector: 'app-painel-professor',
  templateUrl: './painel-professor.component.html',
  styleUrls: ['./painel-professor.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProvasDoProfessorFachada],
  standalone: false,
})
export class PainelProfessorComponent {
  readonly provas = inject(ProvasDoProfessorFachada);
  /** Prévia aberta pelo administrador: sem os convites de instituição, que são só de professores. */
  readonly previa = input(false);
}
