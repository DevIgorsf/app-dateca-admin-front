import { Course } from './course';
import { QuestionMultipleChoice } from './questionMultipleChoice';

export interface QuestionMultipleChoiceWithImage extends Omit<QuestionMultipleChoice, 'course'> {
  course: Course;
  images?: { imagem: string }[];
}
