import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, Observable, switchMap, tap } from 'rxjs';
import type { ExamDraftReviewView, UpdateExamDraftCommand } from '../domain/importacao';
import { ImportacaoCliente } from '../infrastructure/importacao.cliente';

/** Estado da revisão simples de uma importação. Fornecido pela tela. */
@Injectable()
export class RevisaoRascunho {
  private readonly cliente = inject(ImportacaoCliente);
  private readonly destroyRef = inject(DestroyRef);
  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly publicando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly provaId = signal<string | null>(null);
  readonly publicado = signal<string | null>(null);

  carregar(jobId: string): Observable<ExamDraftReviewView> {
    return this.cliente.getDraft(jobId).pipe(
      tap(() => this.carregando.set(false)),
      catchError(() => {
        this.carregando.set(false);
        return this.falha('Não foi possível carregar o rascunho desta importação.');
      }),
      takeUntilDestroyed(this.destroyRef),
    );
  }

  salvar(jobId: string, rascunho: UpdateExamDraftCommand) {
    this.salvando.set(true);
    this.erro.set(null);
    this.cliente.updateDraft(jobId, rascunho).pipe(
      tap(() => this.salvando.set(false)),
      catchError(() => {
        this.salvando.set(false);
        return this.falha('Não foi possível salvar as alterações do rascunho.');
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  /** Salva e só então publica. */
  publicar(jobId: string, rascunho: UpdateExamDraftCommand, paraAlunos: boolean) {
    this.publicando.set(true);
    this.erro.set(null);
    const falhou = (mensagem: string) => {
      this.publicando.set(false);
      return this.falha(mensagem);
    };
    this.cliente.updateDraft(jobId, rascunho).pipe(
      catchError(() => falhou('Não foi possível salvar as alterações antes de publicar.')),
      switchMap(() => this.cliente.publish(jobId, paraAlunos).pipe(
        catchError(() => falhou('Não foi possível publicar a prova.')),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(resultado => {
      this.publicando.set(false);
      this.provaId.set(resultado.provaId ?? null);
      this.publicado.set(resultado.examId);
    });
  }

  imagem(jobId: string, id: string) {
    return this.cliente.getDraftImageBlob(jobId, id);
  }

  private falha(mensagem: string) {
    this.erro.set(mensagem);
    return EMPTY;
  }
}
