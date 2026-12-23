import { CourseService } from 'src/app/service/course/course.service';
import { Component, OnInit, ChangeDetectionStrategy, effect, inject } from '@angular/core';
import { ProfessorService } from 'src/app/service/professor/professor.service';
import { QuestionService } from 'src/app/service/question/question.service';
import { StudentService } from 'src/app/service/student/student.service';
import { ThemeService } from 'src/app/service/theme/theme.service';
import { QuestionResultDTO } from 'src/app/interfaces/QuestionResultaDTO';
import { ChartConfiguration } from 'chart.js';
import { cssToken, themedChartOptions } from 'src/app/shared/charts/chart-theme';
import { DenunciasCliente } from 'src/app/features/denuncias/infrastructure/denuncias.cliente';

/** Painel da administração: conteúdo cadastrado, respostas no banco e o que pede ação. */
@Component({
    selector: 'app-painel-admin',
    templateUrl: './painel-admin.component.html',
    styleUrls: ['./painel-admin.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PainelAdminComponent implements OnInit {
  course: string = '0';
  professor: string = '0';
  question: string = '0';
  student: string = '0';
  questionResultDTO: QuestionResultDTO = { questoesFeitas: 0, questoesCorrect: 0 };
  /** Denúncias de provas de alunos ainda sem decisão; nulo enquanto carrega ou se a consulta falhar. */
  denuncias: number | null = null;

  chartQuestion: ChartConfiguration<'doughnut'> = this.buildChart(0, 0);

  private readonly theme = inject(ThemeService);
  private readonly denunciasCliente = inject(DenunciasCliente);

  constructor(
    private courseService: CourseService,
    private professorService: ProfessorService,
    private questionService: QuestionService,
    private studentService: StudentService
  ) {
    // O gráfico é desenhado em <canvas>: as cores do tema são relidas a cada troca.
    effect(() => {
      this.theme.theme();
      this.updateChartQuestion();
    });
  }

  ngOnInit(): void {
    this.courseService.getCourseData().subscribe(data => {
      this.course = String(data);
    })
    this.professorService.getProfessorData().subscribe(data => {
      this.professor = String(data);
    })
    this.questionService.getQuestionData().subscribe(data => {
      this.question = String(data);
    })
    this.questionService.getQuestionPorcentagem().subscribe(data => {
      this.questionResultDTO = data;
      this.updateChartQuestion();
    })
    this.studentService.getStudentData().subscribe(data => {
      this.student = String(data);
    })
    this.denunciasCliente.listar().subscribe({
      next: provas => this.denuncias = provas.reduce((total, p) => total + p.pendentes, 0),
      error: () => this.denuncias = null,
    });
  }

  get acerto(): number | null {
    const { questoesFeitas, questoesCorrect } = this.questionResultDTO;
    return questoesFeitas > 0 ? Math.round(questoesCorrect / questoesFeitas * 100) : null;
  }

  private updateChartQuestion() {
    const { questoesFeitas, questoesCorrect } = this.questionResultDTO;
    this.chartQuestion = this.buildChart(questoesCorrect, questoesFeitas - questoesCorrect);
  }

  /** Monta o gráfico de rosca com as cores dos tokens CSS em vigor. */
  private buildChart(acertos: number, erros: number): ChartConfiguration<'doughnut'> {
    return {
      type: 'doughnut',
      data: {
        labels: ['Acertos', 'Erros'],
        datasets: [{
          data: [acertos, erros],
          backgroundColor: [cssToken('--app-success'), cssToken('--app-danger')],
          borderColor: cssToken('--app-surface'),
        }],
      },
      options: {
        ...themedChartOptions<'doughnut'>('Respostas no banco de questões'),
        cutout: '55%',
      },
    };
  }
}
