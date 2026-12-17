import { UserService } from 'src/app/service/auth/user.service';
import { materias as planilha } from 'src/app/shared/exportacao/dados';
import { Component, inject } from '@angular/core';
import { Course } from 'src/app/interfaces/course';
import { CourseService } from 'src/app/service/course/course.service';
import { TabelaPaginada } from 'src/app/shared/tabela-paginada';

@Component({
  selector: 'app-course',
  templateUrl: './course.component.html',
  styleUrls: ['./course.component.scss'],
  standalone: false,
})
export class CourseComponent {
  readonly exportar = async () => planilha(await this.tabela.todas());

  private readonly service = inject(CourseService);
  readonly admin = inject(UserService).admin;
  readonly displayedColumns = ['code', 'name', 'semester','professor.name', ...(this.admin ? ['acoes'] : [])];
  readonly tabela = new TabelaPaginada<Course>(pedido => this.service.listar(pedido));

  deleteCourse(id: number) {
    this.tabela.excluir(this.service.deleteCourse(id));
  }
}
