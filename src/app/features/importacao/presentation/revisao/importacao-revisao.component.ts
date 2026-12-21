import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RevisaoRascunho } from '../../application/revisao-rascunho';
import {
  AlternativeDraftView,
  ExamDraftReviewView,
  QuestionDraftView,
  QuestionImageView,
  UpdateExamDraftCommand,
} from '../../domain/importacao';
import { QuestaoDraftEditorComponent } from './questao-draft-editor/questao-draft-editor.component';

@Component({
  selector: 'app-importacao-revisao',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    QuestaoDraftEditorComponent,
  ],
  providers: [RevisaoRascunho],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './importacao-revisao.component.html',
  styleUrls: ['./importacao-revisao.component.scss'],
})
export class ImportacaoRevisaoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly revisao = inject(RevisaoRascunho);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly carregando = this.revisao.carregando;
  readonly salvando = this.revisao.salvando;
  readonly publicando = this.revisao.publicando;
  readonly erro = this.revisao.erro;
  readonly provaId = this.revisao.provaId;
  readonly publicado = this.revisao.publicado;
  readonly paraAlunos = signal(false);

  jobId!: string;
  metadataForm!: FormGroup;
  questoesForm!: FormArray;
  private imagensPorQuestao = new Map<string, QuestionImageView[]>();

  ngOnInit(): void {
    this.jobId = this.route.snapshot.paramMap.get('jobId')!;

    this.metadataForm = this.fb.group({
      title: ['', Validators.required],
      institution: [''],
      year: [null],
      edition: [''],
      subjectArea: [''],
    });
    this.questoesForm = this.fb.array([]);

    this.revisao.carregar(this.jobId).subscribe(draft => this.preencherFormulario(draft));
  }

  get questoesArray(): FormGroup[] {
    return this.questoesForm.controls as FormGroup[];
  }

  get prontaParaPublicar(): boolean {
    if (this.questoesArray.length === 0) {
      return false;
    }
    if (this.paraAlunos() && this.questoesArray.every(q => q.get('annulled')?.value)) {
      return false;
    }
    return this.questoesArray.every((questao) => {
      const alternatives = questao.get('alternatives') as FormArray;
      const enunciadoPreenchido = !!(questao.get('statement')?.value ?? '').trim();
      const alternativasValidas = alternatives.controls
        .filter((alternativa) => !!(alternativa.get('text')?.value ?? '').trim()).length >= 2;
      if (this.paraAlunos() && !questao.get('annulled')?.value) {
        const labels = alternatives.controls.map(a => a.get('label')?.value);
        return enunciadoPreenchido && alternativasValidas && alternatives.valid
          && labels.every(l => /^[A-E]$/.test(l)) && new Set(labels).size === labels.length
          && labels.includes(questao.get('correctAlternativeLabel')?.value);
      }
      return enunciadoPreenchido && alternativasValidas;
    });
  }

  imagensDaQuestao(questionId: string): QuestionImageView[] {
    return this.imagensPorQuestao.get(questionId) ?? [];
  }

  removerQuestao(index: number): void {
    this.questoesForm.removeAt(index);
  }

  salvarRascunho(): void {
    this.revisao.salvar(this.jobId, this.montarComando());
  }

  publicar(): void {
    if (this.prontaParaPublicar) this.revisao.publicar(this.jobId, this.montarComando(), this.paraAlunos());
  }

  voltarParaImportacao(): void {
    this.router.navigate(['/admin/importacao']);
  }

  private preencherFormulario(draft: ExamDraftReviewView): void {
    this.metadataForm.patchValue({
      title: draft.title,
      institution: draft.institution,
      year: draft.year,
      edition: draft.edition,
      subjectArea: draft.subjectArea,
    });

    this.questoesForm.clear();
    this.imagensPorQuestao.clear();
    draft.questions.forEach((questao) => {
      this.imagensPorQuestao.set(questao.id, questao.images);
      this.questoesForm.push(this.criarQuestaoGroup(questao));
    });
  }

  private criarQuestaoGroup(questao: QuestionDraftView): FormGroup {
    return this.fb.group({
      id: [questao.id],
      number: [questao.number],
      statement: [questao.statement, Validators.required],
      annulled: [questao.annulled],
      correctAlternativeLabel: [questao.correctAlternativeLabel],
      sourcePageNumber: [questao.sourcePageNumber],
      needsReview: [questao.needsReview],
      alternatives: this.fb.array(questao.alternatives.map((alternativa) => this.criarAlternativaGroup(alternativa))),
    });
  }

  private criarAlternativaGroup(alternativa?: AlternativeDraftView): FormGroup {
    return this.fb.group({
      label: [alternativa?.label ?? '', Validators.required],
      text: [alternativa?.text ?? '', Validators.required],
    });
  }

  private montarComando(): UpdateExamDraftCommand {
    const metadata = this.metadataForm.value;
    return {
      title: metadata.title,
      institution: metadata.institution || null,
      year: metadata.year || null,
      edition: metadata.edition || null,
      subjectArea: metadata.subjectArea || null,
      questions: this.questoesArray.map((questao) => ({
        id: questao.get('id')?.value,
        number: questao.get('number')?.value,
        statement: questao.get('statement')?.value,
        annulled: questao.get('annulled')?.value,
        correctAlternativeLabel: questao.get('annulled')?.value ? null : questao.get('correctAlternativeLabel')?.value,
        sourcePageNumber: questao.get('sourcePageNumber')?.value,
        alternatives: (questao.get('alternatives') as FormArray).controls.map((alternativa) => ({
          label: alternativa.get('label')?.value,
          text: alternativa.get('text')?.value,
        })),
      })),
    };
  }
}
