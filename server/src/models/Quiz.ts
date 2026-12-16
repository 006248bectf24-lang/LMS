import mongoose, { Document, Schema } from 'mongoose';

export type QuestionType = 'single-choice' | 'multiple-choice' | 'true-false';

export interface IQuizOption {
  _id: mongoose.Types.ObjectId;
  text: string;
  isCorrect: boolean;
}

export interface IQuizQuestion {
  _id: mongoose.Types.ObjectId;
  text: string;
  type: QuestionType;
  options: IQuizOption[];
  points: number;
}

export interface IQuiz extends Document {
  _id: mongoose.Types.ObjectId;
  course: mongoose.Types.ObjectId;
  module?: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  timeLimitMinutes: number;
  passingScore: number;
  maxAttempts: number;
  questions: IQuizQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const optionSchema = new Schema<IQuizOption>({
  text: { type: String, required: true, trim: true },
  isCorrect: { type: Boolean, required: true, default: false },
});

const questionSchema = new Schema<IQuizQuestion>({
  text: { type: String, required: true, trim: true },
  type: {
    type: String,
    enum: ['single-choice', 'multiple-choice', 'true-false'],
    required: true,
  },
  options: { type: [optionSchema], required: true },
  points: { type: Number, default: 1, min: 1 },
});

const quizSchema = new Schema<IQuiz>(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    module: { type: Schema.Types.ObjectId, ref: 'Module' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '' },
    timeLimitMinutes: { type: Number, required: true, min: 1, max: 240, default: 15 },
    passingScore: { type: Number, required: true, min: 0, max: 100, default: 60 },
    maxAttempts: { type: Number, required: true, min: 1, max: 20, default: 3 },
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true }
);

export const Quiz = mongoose.model<IQuiz>('Quiz', quizSchema);
