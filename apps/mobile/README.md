# Owen's HQ — Android Companion App (`@superapp/mobile`)

Full-parity Expo (React Native) Android companion sharing `@superapp/core` and talking to your `apps/web` `/api/*` backend via Supabase Bearer JWT auth.

## Safe Local & Dev Setup (Zero PROD Impact)

1. Copy `.env.example` to `apps/mobile/.env`:
   ```env
   # Use your Windows LAN IP so your Android phone on the same Wi-Fi reaches your local Next.js dev server
   EXPO_PUBLIC_API_URL=http://<YOUR_WINDOWS_LAN_IP>:3000

   # Use your isolated dev Supabase project (must match apps/web/.env.local)
   EXPO_PUBLIC_SUPABASE_URL=https://your-dev-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-dev-supabase-anon-key
   ```
2. In your **dev Supabase project** → **Authentication → URL Configuration → Redirect URLs**, add:
   ```text
   owenshq://auth/callback
   ```
3. Start your local backend from the repo root (bound to `0.0.0.0` so your Android phone on Wi-Fi can reach it):
   ```powershell
   npx next dev apps/web -H 0.0.0.0 -p 3000
   ```

## Building an Installable Android APK from Windows (Free Tier)

Because Share Sheet intents (`expo-share-intent`) and Android WorkManager background gallery sync (`expo-background-task`) use native Android modules, build an installable APK via **Expo EAS Build** (free tier):

```powershell
cd apps\mobile
npx.cmd eas-cli login
# Push your EXPO_PUBLIC_* values to EAS once so cloud builds include them (.env is gitignored):
npx.cmd eas-cli env:push --environment preview --path .env
npm.cmd run build:apk:preview
```

EAS compiles the `.apk` in the cloud and prints a QR code / download link you can open directly on your Android phone to sideload.

## Battery-Friendly Gallery Auto-Sync

- Under **Settings → Android Gallery Auto-Sync**, tap **Pick Folders** to choose your Thai banking e-slip folders (`K PLUS`, `SCB EASY`, `MAKE by KBank`, `Krungthai NEXT`, `TrueMoney`, `Screenshots`, etc.).
- Choose a background cadence (`Every 4h` default, or `Off / 1h / 4h / 12h`) and keep **Wi-Fi only** enabled to minimize battery and mobile data usage.
- You can also share any e-slip directly from your banking app via the **Android Share Sheet → Owen's HQ**.
