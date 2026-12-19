package io.github.micro4tricks.muslimtodo;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The running focus session in the notifications: a countdown the phone draws by itself, with
 * "pause" and "+5 minutes" (js/native.js). The page owns the timer; this is a view of it.
 * show({ running, end, remaining, title, text, paused, pause, resume, plus, channel, locale, dnd,
 * endTitle, endBody }) draws it, hide() takes it away. A button changes the notification at once and is
 * kept with its time until the page asks for it with take(): the page may be asleep, or gone, when it
 * is pressed (js/tasks.js, heard()). A "press" event tells a page that is awake.
 */
@CapacitorPlugin(name = "Focus")
public class FocusPlugin extends Plugin {

    static final String TAG = "NoonFocus", PREFS = "noon_focus", CHANNEL = "focus-live";
    static final int NOTE_ID = 7310, END_ID = 7311;
    /** The end-of-session notice as js/native.js books it: FOCUS_ID, channel focus-v2. */
    private static final int PAGE_END_ID = 2000;
    private static final String END_CHANNEL = "focus-v2";
    private static final long FIVE = 5 * 60_000L;
    private static volatile FocusPlugin page;

    @Override
    public void load() { page = this; }

    @Override
    protected void handleOnDestroy() { if (page == this) page = null; }

    @PluginMethod
    public void show(PluginCall call) {
        Context ctx = getContext();
        synchronized (FocusPlugin.class) {
            prefs(ctx).edit().putString("note", call.getData().toString()).commit();
            cancelEnd(ctx); // the page has booked its own
            draw(ctx, call.getData());
        }
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        Context ctx = getContext();
        synchronized (FocusPlugin.class) {
            prefs(ctx).edit().remove("note").commit();
            cancelEnd(ctx);
            manager(ctx).cancel(NOTE_ID);
        }
        call.resolve();
    }

    /** The presses the page has not heard about, oldest first; each is handed over once. */
    @PluginMethod
    public void take(PluginCall call) {
        JSObject r = new JSObject();
        synchronized (FocusPlugin.class) {
            SharedPreferences p = prefs(getContext());
            JSArray list = new JSArray();
            try { list = new JSArray(p.getString("presses", "[]")); } catch (Exception ignored) { }
            if (list.length() > 0) p.edit().remove("presses").commit();
            r.put("presses", list);
        }
        call.resolve(r);
    }

    private static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    private static NotificationManager manager(Context ctx) { return (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE); }

    // ---- the notification ----

    static void draw(Context ctx, JSONObject d) {
        NotificationManager nm = manager(ctx);
        boolean running = d.optBoolean("running");
        long now = System.currentTimeMillis(), end = d.optLong("end");
        if (running && end <= now) { nm.cancel(NOTE_ID); return; }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Silent: the end of the session has its own notice, with its own sound.
            NotificationChannel ch = new NotificationChannel(CHANNEL, d.optString("channel", "Focus"), NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(d.optString("title"))
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setOngoing(running)
            .setContentIntent(AdhanAlarms.openApp(ctx));
        if (running) {
            b.setContentText(d.optString("text")).setShowWhen(true).setWhen(end)
                .setUsesChronometer(true).setChronometerCountDown(true)
                .setTimeoutAfter(end - now) // gone at the end, instead of counting below zero
                .addAction(0, d.optString("pause"), press(ctx, "pause"));
        } else {
            b.setContentText(d.optString("paused") + " " + clock(d.optLong("remaining"), d.optString("locale", "en"))).setShowWhen(false)
                .addAction(0, d.optString("resume"), press(ctx, "resume"));
        }
        b.addAction(0, d.optString("plus"), press(ctx, "plus"));
        try { nm.notify(NOTE_ID, b.build()); } catch (Exception e) { Log.w(TAG, "could not notify", e); }
        Log.i(TAG, (running ? "running, " + (end - now) / 1000 : "paused, " + d.optLong("remaining") / 1000) + " s left");
    }

    private static String clock(long ms, String locale) {
        long s = (ms + 999) / 1000;
        return String.format(Locale.forLanguageTag(locale), "%02d:%02d", s / 60, s % 60);
    }

    private static PendingIntent press(Context ctx, String act) {
        Intent i = new Intent(ctx, Press.class).setAction("noon.focus." + act);
        return PendingIntent.getBroadcast(ctx, 7312, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // ---- the buttons ----

    /** A button on the notification, or the end of a session the page did not hear was changed. */
    public static class Press extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            String act = String.valueOf(intent.getAction()).replace("noon.focus.", "");
            synchronized (FocusPlugin.class) {
                try { handle(ctx, act); } catch (Exception e) { Log.w(TAG, "press " + act, e); }
            }
            FocusPlugin p = page;
            if (p != null && !"end".equals(act)) p.notifyListeners("press", new JSObject());
        }
    }

    private static void handle(Context ctx, String act) throws Exception {
        SharedPreferences p = prefs(ctx);
        String saved = p.getString("note", null);
        if (saved == null) { manager(ctx).cancel(NOTE_ID); return; }
        JSONObject d = new JSONObject(saved);
        if ("end".equals(act)) { endNotice(ctx, d); return; }
        long now = System.currentTimeMillis(), end = d.optLong("end"), left = d.optLong("remaining");
        boolean running = d.optBoolean("running");
        if (running && end <= now) { manager(ctx).cancel(NOTE_ID); return; } // over already
        if ("pause".equals(act) && running) { running = false; left = end - now; }
        else if ("resume".equals(act) && !running) { running = true; end = now + left; }
        else if ("plus".equals(act)) { if (running) end += FIVE; else left += FIVE; }
        else return; // pressed twice
        d.put("running", running).put("end", end).put("remaining", running ? end - now : left);
        JSONArray list = new JSONArray(p.getString("presses", "[]"));
        list.put(new JSONObject().put("act", act).put("at", now));
        p.edit().putString("note", d.toString()).putString("presses", list.toString()).commit();
        Log.i(TAG, "pressed " + act);
        draw(ctx, d);
        // The page books the end notice and Do Not Disturb again when it hears of the press; until
        // then, and if it is gone, they follow the notification.
        cancelPageEnd(ctx);
        cancelEnd(ctx);
        if (running) alarm(ctx, end, press(ctx, "end"));
        if (!running) QuietPlugin.restore(ctx);
        else if (d.optBoolean("dnd") && QuietPlugin.allowed(ctx)) QuietPlugin.begin(ctx, end);
    }

    // ---- the end notice, when the page could not book it ----

    private static void endNotice(Context ctx, JSONObject d) {
        NotificationManager nm = manager(ctx);
        nm.cancel(NOTE_ID);
        Notification n = new NotificationCompat.Builder(ctx, END_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(d.optString("endTitle"))
            .setContentText(d.optString("endBody"))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(AdhanAlarms.openApp(ctx))
            .build();
        try { nm.notify(END_ID, n); } catch (Exception e) { Log.w(TAG, "could not notify", e); }
    }

    static void alarm(Context ctx, long at, PendingIntent pi) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    private static void cancelEnd(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(press(ctx, "end"));
    }

    /** Cancels the notice js/native.js booked, the way the notifications plugin does it itself. */
    private static void cancelPageEnd(Context ctx) {
        Intent i = new Intent().setComponent(new ComponentName(ctx, "com.capacitorjs.plugins.localnotifications.TimedNotificationPublisher"));
        int flags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, PAGE_END_ID, i, flags);
        if (pi == null) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pi);
        pi.cancel();
    }
}
