import mongoose, { Document, Schema } from 'mongoose';

export interface ICertificate extends Document {
  _id: mongoose.Types.ObjectId;
  certificateId: string;
  student: mongoose.Types.ObjectId;
  course: mongoose.Types.ObjectId;
  studentName: string;
  courseTitle: string;
  instructorName: string;
  completionDate: Date;
  issuedAt: Date;
  status: 'valid' | 'revoked';
  revokedAt?: Date;
  revokedBy?: mongoose.Types.ObjectId;
  revokeReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const certificateSchema = new Schema<ICertificate>(
  {
    // Random unguessable ID (e.g. CERT-9A3F1B8C4D2E7015)
    certificateId: { type: String, required: true, unique: true, index: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    studentName: { type: String, required: true },
    courseTitle: { type: String, required: true },
    instructorName: { type: String, required: true },
    completionDate: { type: Date, required: true },
    issuedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['valid', 'revoked'], default: 'valid', index: true },
    revokedAt: { type: Date },
    revokedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    revokeReason: { type: String },
  },
  { timestamps: true }
);

certificateSchema.index({ student: 1, course: 1 }, { unique: true });

export const Certificate = mongoose.model<ICertificate>('Certificate', certificateSchema);
