package app.tmanina.reader.test;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

// A persisted check for devices that delay boot delivery. Never plays audio or posts a notice.
public final class ReminderRecovery extends JobService {
    private static final int JOB = 927;

    static void configure(Context context, boolean enabled) {
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (!enabled) {
            jobs.cancel(JOB);
            return;
        }
        for (JobInfo pending : jobs.getAllPendingJobs()) {
            if (pending.getId() == JOB) return;
        }
        try {
            jobs.schedule(new JobInfo.Builder(JOB, new ComponentName(context, ReminderRecovery.class))
                .setPersisted(true).setPeriodic(15 * 60_000L).build());
        } catch (IllegalStateException | SecurityException unavailable) {
            // AlarmManager and the normal boot receiver remain independent of this fallback.
        }
    }

    @Override public boolean onStartJob(JobParameters params) {
        ReminderReceiver.recoverIfNeeded(this);
        return false;
    }

    @Override public boolean onStopJob(JobParameters params) { return false; }
}
