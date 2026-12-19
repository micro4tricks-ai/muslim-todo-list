package io.github.micro4tricks.muslimtodo;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * Runs while the focus sounds play. The page itself mixes and plays them (js/sounds.js); without a
 * foreground service Android freezes the app a minute or two after the screen goes off, and they stop.
 * A call mutes them until it ends (Android 12 and later); unplugging the headphones stops them.
 */
public class FocusSoundService extends Service {

    static final int NOTE_ID = 7313;
    private AudioManager audio;
    private AudioManager.OnModeChangedListener calls;
    private final BroadcastReceiver unplugged = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { FocusPlugin.tell("stop"); }
    };

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        ContextCompat.registerReceiver(this, unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED);
        audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && audio != null) {
            calls = (mode) -> FocusPlugin.tell(mode == AudioManager.MODE_NORMAL ? "unmute" : "mute");
            audio.addOnModeChangedListener(getMainExecutor(), calls);
            calls.onModeChanged(audio.getMode()); // already in a call
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) { stopSelf(); return START_NOT_STICKY; }
        FocusPlugin.channel(this, intent.getStringExtra("channel"));
        PendingIntent stop = PendingIntent.getBroadcast(this, 7314, new Intent(this, FocusPlugin.Press.class).setAction("noon.focus.silence"),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, FocusPlugin.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(intent.getStringExtra("title"))
            .setContentText(intent.getStringExtra("text"))
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setSilent(true)
            .setOngoing(true)
            .setShowWhen(false)
            .setContentIntent(AdhanAlarms.openApp(this))
            .addAction(0, intent.getStringExtra("stop"), stop)
            .build();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NOTE_ID, n);
        } catch (Exception e) {
            Log.w(FocusPlugin.TAG, "sounds: not allowed to keep running: " + e.getMessage());
            FocusPlugin.tell("refused"); // the page asks again when it is opened
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    /** Swiped away from recent apps: the page that plays the sounds goes with it. */
    @Override
    public void onTaskRemoved(Intent rootIntent) { stopSelf(); }

    @Override
    public void onDestroy() {
        try { unregisterReceiver(unplugged); } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && audio != null && calls != null) audio.removeOnModeChangedListener(calls);
        super.onDestroy();
    }
}
