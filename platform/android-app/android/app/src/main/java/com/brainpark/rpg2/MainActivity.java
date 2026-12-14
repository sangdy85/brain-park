package com.brainpark.rpg2;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/**
 * 14차 Android 시험 앱. 게임 엔진은 www/ 의 웹 코드 그대로 쓰고, 여기서는 뒤로 버튼만 처리한다.
 * 뒤로 버튼: 게임 쪽 window.__bpBack() 이 true 면 게임이 처리(다른 탭 → 모험, 전투 중 무시),
 * false 면 앱을 뒤로 보낸다(종료하지 않음 → 저장은 그대로).
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackupFilePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // 14차: 기기에 WebView 가 없으면 Capacitor 가 안내 화면(no_webview)만 띄우고 bridge 를 만들지 않는다.
        //   이때 아래 WebView 호출을 하면 앱이 바로 종료되므로(API 26 기본 이미지에서 확인) 여기서 멈춘다.
        if (getBridge() == null) return;
        // 14차: WebView 원격 디버깅은 Debug(디버그 가능) 빌드에서만 — Capacitor 기본값과 같지만 Release 에서 확실히 끔
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) { moveTaskToBack(true); return; }
                wv.evaluateJavascript("(function(){try{return !!(window.__bpBack&&window.__bpBack())}catch(e){return false}})()", v -> {
                    if (!"true".equals(v)) moveTaskToBack(true);
                });
            }
        });
    }
}
