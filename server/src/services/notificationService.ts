import mongoose from 'mongoose';
import { Notification, NotificationType } from '../models/Notification';

export async function createNotification(input: {
  userId: string | mongoose.Types.ObjectId;
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
}) {
  return Notification.create({
    user: input.userId,
    title: input.title,
    message: input.message,
    type: input.type || 'system',
    link: input.link || '',
  });
}
