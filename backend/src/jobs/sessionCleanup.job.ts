import { purgeExpiredSessionsAndThrottles } from '../services/session.service';

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const INITIAL_DELAY_MS = 30_000;

export function startSessionCleanupJob(): () => void {
  let running = false;

  const runOnce = async () => {
    if (running) return;
    running = true;
    try {
      const { deletedSessions, deletedThrottles } = await purgeExpiredSessionsAndThrottles();
      console.log(
        `🧹 Session cleanup job: deleted ${deletedSessions} expired session(s), ${deletedThrottles} stale IP throttle row(s).`
      );
    } catch (err) {
      console.error('Session cleanup job failed:', err instanceof Error ? err.message : err);
    } finally {
      running = false;
    }
  };

  const initialTimer = setTimeout(() => {
    void runOnce();
  }, INITIAL_DELAY_MS);
  initialTimer.unref();

  const intervalTimer = setInterval(() => {
    void runOnce();
  }, FIVE_HOURS_MS);
  intervalTimer.unref();

  console.log('⏱️  Session cleanup job scheduled (every 5 hours).');

  return () => {
    clearTimeout(initialTimer);
    clearInterval(intervalTimer);
  };
}
