import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { EmailJob } from '../models/EmailJob';

export interface QueueEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (transporter) return transporter;

  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  } else {
    // Non-blocking JSON transport fallback when SMTP credentials are not configured
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }
  return transporter;
}

/**
 * Enqueues an email job into MongoDB so HTTP requests return immediately.
 * The async worker processes pending jobs in the background.
 */
export async function enqueueEmail(input: QueueEmailInput): Promise<void> {
  await EmailJob.create({
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    status: 'pending',
  });

  // Trigger an immediate non-blocking background pass
  setImmediate(() => {
    void processPendingEmailJobs();
  });
}

let isProcessing = false;

export async function processPendingEmailJobs(): Promise<number> {
  if (isProcessing) return 0;
  isProcessing = true;
  let processed = 0;

  try {
    const mailTransport = getTransporter();
    // Claim up to 10 pending jobs sequentially
    for (let i = 0; i < 10; i++) {
      const job = await EmailJob.findOneAndUpdate(
        { status: 'pending' },
        { $set: { status: 'processing' }, $inc: { attempts: 1 } },
        { sort: { createdAt: 1 }, new: true }
      );
      if (!job) break;

      try {
        const info = await mailTransport.sendMail({
          from: env.smtpFrom,
          to: job.to,
          subject: job.subject,
          text: job.text,
          html: job.html,
        });

        job.status = 'sent';
        job.sentAt = new Date();
        const preview = nodemailer.getTestMessageUrl(info);
        if (preview) job.previewUrl = preview;
        await job.save();
        processed++;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown email error';
        job.lastError = message;
        job.status = job.attempts >= job.maxAttempts ? 'failed' : 'pending';
        await job.save();
      }
    }
  } finally {
    isProcessing = false;
  }

  return processed;
}
