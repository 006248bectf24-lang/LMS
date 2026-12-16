import mongoose, { Document, Schema } from 'mongoose';

export type LessonType = 'text' | 'video' | 'file';

export interface ILesson extends Document {
  _id: mongoose.Types.ObjectId;
  course: mongoose.Types.ObjectId;
  module: mongoose.Types.ObjectId;
  title: string;
  order: number;
  type: LessonType;
  content?: string;
  videoUrl?: string;
  storedFileName?: string;
  originalFileName?: string;
  mimeType?: string;
  fileSize?: number;
  durationMinutes?: number;
  createdAt: Date;
  updatedAt: Date;
}

const lessonSchema = new Schema<ILesson>(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    module: { type: Schema.Types.ObjectId, ref: 'Module', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    order: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ['text', 'video', 'file'], required: true },
    content: { type: String, default: '' },
    videoUrl: { type: String, default: '' },
    storedFileName: { type: String },
    originalFileName: { type: String },
    mimeType: { type: String },
    fileSize: { type: Number },
    durationMinutes: { type: Number, default: 10 },
  },
  { timestamps: true }
);

lessonSchema.index({ module: 1, order: 1 });

export const Lesson = mongoose.model<ILesson>('Lesson', lessonSchema);
