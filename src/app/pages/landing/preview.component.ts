import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'app-preview',
  templateUrl: './preview.component.html',
  styleUrls: ['./preview.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PreviewComponent {
  readonly periods = [
    { name: 'Últimos 7 dias', labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
      line: 'M0 114 C32 114 40 69 75 74 S115 101 150 86 S196 33 225 40 S268 80 300 66 S342 17 375 28 S420 42 450 12' },
    { name: 'Últimos 6 meses', labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'],
      line: 'M0 76 C35 76 55 111 90 104 S154 40 180 46 S235 85 270 71 S329 33 360 38 S420 65 450 24' }
  ];
  readonly period = signal(this.periods[0]);
}
