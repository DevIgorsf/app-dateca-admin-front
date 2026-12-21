import { DatePipe } from '@angular/common';
import { Component, effect, inject, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SegmentosFachada } from '../application/segmentos.fachada';
import { DadosSegmento, dadosValidos, proximaOrdem, situacoesPossiveis } from '../domain/segmento';

@Component({
  selector: 'app-segmentos',
  imports: [FormsModule, DatePipe],
  providers: [SegmentosFachada],
  templateUrl: './segmentos.component.html',
  styleUrl: './segmentos.component.scss',
})
export class SegmentosComponent {
  readonly segmentos = inject(SegmentosFachada);
  readonly situacoesPossiveis = situacoesPossiveis;
  readonly dadosValidos = dadosValidos;
  dados: DadosSegmento = { nome: '', descricao: '', ordem: 1, situacao: 'RASCUNHO' };
  readonly nomes: Record<string, string> = {
    RASCUNHO: 'Rascunho', ATIVO: 'Ativo', INATIVO: 'Inativo', CRIAR: 'Criação', EDITAR: 'Edição', EXCLUIR: 'Exclusão',
    PROVA_ENTROU: 'Prova recebida', PROVA_SAIU: 'Prova transferida',
  };
  readonly efeitos: Record<string, string> = {
    RASCUNHO: 'Só a administração vê. Use para preparar o conteúdo.',
    ATIVO: 'Disponível para os usuários e para contratação quando os planos forem lançados.',
    INATIVO: 'Não aceita novas contratações. Quem já tem acesso continua usando.',
  };

  constructor() {
    effect(() => {
      const s = this.segmentos.selecionado();
      const ordem = proximaOrdem(this.segmentos.lista());
      untracked(() => {
        this.dados = s ? { nome: s.nome, descricao: s.descricao, ordem: s.ordem, situacao: s.situacao }
          : { nome: '', descricao: '', ordem, situacao: 'RASCUNHO' };
      });
    });
    this.segmentos.carregar();
  }

  excluir(modal: HTMLDialogElement) {
    modal.close();
    this.segmentos.excluir();
  }
}
