package com.brainpark.rpg2;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * 14차: 백업 파일 저장 하나만 하는 좁은 다리. 사용자가 고른 위치(시스템 파일 선택 창, SAF)에만 쓴다.
 * 저장소 권한을 요청하지 않고, 읽기·삭제·다른 파일 접근 기능은 없다. 불러오기는 WebView 의 파일 선택(input type=file)으로.
 */
@CapacitorPlugin(name = "BackupFile")
public class BackupFilePlugin extends Plugin {
    private static final int MAX = 8 * 1024 * 1024;
    private String pending;

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "brainpark-rpg2-backup.json");
        String text = call.getString("text");
        if (text == null || text.length() > MAX || !name.matches("[A-Za-z0-9._-]{1,80}")) { call.reject("bad"); return; }
        pending = text;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");
        i.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, i, "onPicked");
    }

    @ActivityCallback
    private void onPicked(PluginCall call, ActivityResult r) {
        String text = pending; pending = null;
        if (call == null) return;
        Uri uri = r.getData() != null ? r.getData().getData() : null;
        if (r.getResultCode() != Activity.RESULT_OK || uri == null || text == null) { JSObject o = new JSObject(); o.put("saved", false); call.resolve(o); return; }
        try (OutputStream os = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            os.write(text.getBytes(StandardCharsets.UTF_8));
            JSObject o = new JSObject(); o.put("saved", true); call.resolve(o);
        } catch (Exception e) { call.reject("write"); }
    }
}
