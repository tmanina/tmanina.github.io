package app.tmanina.reader.test;

final class SalawatInterval {
    static boolean valid(int minutes) { return minutes >= 1 && minutes <= 1440; }

    // Anchor to the latest delivery or settings change. Reopening must not restart the timer.
    static long next(long now, long anchor, int minutes) {
        if (!valid(minutes)) throw new IllegalArgumentException("Invalid interval");
        long interval = minutes * 60000L;
        if (anchor <= 0 || anchor > now) return now + interval;
        return now + interval - (now - anchor) % interval;
    }
}
