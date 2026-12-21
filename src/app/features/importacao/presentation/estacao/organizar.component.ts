import { ChangeDetectorRef, Component, ElementRef, EventEmitter, Output, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { QuestaoRevisao as Questao } from '../../domain/conferencia';
import { localizar, ordenar } from '../../domain/organizacao';

@Component({
  selector: 'app-organizar',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './organizar.component.html',
  styleUrl: './organizar.component.scss',
})
export class OrganizarComponent {
  @ViewChild('janela') janela!: ElementRef<HTMLDialogElement>;
  @Output() aplicar = new EventEmitter<Questao[]>();
  private detector = inject(ChangeDetectorRef);
  lista: Questao[] = [];
  marcadas = new Set<Questao>();
  aba = 'Organizar';
  busca = '';
  troca = '';
  exata = false;
  tema = '';
  inicio = 1;
  arrastada = -1;
  destino = -1;
  alterada = false;
  aviso = '';
  confirmar = false;
  resultados: ReturnType<typeof localizar> = [];

  abrir(questoes: Questao[]) {
    this.lista = structuredClone(questoes);
    this.marcadas.clear();
    this.aba = 'Organizar';
    this.aviso = this.busca = this.troca = this.tema = '';
    this.alterada = this.confirmar = this.exata = false;
    this.inicio = 1;
    this.resultados = [];
    this.janela.nativeElement.showModal();
    this.detector.markForCheck();
  }
  selecionarTodas(ativa: boolean) {
    if (ativa) this.marcadas = new Set(this.lista);
  }
  marcar(q: Questao, ativa: boolean) {
    if (ativa) this.marcadas.add(q);
    else this.marcadas.delete(q);
    this.confirmar = false;
  }
  mover(de: number, para: number) {
    ordenar(this.lista, de, para);
    this.arrastada = this.destino = -1;
    this.registrar('Ordem ajustada. A numeração original foi mantida.');
  }
  registrar(msg: string) {
    this.alterada = true;
    this.aviso = msg;
    this.confirmar = false;
  }
  renumerar() {
    if (!Number.isInteger(this.inicio) || this.inicio < 1 || this.inicio + this.lista.length > 10000) return;
    this.lista.forEach((q, i) => q.number = this.inicio + i);
    this.registrar('Numeração atualizada. Cada questão manteve sua resposta.');
  }
  editar(acao: 'tema' | 'revisar' | 'liberar' | 'excluir') {
    if (!this.marcadas.size) return;
    if (acao === 'excluir') {
      if (!this.confirmar) return;
      this.lista = this.lista.filter(q => !this.marcadas.has(q));
    } else {
      for (const q of this.marcadas) {
        if (acao === 'tema') q.topic = this.tema.trim();
        else q.needsReview = acao === 'revisar';
      }
    }
    this.registrar((acao === 'excluir' ? 'Questões removidas' : 'Questões atualizadas') + ' (' + this.marcadas.size + ').');
    this.marcadas.clear();
  }
  procurar() {
    this.resultados = localizar(this.lista, this.marcadas, this.busca, this.troca, this.exata);
  }
  substituir() {
    this.resultados.forEach(r => r.aplicar());
    this.registrar('Campos alterados (' + this.resultados.length + ').');
    this.busca = this.troca = '';
    this.resultados = [];
    this.aba = 'Organizar';
  }
  get invalida() {
    return this.resultados.some(r => r.nome === 'Texto-base' && (!r.depois.trim() || r.depois.length > 12000));
  }
}
