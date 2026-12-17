export interface QuestionMultipleChoice {
  id?: number;
  statement: string;
  pointsEnum: string;
  course: number;
  correctAnswer: string;
  alternativeA: string;
  alternativeB: string;
  alternativeC: string;
  alternativeD: string;
  alternativeE: string;
}
