import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RascunhosProfessoresFachada } from '../../application/rascunhos-professores.fachada';
import { Decisao, Destino, podeDecidir, RascunhoPendente } from '../../domain/rascunhos-professores';

@Component({
  selector: 'app-rascunhos-professores',
  imports: [DatePipe, FormsModule, RouterLink],
  providers: [RascunhosProfessoresFachada],
  templateUrl: './rascunhos-professores.component.html',
  styleUrl: './rascunhos-professores.component.scss',
})
export class RascunhosProfessoresComponent {
  private readonly router = inject(Router);
  readonly rascunhos = inject(RascunhosProfessoresFachada);
  readonly podeDecidir = podeDecidir;
  readonly escolhido = signal<RascunhoPendente | null>(null);
  readonly aviso = signal('');
  readonly destinos: { valor: Destino; nome: string; efeito: string }[] = [
    { valor: 'DEVOLVER', nome: 'Devolver ao professor', efeito: 'Vira prova própria. As questões vão para o banco dele e nenhum aluno recebe a prova.' },
    { valor: 'OFICIAL', nome: 'Levar para o banco oficial', efeito: 'O rascunho passa para você revisar, escolher o segmento e publicar na estação.' },
    { valor: 'DESCARTAR', nome: 'Descartar', efeito: 'Encerra o rascunho sem publicar. O professor vê a decisão e a observação.' },
  ];
  decisao: Decisao = { destino: 'DEVOLVER', autorizado: false, observacao: '' };

  constructor() {
    this.rascunhos.carregarPendentes();
  }

  abrir(rascunho: RascunhoPendente, modal: HTMLDialogElement) {
    this.escolhido.set(rascunho);
    this.decisao = { destino: 'DEVOLVER', autorizado: false, observacao: '' };
    this.aviso.set('');
    this.rascunhos.erro.set('');
    modal.showModal();
  }

  confirmar(rascunho: RascunhoPendente, modal: HTMLDialogElement) {
    const { destino } = this.decisao;
    this.rascunhos.decidir(rascunho.id, this.decisao, () => {
      modal.close();
      if (destino === 'OFICIAL') void this.router.navigate(['/admin/importacao'], { queryParams: { rascunho: rascunho.id } });
      else this.aviso.set(destino === 'DEVOLVER' ? 'Prova devolvida ao professor.' : 'Rascunho descartado.');
    });
  }
}
