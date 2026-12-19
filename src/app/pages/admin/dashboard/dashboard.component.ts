import { UserService } from 'src/app/service/auth/user.service';
import { CourseService } from 'src/app/service/course/course.service';
import { Component, OnInit, ChangeDetectionStrategy, effect, inject } from '@angular/core';
import { ProfessorService } from 'src/app/service/professor/professor.service';
import { QuestionService } from 'src/app/service/question/question.service';
import { StudentService } from 'src/app/service/student/student.service';
import { ThemeService } from 'src/app/service/theme/theme.service';
import { QuestionResultDTO } from 'src/app/interfaces/QuestionResultaDTO';
import { ChartConfiguration } from 'chart.js';
import { cssToken, themedChartOptions } from 'src/app/shared/charts/chart-theme';

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.component.html',
    styleUrls: ['./dashboard.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class DashboardComponent implements OnInit {
  readonly admin = inject(UserService).admin;
  course: string = '0';
  professor: string = '0';
  question: string = '0';
  student: string = '0';
  questionResultDTO: QuestionResultDTO = { questoesFeitas: 0, questoesCorrect: 0 };

  chartQuestion: ChartConfiguration<'doughnut'> = this.buildChart(0, 0);

  private readonly theme = inject(ThemeService);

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
    if (!this.admin) return;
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
