import { AdminComponent } from './admin.component';
import { NgModule, inject } from '@angular/core';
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
import { UserService } from '../../service/auth/user.service';
import { ActivatedRouteSnapshot, Router, RouterModule, Routes } from '@angular/router';


const adminOnly = () => inject(UserService).admin || inject(Router).parseUrl('/admin/dashboard');
/** O gestor de instituição só vê a área da própria instituição e as próprias notificações. */
const gestorNaPropriaArea = (rota: ActivatedRouteSnapshot) =>
  !inject(UserService).gestor || ['minha-instituicao', 'notificacoes'].includes(rota.routeConfig?.path ?? '')
  || inject(Router).parseUrl('/admin/minha-instituicao');

const routes: Routes = [
  {
    path: '',
    component: AdminComponent,
    canActivateChild: [gestorNaPropriaArea],
    children: [
      {
        path: 'contas',
        title: 'DATECA | Contas e suporte',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/contas/presentation/contas.component').then(m => m.ContasComponent),
      },
      {
        path: 'chamados',
        title: 'DATECA | Chamados',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/chamados/presentation/fila-de-chamados.component').then(m => m.FilaDeChamadosComponent),
      },
      {
        path: 'chamados/:id',
        title: 'DATECA | Chamado',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/chamados/presentation/chamado.component').then(m => m.ChamadoComponent),
      },
      {
        path: 'leads',
        title: 'DATECA | Pedidos de demonstração',
        canActivate: [adminOnly],
        loadComponent: () => import('./leads/leads.component').then(m => m.LeadsComponent),
      },
      {
        path: 'operacao',
        title: 'DATECA | Operação',
        canActivate: [adminOnly],
        loadComponent: () => import('./operacao/operacao.component').then(m => m.OperacaoComponent),
      },
      {
        path: 'segmentos',
        title: 'DATECA | Segmentos',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/segmentos/presentation/segmentos.component').then(m => m.SegmentosComponent),
      },
      {
        path: 'notificacoes',
        title: 'DATECA | Notificações',
        loadComponent: () => import('../../features/avisos/presentation/notificacoes.component').then(m => m.NotificacoesComponent),
      },
      {
        path: 'faculdades',
        title: 'DATECA | Faculdades',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/faculdades/presentation/faculdades.component').then(m => m.FaculdadesComponent),
      },
      {
        path: 'denuncias',
        title: 'DATECA | Denúncias',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/denuncias/presentation/denuncias.component').then(m => m.DenunciasComponent),
      },
      {
        path: 'minha-instituicao',
        title: 'DATECA | Minha instituição',
        canActivate: [() => inject(UserService).gestor || inject(Router).parseUrl('/admin/dashboard')],
        loadComponent: () => import('../../features/instituicoes/presentation/minha-instituicao.component').then(m => m.MinhaInstituicaoComponent),
      },
      {
        path: 'instituicoes',
        title: 'DATECA | Instituições',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/instituicoes/presentation/instituicoes.component').then(m => m.InstituicoesComponent),
      },
      {
        path: 'piloto',
        title: 'DATECA | Piloto',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/piloto/presentation/piloto.component').then(m => m.PilotoComponent),
      },
      {
        path: 'cobertura',
        title: 'DATECA | Cobertura do banco',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/cobertura/presentation/cobertura.component').then(m => m.CoberturaComponent),
      },
      {
        path: 'planos',
        title: 'DATECA | Planos',
        canActivate: [adminOnly],
        loadComponent: () => import('../../features/planos/presentation/planos.component').then(m => m.PlanosComponent),
      },
      {
        path: 'meu-plano',
        title: 'DATECA | Meu plano',
        canActivate: [() => !inject(UserService).admin || inject(Router).parseUrl('/admin/planos')],
        loadComponent: () => import('../../features/planos/presentation/meu-plano.component').then(m => m.MeuPlanoComponent),
      },
      {
        path: 'taxonomia',
        title: 'DATECA | Taxonomia',
        canActivate: [adminOnly],
        loadComponent: () => import('./taxonomia/taxonomia.component').then(m => m.TaxonomiaComponent),
      },
      {
        path: 'turmas',
        title: 'DATECA | Turmas',
        loadComponent: () => import('./turmas/turmas.component').then(m => m.TurmasComponent),
      },
      {
        path: 'ao-vivo',
        title: 'DATECA | Aula ao vivo',
        loadComponent: () => import('../../features/ao-vivo/presentation/aula-ao-vivo.component').then(m => m.AulaAoVivoComponent),
      },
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
        canActivate: [adminOnly],
        component: ProfessorsComponent,
      },
      {
        path: 'professor/adicionar-professor',
        canActivate: [adminOnly],
        component: CreateProfessorComponent,
      },
      {
        path: 'professor/editar-professor/:id',
        canActivate: [adminOnly],
        component: UpdateProfessorComponent,
      },
      {
        path: 'aluno',
        canActivate: [adminOnly],
        component: StudentsComponent,
      },
      {
        path: 'prova',
        canActivate: [adminOnly],
        component: ProvasComponent,
      },
      {
        path: 'minhas-provas',
        title: 'DATECA | Minhas provas',
        // A administração também abre a lista, com as provas que ela mesma montou, como o professor a vê.
        canActivate: [() => !inject(UserService).gestor || inject(Router).parseUrl('/admin/dashboard')],
        loadComponent: () => import('../../features/provas-do-professor/presentation/minhas-provas.component').then(m => m.MinhasProvasComponent),
      },
      {
        path: 'prova/:id/editar',
        // P1: o professor também edita as próprias provas importadas; a API confere a autoria.
        canActivate: [() => !inject(UserService).gestor || inject(Router).parseUrl('/admin/dashboard')],
        canDeactivate: [(editor: {leave: () => Promise<boolean>}) => editor.leave()],
        loadComponent: () =>
          import('../../features/importacao/presentation/estacao/estacao.component').then((m) => m.EstacaoComponent),
      },
      {
        path: 'prova/:id',
        canActivate: [adminOnly],
        component: ProvaDetalheComponent,
      },
      {
        path: 'materia',
        component: CourseComponent,
      },
      {
        path: 'materia/adicionar-materia',
        canActivate: [adminOnly],
        component: CreateCourseComponent,
      },
      {
        path: 'materia/editar-materia/:id',
        canActivate: [adminOnly],
        component: UpdateCourseComponent,
      },
      {
        path: 'montar-prova',
        component: QuestionComponent,
        data: { montar: true },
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
        canMatch: [() => inject(UserService).admin],
        canDeactivate: [(editor: {leave: () => Promise<boolean>}) => editor.leave()],
        loadComponent: () =>
          import('../../features/importacao/presentation/estacao/estacao.component').then((m) => m.EstacaoComponent),
      },
      {
        path: 'importacao',
        title: 'DATECA | Importação',
        loadComponent: () =>
          import('../../features/importacao/presentation/professores/importacao-encerrada.component').then((m) => m.ImportacaoEncerradaComponent),
      },
      {
        // Endereço antigo da revisão, ainda presente em links salvos.
        path: 'importacao/:jobId/revisao',
        redirectTo: ({ params }) => inject(Router).createUrlTree(['/admin/importacao'], { queryParams: { rascunho: params['jobId'] } }),
      },
    ]
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule { }
