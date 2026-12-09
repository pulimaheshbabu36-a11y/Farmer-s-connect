# Launching Farmer's Connect on Google Play Store

Your live website (`https://farmer-s-connect.netlify.app`) is now configured as an installable **PWA** with Play Store icons, a Privacy Policy, self-service Account Deletion, and Digital Asset Links support.

## Assets Already Generated in Your Project
- **Play Store App Icon (512×512 PNG):** `public/icons/icon-512.png`
- **Adaptive / Maskable Icon (512×512 PNG):** `public/icons/icon-maskable-512.png`
- **Play Store Feature Graphic (1024×500 PNG):** `public/icons/feature-graphic-1024x500.png`
- **Privacy Policy URL (live):** `https://farmer-s-connect.netlify.app/privacy.html`
- **PWA Manifest URL (live):** `https://farmer-s-connect.netlify.app/manifest.webmanifest`
- **Digital Asset Links:** `public/.well-known/assetlinks.json`

---

## Step 1: Build Your Signed Android App Bundle (`.aab`) with Bubblewrap
Open PowerShell outside any restricted terminal (for example, your Windows Terminal) in a separate folder like `d:\farmers-connect-android`:

```powershell
mkdir "d:\farmers-connect-android"
cd "d:\farmers-connect-android"
npx @bubblewrap/cli init --manifest https://farmer-s-connect.netlify.app/manifest.webmanifest
```

When prompted by Bubblewrap:
- Accept downloading the Android SDK/build tools if asked (you already have Java 21 installed).
- **Package ID:** `com.farmersconnect.app`
- **Host / Start URL:** `farmer-s-connect.netlify.app` / `/`
- **Enable Location Delegation:** Yes (so GPS nearby-shop search works smoothly)
- Create a signing keystore (save the keystore file & passwords safely — you need them for every future Play Store update).

Then build the Play Store `.aab` file:
```powershell
npx @bubblewrap/cli build
```
This outputs **`app-release-bundle.aab`** and prints your signing key's **SHA-256 fingerprint**.

---

## Step 2: Connect Asset Links (Removes the Browser Address Bar)
1. Copy the **SHA-256 fingerprint** printed by `bubblewrap` (and later add the **Play App Signing SHA-256** from Play Console → Setup → App integrity).
2. Paste it into `public/.well-known/assetlinks.json` in `d:\Farmer's connect` replacing `REPLACE_WITH_YOUR_PLAY_APP_SIGNING_SHA256_FINGERPRINT`.
3. Push to GitHub (`git add -A && git commit -m "Add Play Store SHA256 assetlinks" && git push origin main`).

---

## Step 3: Publish in Google Play Console
1. Sign up at https://play.google.com/console ($25 one-time fee).
2. **Create app** → Name: `Farmer's Connect` → App → Free.
3. Upload `app-release-bundle.aab` under **Testing → Closed testing** (personal accounts require 12 testers opted in for 14 continuous days before Production).
4. In **App content**:
   - **Privacy Policy URL:** `https://farmer-s-connect.netlify.app/privacy.html`
   - **Account Deletion:** Yes (users can delete their account directly from the app footer or via `privacy.html`)
   - **Data Safety:** Declare Name, Phone/Email, Approximate/Precise Location (optional), Photos/Camera (optional for shop owners).
5. In **Main store listing**:
   - Upload `public/icons/icon-512.png` as the App Icon.
   - Upload `public/icons/feature-graphic-1024x500.png` as the Feature Graphic.
   - Upload 2–4 phone screenshots from `https://farmer-s-connect.netlify.app`.
