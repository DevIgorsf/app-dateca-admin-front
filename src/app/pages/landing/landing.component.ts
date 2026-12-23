import { ContatoComponent } from './contato.component';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PreviewComponent } from './preview.component';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, PreviewComponent, ContatoComponent],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingComponent {
  readonly menu = signal(false);
  readonly questions = [
    { topic: 'Frações', text: 'Quanto é metade de 3/4?', rate: 40 },
    { topic: 'Porcentagem', text: 'Quanto é 15% de 200?', rate: 70 },
    { topic: 'Geometria', text: 'Qual é a área de um quadrado de lado 5 cm?', rate: 90 },
  ];
  readonly selected = signal(this.questions.slice(0, 2));
  readonly report = signal(false);
  toggle(item: (typeof this.questions)[number]) {
    this.selected.update((items) =>
      items.includes(item)
        ? items.filter((i) => i !== item)
        : [...items, item].sort((a, b) => a.rate - b.rate),
    );
  }
}
