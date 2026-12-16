import mongoose, { Document, Schema } from 'mongoose';

export interface IAttemptAnswer {
  questionId: mongoose.Types.ObjectId;
  selectedOptionIds: mongoose.Types.ObjectId[];
}

export interface IQuizAttempt extends Document {
  _id: mongoose.Types.ObjectId;
  quiz: mongoose.Types.ObjectId;
  course: mongoose.Types.ObjectId;
  student: mongoose.Types.ObjectId;
  attemptNumber: number;
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date;
  status: 'in_progress' | 'submitted' | 'expired';
  questionOrder: mongoose.Types.ObjectId[];
  optionOrders: Record<string, string[]>;
  answers: IAttemptAnswer[];
  score: number;
  earnedPoints: number;
  totalPoints: number;
  passed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const attemptAnswerSchema = new Schema<IAttemptAnswer>(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    selectedOptionIds: [{ type: Schema.Types.ObjectId }],
  },
  { _id: false }
);

const quizAttemptSchema = new Schema<IQuizAttempt>(
  {
    quiz: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
    },
    questionOrder: [{ type: Schema.Types.ObjectId }],
    optionOrders: { type: Schema.Types.Mixed, default: {} },
    answers: { type: [attemptAnswerSchema], default: [] },
    score: { type: Number, default: 0 },
    earnedPoints: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

quizAttemptSchema.index({ quiz: 1, student: 1, attemptNumber: 1 });

export const QuizAttempt = mongoose.model<IQuizAttempt>('QuizAttempt', quizAttemptSchema);
