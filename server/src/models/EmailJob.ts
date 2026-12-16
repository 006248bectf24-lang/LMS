import mongoose, { Document, Schema } from 'mongoose';

export interface IEmailJob extends Document {
  _id: mongoose.Types.ObjectId;
  to: string;
  subject: string;
  html: string;
  text: string;
  status: 'pending' | 'processing' | 'sent' | 'failed';
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  previewUrl?: string;
  sentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const emailJobSchema = new Schema<IEmailJob>(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    text: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'sent', 'failed'],
      default: 'pending',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: { type: String },
    previewUrl: { type: String },
    sentAt: { type: Date },
  },
  { timestamps: true }
);

export const EmailJob = mongoose.model<IEmailJob>('EmailJob', emailJobSchema);
