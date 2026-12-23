import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Contato, Etapa, etapas, LeadsService } from '../../../service/leads.service';
import { Observable } from 'rxjs';

@Component({
  imports: [FormsModule, DatePipe],
  templateUrl: './leads.component.html',
  styleUrl: './leads.component.scss',
})
export class LeadsComponent {
  private readonly api = inject(LeadsService);
  readonly opcoes = Object.keys(etapas) as Etapa[];
  readonly etapas = etapas;
  readonly contatos = signal<Contato[]>([]);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  filtro: Etapa | '' = '';
  pagina = 0;

  constructor() {
    this.carregar();
  }
  carregar(pagina = this.pagina) {
    this.ocupado.set(true);
    this.erro.set('');
    this.api.listar(pagina, this.filtro).subscribe({
      next: (lista) => {
        if (!lista.length && pagina > 0) {
          this.carregar(pagina - 1);
          return;
        }
        this.pagina = pagina;
        this.contatos.set(lista);
        this.ocupado.set(false);
      },
      error: () => {
        this.contatos.set([]);
        this.falha('Não foi possível carregar os contatos.');
      },
    });
  }
  alterar(c: Contato, select: HTMLSelectElement) {
    const etapa = select.value as Etapa;
    select.value = c.situacao;
    this.salvar(this.api.alterar(c.id, etapa));
  }
  excluir(c: Contato) {
    if (confirm('Excluir definitivamente a solicitação de ' + c.nome + ' e os dados de contato?'))
      this.salvar(this.api.excluir(c.id));
  }
  private salvar(acao: Observable<void>) {
    this.ocupado.set(true);
    acao.subscribe({
      next: () => this.carregar(),
      error: () => this.falha('Não foi possível confirmar a alteração. Atualize a lista.'),
    });
  }
  private falha(mensagem: string) {
    this.erro.set(mensagem);
    this.ocupado.set(false);
  }
}
