# Releasing

**Web app:** Vercel builds every push. It first runs `npm run check` (lint, types, unit tests). If one fails, nothing is deployed and the old version stays online. `main` goes to the real site, and each pull request gets its own preview link.

**Android:**

1. Change `version` in `package.json` (for example `1.0.1`) and merge it.
2. Push the matching tag: `git tag v1.0.1 && git push origin v1.0.1`
3. The Release workflow builds `viyadam.apk` and adds it to the Releases page. The landing page always links to the newest one.

## Set your own signing key before you share the APK widely

Without your own key, the APK is signed with the React Native test key. That key is public, so anyone could make a fake "update" of the app. Android also refuses an update signed with a different key, so people would have to uninstall and **lose their saved expenses** if you change it later. Do this early.

```bash
keytool -genkeypair -v -keystore viyadam.keystore -alias viyadam -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 viyadam.keystore
```

Add these in GitHub under Settings → Secrets and variables → Actions:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | the output of the `base64` command |
| `ANDROID_KEYSTORE_PASSWORD` | the password you chose |
| `ANDROID_KEY_ALIAS` | `viyadam` |

Keep a copy of `viyadam.keystore` and the password somewhere safe. If you lose them you cannot update the app. Never commit the file.
