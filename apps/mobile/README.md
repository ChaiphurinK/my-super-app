# Owen's HQ — Android Companion App (`@superapp/mobile`)

Full-parity Expo SDK 53 (React Native) Android companion in the **"Atmosphere"** design language (`Lora` serif + `Plus Jakarta Sans`, living twilight/dawn sky backdrop, frosted glass surfaces, spring physics, and `expo-haptics`). Shares `@superapp/core` and talks to your `apps/web` `/api/*` backend via Supabase Bearer JWT auth.

## Safe Local & Dev Setup (Zero PROD Impact)

1. Copy `.env.example` to `apps/mobile/.env`:
   ```env
   # Use your PC LAN IP so your Android phone on the same Wi-Fi reaches your local Next.js dev server
   EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:3000

   # Use your isolated dev Supabase project (must match apps/web/.env.local)
   EXPO_PUBLIC_SUPABASE_URL=https://your-dev-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-dev-supabase-anon-key
   ```
2. In your **Supabase project** → **Authentication → URL Configuration → Redirect URLs**, add:
   ```text
   owenshq://**
   ```
3. Start your local backend from the repo root (bound to `0.0.0.0` so your Android phone on Wi-Fi can reach it):
   ```powershell
   npm.cmd run dev:lan
   ```

## Building Installable Android APKs (Preview vs. Production)

Because Share Sheet intents (`expo-share-intent`) and Android WorkManager background gallery sync (`expo-background-task`) use native Android modules, build installable APKs via **Expo EAS Build** (free tier):

### Dev / Preview APK (allows cleartext `http://` to local LAN)
```powershell
cd apps\mobile
npx.cmd eas-cli login
npx.cmd eas-cli env:push --environment preview --path .env
npm.cmd run build:apk:preview
```

### Production APK (strict HTTPS-only pointing to Vercel PROD)
```powershell
cd apps\mobile
npx.cmd eas-cli env:push --environment production --path .env.prod
npx.cmd eas-cli build --platform android --profile production
```

## Battery-Friendly Receipt & Thai E-Slip Automation

- **Android Share Sheet:** Share any banking e-slip directly from **K PLUS**, **SCB EASY**, **Krungthai NEXT**, **MAKE by KBank**, or **Photos** → **Owen's HQ** for instant Gemini Vision parsing.
- **Gallery Auto-Sync:** Under **Settings (gear icon) → Gallery Receipt Auto-Sync**, tap **Pick Folders** to choose only your bank-slip folders, set a background cadence (`Manual / 1h / 4h / 12h`), and keep **Wi-Fi only** enabled.
- **Pinpoint Multi-Account Auto-Post:** Add your **Last 4 Digits** (e.g. `3749` from `xxx-x-x3749-x`) to each bank account and credit card so Auto-Post (`≥90%` confidence) matches the exact account automatically.
