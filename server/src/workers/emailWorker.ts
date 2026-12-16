import { processPendingEmailJobs } from '../services/emailService';

let workerTimer: NodeJS.Timeout | null = null;

/**
 * Starts a lightweight periodic background worker to drain queued EmailJob records
 * without blocking HTTP request threads.
 */
export function startEmailWorker(intervalMs = 5000): void {
  if (workerTimer) return;
  workerTimer = setInterval(() => {
    void processPendingEmailJobs().catch((err) => {
      console.error('[EmailWorker] Error processing queue:', err);
    });
  }, intervalMs);
  workerTimer.unref();
}

export function stopEmailWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
