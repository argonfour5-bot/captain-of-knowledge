// Turns the fresh Capacitor Android project into our app: icon, full screen, screen always on, vibration, version and signing.
// The android folder is made again on every build, so everything special about it is written here.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
const id = JSON.parse(readFileSync('capacitor.config.json')).appId, main = 'android/app/src/main', res = `${main}/res`
const edit = (p, f) => { const a = readFileSync(p, 'utf8'), b = f(a); if (a === b) throw new Error('nothing changed in ' + p); writeFileSync(p, b) }

for (const d of readdirSync(res)) {
  if (d.startsWith('drawable')) rmSync(`${res}/${d}/splash.png`, { force: true })
  if (/^mipmap-\w+dpi$/.test(d)) { rmSync(`${res}/${d}/ic_launcher_foreground.png`, { force: true }); for (const n of ['ic_launcher', 'ic_launcher_round']) copyFileSync('public/icon-192.png', `${res}/${d}/${n}.png`) }
}
mkdirSync(`${res}/drawable-nodpi`, { recursive: true }); copyFileSync('tools/android/foreground.png', `${res}/drawable-nodpi/captain_foreground.png`)
mkdirSync(`${res}/mipmap-anydpi-v26`, { recursive: true })
for (const n of ['ic_launcher', 'ic_launcher_round']) writeFileSync(`${res}/mipmap-anydpi-v26/${n}.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/captain_sea"/><foreground android:drawable="@drawable/captain_foreground"/></adaptive-icon>\n')
writeFileSync(`${res}/values/captain.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="captain_sea">#0B2F3A</color></resources>\n')
writeFileSync(`${res}/drawable/splash.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#0B2F3A"/></shape>\n')

// Google sign in. These numbers are public: they are inside every copy of the app, and Google answers only an app with our name and our signing key.
const google = {
  google_app_id: '1:97065742462:android:04efe8ac563001b6eb282f',
  google_api_key: /apiKey: '([^']+)'/.exec(readFileSync('src/net/project.ts', 'utf8'))[1],
  gcm_defaultSenderId: '97065742462',
  project_id: 'captain-of-knowledge',
  default_web_client_id: '97065742462-b1scdgm0k5outf2hasemmb8deh5057sc.apps.googleusercontent.com',
}
writeFileSync(`${res}/values/google.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>${Object.entries(google).map(([k, v]) => `<string name="${k}" translatable="false">${v}</string>`).join('')}</resources>\n`)
edit('android/variables.gradle', s => s.replace('ext {', 'ext {\n    rgcfaIncludeGoogle = true'))

writeFileSync(`${main}/java/${id.replaceAll('.', '/')}/MainActivity.java`, `package ${id};

import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }
}
`)
edit(`${main}/AndroidManifest.xml`, s => s.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>').replace('android:allowBackup="true"', 'android:allowBackup="false"'))

const n = Number(process.env.BUILD_NUMBER ?? 1), v = JSON.parse(readFileSync('package.json')).version
edit('android/app/build.gradle', s => {
  s = s.replace(/versionCode \d+/, `versionCode ${n}`).replace(/versionName "[^"]*"/, `versionName "${v}.${n}"`).replace('minifyEnabled true', 'minifyEnabled false')
  // The workflow writes captain.keystore: the owner's key from GitHub secrets, or a key made only for that build.
  if (existsSync('captain.keystore')) s = s.replace('    buildTypes {', `    signingConfigs {
        captain {
            storeFile file("../../captain.keystore")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias "captain"
            keyPassword System.getenv("KEYSTORE_PASSWORD")
        }
    }
    buildTypes {`).replace(/(\n\s+)release \{/, '$1release {$1    signingConfig signingConfigs.captain')
  return s
})
console.log('android ready', id, `${v}.${n}`, existsSync('captain.keystore') ? 'signed' : 'debug key')
