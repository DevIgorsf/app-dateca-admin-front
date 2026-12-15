import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PreviewComponent } from './preview.component';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, PreviewComponent],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent {
  readonly answer = signal<number | null>(null);
  readonly options = ['25%', '60%', '75%', '85%'];
  readonly resources = [
    { icon: 'collection', title: 'Banco de questões', text: 'Organize as questões por matéria e prepare quizzes e simulados no formato do Enade.' },
    { icon: 'stars', title: 'Importação com IA', text: 'Envie uma prova em PDF. A IA extrai as questões e você revisa o conteúdo antes de publicar.' },
    { icon: 'graph-up-arrow', title: 'Análise de desempenho', text: 'Veja quantas questões cada aluno acertou e compare os resultados no ranking da prova.' }
  ];
}
