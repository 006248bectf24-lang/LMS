import mongoose, { Document, Schema } from 'mongoose';

export interface IEnrollment extends Document {
  _id: mongoose.Types.ObjectId;
  student: mongoose.Types.ObjectId;
  course: mongoose.Types.ObjectId;
  completedLessons: mongoose.Types.ObjectId[];
  lastViewedLesson?: mongoose.Types.ObjectId;
  progressPercent: number;
  status: 'active' | 'completed';
  enrolledAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const enrollmentSchema = new Schema<IEnrollment>(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    completedLessons: [{ type: Schema.Types.ObjectId, ref: 'Lesson' }],
    lastViewedLesson: { type: Schema.Types.ObjectId, ref: 'Lesson' },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: ['active', 'completed'], default: 'active' },
    enrolledAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

// Prevent duplicate enrollments for the same student and course
enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });

export const Enrollment = mongoose.model<IEnrollment>('Enrollment', enrollmentSchema);
