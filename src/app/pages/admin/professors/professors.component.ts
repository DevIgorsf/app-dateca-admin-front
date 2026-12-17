import { UserService } from 'src/app/service/auth/user.service';
import { professores as planilha } from 'src/app/shared/exportacao/dados';
import { Component, inject } from '@angular/core';
import { Professor } from 'src/app/interfaces/professor';
import { ProfessorService } from 'src/app/service/professor/professor.service';
import { TabelaPaginada } from 'src/app/shared/tabela-paginada';

@Component({
  selector: 'app-professors',
  templateUrl: './professors.component.html',
  styleUrls: ['./professors.component.scss'],
  standalone: false,
})
export class ProfessorsComponent {
  readonly exportar = async () => planilha(await this.tabela.todas());

  private readonly service = inject(ProfessorService);
  readonly admin = inject(UserService).admin;
  readonly displayedColumns = ['registrationNumber', 'name', 'email', ...(this.admin ? ['acoes'] : [])];
  readonly tabela = new TabelaPaginada<Professor>(pedido => this.service.listar(pedido));

  deleteProfessor(id: number) {
    this.tabela.excluir(this.service.deleteProfessor(id));
  }
}
