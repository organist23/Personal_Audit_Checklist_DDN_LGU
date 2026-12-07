# Build the Android APK

Expo (EAS Build) builds the APK and keeps the signing key, so every new APK installs over the old one and keeps the phone's data.

One time: make a free account at expo.dev, then run `npm install -g eas-cli` and `eas login`.

Each build, in this folder: `eas build -p android --profile preview`. When it finishes, open the printed link on the phone and install the APK. The first build asks to create the Expo project. Answer yes, then commit the `app.json` change it makes.

The APK contains the starting Employee names (`.easignore` uploads `src/data/seed.json`). Share it only inside the office.
