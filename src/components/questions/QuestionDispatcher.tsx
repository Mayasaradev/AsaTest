import type { QuestionProps } from './types';
import { MultipleChoice } from './MultipleChoice';
import { MultipleChoiceComplex } from './MultipleChoiceComplex';
import { ShortAnswer } from './ShortAnswer';
import { ComplexFill } from './ComplexFill';
import { Matching } from './Matching';
import { Ordering } from './Ordering';
import { Reading } from './Reading';

export function QuestionDispatcher(props: QuestionProps) {
  switch (props.question.type) {
    case 'multiple_choice':
    case 'true_false':
      return <MultipleChoice {...props} />;
    case 'multiple_choice_complex':
      return <MultipleChoiceComplex {...props} />;
    case 'short_answer':
      return <ShortAnswer {...props} />;
    case 'complex_fill':
      return <ComplexFill {...props} />;
    case 'matching':
      return <Matching {...props} />;
    case 'ordering':
      return <Ordering {...props} />;
    case 'reading':
      return <Reading {...props} />;
    case 'flashcard':
      return (
        <div style={{ padding: 16, textAlign: 'center', color: 'var(--on-surface-variant)' }}>
          Flashcard tidak dirender di sini. Masuk melalui mode Hafalan.
        </div>
      );
    default:
      return (
        <div style={{ padding: 16, textAlign: 'center', color: 'var(--error)' }}>
          Tipe soal tidak didukung: {props.question.type}. Update aplikasi.
        </div>
      );
  }
}
