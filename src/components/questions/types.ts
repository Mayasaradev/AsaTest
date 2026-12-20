import type { Question, UserAnswer } from '../../lib/types';

export interface QuestionProps {
  question: Question;
  userAnswer: UserAnswer | undefined;
  submitted: boolean;
  isCorrect: boolean | null;
  onChange: (a: UserAnswer) => void;
  onSubmit: () => void;
  disabled?: boolean;
}
