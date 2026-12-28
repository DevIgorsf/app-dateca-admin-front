import { RascunhosProfessoresComponent } from '../../features/importacao/presentation/professores/rascunhos-professores.component';
import { EditorialComponent } from './question/editorial.component';
import { ExportarComponent } from 'src/app/shared/exportacao/exportar.component';
import { NgModule } from '@angular/core';
import { AsyncPipe, CommonModule, NgFor } from '@angular/common';
import { AdminRoutingModule } from './admin-routing.module';
import { DashboardComponent } from './dashboard/dashboard.component';
import { PainelAdminComponent } from './dashboard/painel-admin.component';
import { PainelProfessorComponent } from './dashboard/painel-professor.component';
import { ProfessorsComponent } from './professors/professors.component';
import { StudentsComponent } from './students/students.component';
import { ProvasComponent } from './provas/provas.component';
import { ProvaDetalheComponent } from './provas/prova-detalhe/prova-detalhe.component';
import { AdminComponent } from './admin.component';
import { NavbarComponent } from 'src/app/shared/navbar/navbar.component';
import { SidebarComponent } from 'src/app/shared/sidebar/sidebar.component';
import { CreateProfessorComponent } from './professors/create-professor/create-professor.component';
import { CourseComponent } from './course/course.component';
import { MessageModule } from 'src/app/shared/message/message.module';
import { UpdateProfessorComponent } from './professors/update-professor/update-professor.component';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { MatPaginatorModule } from '@angular/material/paginator';
import { CreateCourseComponent } from './course/create-course/create-course.component';
import { UpdateCourseComponent } from './course/update-course/update-course.component';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { QuestionComponent } from './question/question.component';
import { CreateQuestionComponent } from './question/create-question/create-question.component';
import { MatSelectModule } from '@angular/material/select';
import { MatCardModule } from '@angular/material/card';
import { CardComponent } from 'src/app/shared/card/card.component';
import { FormTextFieldComponent } from 'src/app/shared/form-text-field/form-text-field.component';
import { MatRadioModule } from '@angular/material/radio';
import { RankingComponent } from './ranking/ranking.component';
import { ProfileComponent } from './profile/profile.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { ProvaRelatorioComponent } from './provas/prova-relatorio/prova-relatorio.component';
import { provideAppCharts } from 'src/app/shared/charts/chart-theme';
import { SegmentoDaProvaComponent } from 'src/app/features/segmentos/presentation/segmento-da-prova.component';
import { GabaritoConferidoComponent } from 'src/app/features/cobertura/presentation/gabarito-conferido.component';
import { ConvitesDaContaComponent } from 'src/app/features/instituicoes/presentation/convites-da-conta.component';
import { ContadorDeChamadosComponent } from 'src/app/features/chamados/presentation/contador-de-chamados.component';
import { SinoDeAvisosComponent } from 'src/app/features/avisos/presentation/sino-de-avisos.component';
import { ModelosDeProvaComponent } from 'src/app/features/montagem/presentation/modelos-de-prova.component';
import { AgendaDoProfessorComponent } from 'src/app/features/provas-do-professor/presentation/agenda-do-professor.component';


@NgModule({
  declarations: [
    DashboardComponent,
    PainelAdminComponent,
    PainelProfessorComponent,
    ProfessorsComponent,
    StudentsComponent,
    ProvasComponent,
    ProvaDetalheComponent,
    CreateProfessorComponent,
    CourseComponent,
    NavbarComponent,
    SidebarComponent,
    CardComponent,
    AdminComponent,
    FormTextFieldComponent,
    UpdateProfessorComponent,
    CreateCourseComponent,
    UpdateCourseComponent,
    QuestionComponent,
    CreateQuestionComponent,
    RankingComponent,
    ProfileComponent,
  ],
  imports: [EditorialComponent, ExportarComponent,
    ProvaRelatorioComponent, SegmentoDaProvaComponent, GabaritoConferidoComponent, RascunhosProfessoresComponent, ConvitesDaContaComponent, ContadorDeChamadosComponent,
    SinoDeAvisosComponent, AgendaDoProfessorComponent, ModelosDeProvaComponent,
    CommonModule,
    AdminRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MessageModule,
    MatFormFieldModule,
    NgFor,
    MatAutocompleteModule,
    MatCardModule,
    MatSelectModule,
    MatChipsModule,
    MatRadioModule,
    MatIconModule,
    AsyncPipe,
    BaseChartDirective
  ],
  providers: [provideAppCharts()],
  exports: [AdminComponent],
})
export class AdminModule { }
