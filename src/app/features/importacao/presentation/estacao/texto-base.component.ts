import { ChangeDetectorRef, inject, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { SharedText } from '../../domain/importacao';
import type { QuestaoRevisao } from '../../domain/conferencia';

@Component({
  standalone: true,
  selector: 'app-texto-base',
  imports: [FormsModule],
  templateUrl: './texto-base.component.html',
  styleUrl: './texto-base.component.scss',
})
export class TextoBaseComponent {
  @Input({ required: true }) atual!: QuestaoRevisao;
  @Input({ required: true }) questoes!: QuestaoRevisao[];
  @Output() alterado = new EventEmitter<void>();
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;

  texto = '';
  grupo = '';
  grupos: SharedText[] = [];
  selecionadas = new Set<QuestaoRevisao>();
  removerInicio = false;
  private readonly detector = inject(ChangeDetectorRef);
  private inicial = '';

  get vinculadas() {
    return this.questoes.filter(q => q.sharedText?.groupId === this.atual.sharedText?.groupId)
      .map(q => q.number).join(', ');
  }

  abrir(pdf: string | undefined, campo: HTMLTextAreaElement) {
    const selecao = campo.value.slice(campo.selectionStart, campo.selectionEnd);
    this.inicial = (pdf || selecao).trim();
    const grupos = new Map<string, SharedText>();
    for (const q of this.questoes) if (q.sharedText) grupos.set(q.sharedText.groupId, q.sharedText);
    this.grupos = [...grupos.values()];
    this.escolher(this.atual.sharedText?.groupId ?? '');
    this.dialog.nativeElement.showModal();
    this.detector.markForCheck();
  }

  escolher(id: string) {
    this.grupo = id;
    this.texto = this.grupos.find(g => g.groupId === id)?.text ?? this.inicial;
    this.selecionadas = new Set(this.questoes.filter(q => q === this.atual || q.sharedText?.groupId === id));
    this.removerInicio = false;
  }

  get repetidas() {
    const base = this.texto.trim();
    return base ? [...this.selecionadas].filter(q => q.statement.trimStart().startsWith(base)) : [];
  }

  aplicar() {
    const text = this.texto.trim();
    if (this.selecionadas.size && (!text || text.length > 12000)) return;
    const base = { groupId: this.grupo || crypto.randomUUID(), text };
    if (this.removerInicio) {
      for (const q of this.repetidas) q.statement = q.statement.trimStart().slice(text.length).trimStart();
    }
    for (const q of this.questoes) {
      if (this.selecionadas.has(q)) q.sharedText = base;
      else if (this.grupo && q.sharedText?.groupId === this.grupo) q.sharedText = null;
    }
    this.dialog.nativeElement.close();
    this.alterado.emit();
  }
}
