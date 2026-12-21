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
    { icon: 'collection', title: 'Banco de questões', text: 'Encontre questões avulsas ou de provas anteriores e selecione as que vão entrar na nova avaliação.' },
    { icon: 'pencil-square', title: 'Questões próprias', text: 'Cadastre suas questões e combine com as do banco oficial. Só você as encontra na busca.' },
    { icon: 'shuffle', title: 'Regras da prova', text: 'Limite o tempo de resposta e embaralhe a ordem das alternativas para cada aluno.' },
    { icon: 'clipboard-data', title: 'Relatório por prova', text: 'Consulte a média e a mediana de acertos e identifique as questões que geraram mais erros.' },
    { icon: 'bar-chart', title: 'Desempenho por tópico', text: 'Filtre por prova e período para descobrir em quais conteúdos a turma tem mais dificuldade.' },
    { icon: 'download', title: 'Exportação de resultados', text: 'Baixe o relatório, o ranking da prova ou os dados por tópico em CSV ou Excel.' }
  ];
}
