import { AdminComponent } from './admin.component';
import { NgModule } from '@angular/core';
import { DashboardComponent } from './dashboard/dashboard.component';
import { ProfessorsComponent } from './professors/professors.component';
import { StudentsComponent } from './students/students.component';
import { ProvasComponent } from './provas/provas.component';
import { ProvaDetalheComponent } from './provas/prova-detalhe/prova-detalhe.component';

import { CourseComponent } from './course/course.component';
import { CreateProfessorComponent } from './professors/create-professor/create-professor.component';
import { UpdateProfessorComponent } from './professors/update-professor/update-professor.component';
import { CreateCourseComponent } from './course/create-course/create-course.component';
import { UpdateCourseComponent } from './course/update-course/update-course.component';
import { QuestionComponent } from './question/question.component';
import { CreateQuestionComponent } from './question/create-question/create-question.component';
import { RankingComponent } from './ranking/ranking.component';
import { ProfileComponent } from './profile/profile.component';
import { RouterModule, Routes } from '@angular/router';


const routes: Routes = [
  {
    path: '',
    component: AdminComponent,
    children: [
      {
        path: 'dashboard',
        component: DashboardComponent,
      },
      {
        path: 'perfil',
        component: ProfileComponent,
      },
      {
        path: 'professor',
        component: ProfessorsComponent,
      },
      {
        path: 'professor/adicionar-professor',
        component: CreateProfessorComponent,
      },
      {
        path: 'professor/editar-professor/:id',
        component: UpdateProfessorComponent,
      },
      {
        path: 'aluno',
        component: StudentsComponent,
      },
      {
        path: 'prova',
        component: ProvasComponent,
      },
      {
        path: 'prova/:id/editar',
        canDeactivate: [(editor: {leave: () => Promise<boolean>}) => editor.leave()],
        loadComponent: () =>
          import('./importacao/estacao/estacao.component').then((m) => m.EstacaoComponent),
      },
      {
        path: 'prova/:id',
        component: ProvaDetalheComponent,
      },
      {
        path: 'materia',
        component: CourseComponent,
      },
      {
        path: 'materia/adicionar-materia',
        component: CreateCourseComponent,
      },
      {
        path: 'materia/editar-materia/:id',
        component: UpdateCourseComponent,
      },
      {
        path: 'questao',
        component: QuestionComponent,
      },
      {
        path: 'questao/adicionar-questao',
        component: CreateQuestionComponent,
      },
      {
        path: 'questao/editar-questao/:id',
        component: CreateQuestionComponent,
      },
      {
        path: 'ranking',
        component: RankingComponent,
      },
      {
        path: 'desempenho',
        title: 'Dateca | Desempenho por tópico',
        loadComponent: () =>
          import('./desempenho/desempenho-turma.component').then((m) => m.DesempenhoTurmaComponent),
      },
      {
        path: 'importacao',
        canDeactivate: [(editor: {leave: () => Promise<boolean>}) => editor.leave()],
        loadComponent: () =>
          import('./importacao/estacao/estacao.component').then((m) => m.EstacaoComponent),
      },
      {
        path: 'importacao/:jobId/revisao',
        loadComponent: () =>
          import('./importacao/revisao/importacao-revisao.component').then((m) => m.ImportacaoRevisaoComponent),
      },
    ]
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule { }
