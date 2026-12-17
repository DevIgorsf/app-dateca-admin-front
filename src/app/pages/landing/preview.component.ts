import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'app-preview',
  templateUrl: './preview.component.html',
  styleUrls: ['./preview.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PreviewComponent {
  readonly exams = [
    {
      name: 'Matemática', students: 32, questions: 20, average: 14,
      topics: [
        { name: 'Frações', rate: 45 }, { name: 'Porcentagem', rate: 65 },
        { name: 'Geometria', rate: 80 }, { name: 'Equações', rate: 90 }
      ]
    },
    {
      name: 'Português', students: 28, questions: 16, average: 12,
      topics: [
        { name: 'Concordância', rate: 56 }, { name: 'Pontuação', rate: 72 },
        { name: 'Interpretação', rate: 82 }, { name: 'Ortografia', rate: 90 }
      ]
    }
  ];
  readonly exam = signal(this.exams[0]);
}
