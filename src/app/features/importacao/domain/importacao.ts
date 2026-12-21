export type ImportStatus =
  | 'PENDENTE'
  | 'EXTRAINDO_TEXTO'
  | 'EXTRAINDO_IA'
  | 'AGUARDANDO_REVISAO'
  | 'PUBLICADO'
  | 'ERRO'
  | 'CANCELADO';

export const TERMINAL_STATUSES: ImportStatus[] = ['AGUARDANDO_REVISAO', 'PUBLICADO', 'ERRO', 'CANCELADO'];

export interface UploadImportResult {
  importJobId: string;
  status: ImportStatus;
}

export interface ImportJobStatusView {
  id: string;
  status: ImportStatus;
  currentStep: string | null;
  errorMessage: string | null;
  publishedExamId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlternativeDraftView {
  id: string;
  label: string;
  text: string;
}

export interface QuestionImageView {
  alternativeLabel?: string | null;
  id: string;
  contentType: string;
}

export interface SharedText {
  groupId: string;
  text: string;
}

export interface QuestionDraftView {
  topic?: string | null;
  sharedText?: SharedText | null;
  id: string;
  number: number | null;
  statement: string;
  annulled: boolean;
  correctAlternativeLabel: string | null;
  sourcePageNumber: number | null;
  needsReview: boolean;
  alternatives: AlternativeDraftView[];
  images: QuestionImageView[];
}

export interface ExamDraftReviewView {
  importJobId: string;
  title: string | null;
  institution: string | null;
  year: number | null;
  edition: string | null;
  subjectArea: string | null;
  /** Nulo até a administração escolher. */
  segmentoId?: number | null;
  questions: QuestionDraftView[];
}

export interface UpdateAlternativeDraftCommand {
  imageIds?: string[];
  label: string;
  text: string;
}

export interface UpdateQuestionDraftCommand {
  sharedText?: SharedText | null;
  id?: string;
  number: number | null;
  statement: string;
  annulled: boolean;
  correctAlternativeLabel: string | null;
  sourcePageNumber: number | null;
  alternatives: UpdateAlternativeDraftCommand[];
}

export interface UpdateExamDraftCommand {
  title: string;
  institution: string | null;
  year: number | null;
  edition: string | null;
  subjectArea: string | null;
  questions: UpdateQuestionDraftCommand[];
}

export interface PublishResult {
  provaId?: string | null;
  examId: string;
}

/** Rascunho na lista de quem importou. */
export interface ResumoRascunho {
  id: string;
  title: string;
  pdf: boolean;
  count: number;
}

export interface ResultadoPublicacao {
  provaId?: string | null;
  examId?: string | null;
}
