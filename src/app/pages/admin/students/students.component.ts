import { alunos as planilha } from 'src/app/shared/exportacao/dados';
import { Component, inject } from '@angular/core';
import { Student } from 'src/app/interfaces/student';
import { StudentService } from 'src/app/service/student/student.service';
import { TabelaPaginada } from 'src/app/shared/tabela-paginada';

@Component({
  selector: 'app-students',
  templateUrl: './students.component.html',
  styleUrls: ['./students.component.scss'],
  standalone: false,
})
export class StudentsComponent {
  readonly exportar = async () => planilha(await this.tabela.todas());

  private readonly service = inject(StudentService);
  readonly displayedColumns = ['registrationNumber', 'name', 'email', 'phone', 'semester'];
  readonly tabela = new TabelaPaginada<Student>(pedido => this.service.listar(pedido));
}
