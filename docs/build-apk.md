# Build the Android APK on GitHub

## One-time setup

1. In this folder, run `python -I scripts/make_keystore.py` and type a password when asked. It writes 3 files to `C:\Users\<you>\ddn-apk-key\`.
2. Back up `personnel-audit.p12` and its password (USB drive, office safe). If you lose either, phones must uninstall the app to update, and uninstalling deletes all Checklists and Admins on that phone.
3. On GitHub: repo > Settings > Secrets and variables > Actions > New repository secret. Add:
   - `ANDROID_KEYSTORE_B64`: the text of `keystore.b64.txt`
   - `ANDROID_KEYSTORE_PASSWORD`: the password from step 1
   - `SEED_JSON_B64`: the text of `seed.b64.txt`
4. Delete the two `.b64.txt` files. Keep the `.p12`.

If the starting Employee list changes (`scripts/build_seed.py`), update `SEED_JSON_B64`. It only affects new installs.

## Each build

1. Repo > Actions > Android APK > Run workflow (branch main). It takes about 15–25 minutes.
2. Open the finished run. Under Artifacts, download `personnel-audit-checklist-<N>.apk` (a zip). Unzip it.
3. Copy the APK to the phone and open it. Allow "Install unknown apps" when asked. A newer build installs over the old one and keeps its data.

The APK contains the starting Employee names. Share it only inside the office.
