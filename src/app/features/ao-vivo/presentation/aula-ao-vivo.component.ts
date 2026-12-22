import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { percentual } from '../domain/aula-ao-vivo';
import { AulaAoVivoFachada } from '../application/aula-ao-vivo.fachada';

/**
 * Tela da aula ao vivo, feita para projetar: a questão em letra grande, quem já respondeu, o resultado com as
 * marcações e o placar. Chega da página de Turmas com a turma e a prova escolhidas.
 */
@Component({
  selector: 'app-aula-ao-vivo',
  imports: [RouterLink],
  providers: [AulaAoVivoFachada],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aula-ao-vivo.component.html',
  styleUrl: './aula-ao-vivo.component.scss',
})
export class AulaAoVivoComponent {
  readonly aula = inject(AulaAoVivoFachada);
  readonly turma: string;
  readonly prova: string | null;
  readonly percentual = percentual;
  private readonly palco = viewChild<ElementRef<HTMLElement>>('palco');

  constructor() {
    const parametros = inject(ActivatedRoute).snapshot.queryParamMap;
    this.turma = parametros.get('turma') ?? '';
    this.prova = parametros.get('prova');
    if (this.turma) this.aula.abrir(this.turma);
  }

  telaCheia() {
    const palco = this.palco()?.nativeElement;
    if (!palco) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void palco.requestFullscreen?.();
  }
}
