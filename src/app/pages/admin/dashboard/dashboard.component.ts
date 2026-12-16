import { CourseService } from 'src/app/service/course/course.service';
import { Component, OnInit, ChangeDetectionStrategy, effect, inject } from '@angular/core';
import { ProfessorService } from 'src/app/service/professor/professor.service';
import { QuestionService } from 'src/app/service/question/question.service';
import { StudentService } from 'src/app/service/student/student.service';
import { ThemeService } from 'src/app/service/theme/theme.service';
import { QuestionResultDTO } from 'src/app/interfaces/QuestionResultaDTO';

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.component.html',
    styleUrls: ['./dashboard.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class DashboardComponent implements OnInit {
  course: string = '0';
  professor: string = '0';
  question: string = '0';
  student: string = '0';
  questionResultDTO: QuestionResultDTO = { questoesFeitas: 0, questoesCorrect: 0 };

  chartQuestion = this.buildChart('Questões', 0, 0);

  private readonly theme = inject(ThemeService);

  constructor(
    private courseService: CourseService,
    private professorService: ProfessorService,
    private questionService: QuestionService,
    private studentService: StudentService
  ) {
    // O CanvasJS desenha em <canvas>, então CSS não alcança o gráfico: as cores
    // precisam ser reinjetadas em JavaScript a cada troca de tema. Antes elas
    // eram fixas ('#56585D' de fundo, título branco), o que sumia no claro.
    effect(() => {
      this.theme.theme();
      this.updateChartQuestion();
    });
  }

  ngOnInit(): void {
    this.courseService.getCourseData().subscribe(data => {
      this.course = data;
    })
    this.professorService.getProfessorData().subscribe(data => {
      this.professor = data;
    })
    this.questionService.getQuestionData().subscribe(data => {
      this.question = data;
    })
    this.questionService.getQuestionPorcentagem().subscribe(data => {
      this.questionResultDTO = data;
      this.updateChartQuestion();
    })
    this.studentService.getStudentData().subscribe(data => {
      this.student = data;
    })
  }

  private updateChartQuestion() {
    const { questoesFeitas, questoesCorrect } = this.questionResultDTO;
    this.chartQuestion = this.buildChart('Questões', questoesCorrect, questoesFeitas - questoesCorrect);
  }

  /** Monta as opções do CanvasJS lendo as cores dos tokens CSS em vigor. */
  private buildChart(title: string, acertos: number, erros: number) {
    return {
      animationEnabled: true,
      backgroundColor: 'transparent',
      title: {
        text: title,
        fontSize: 18,
        fontWeight: 'normal',
        fontFamily: 'Roboto, sans-serif',
        color: this.token('--app-text'),
      },
      data: [
        {
          type: 'pie',
          indexLabelPlacement: 'inside',
          indexLabel: '{label}: {y}',
          indexLabelFontColor: '#ffffff',
          indexLabelFontFamily: 'Roboto, sans-serif',
          dataPoints: [
            { label: 'Acertos', y: acertos, color: this.token('--app-success') },
            { label: 'Erros', y: erros, color: this.token('--app-danger') },
          ],
        },
      ],
    };
  }

  private token(name: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
}
