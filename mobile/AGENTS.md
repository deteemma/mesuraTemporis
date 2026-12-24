This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Mesura Temporis

- ADR-0031 : Android seulement, en ligne seulement (aucune donnée métier sur le téléphone), sans compte Expo ni EAS.
- Textes : uniquement les dictionnaires de `@app/shared` (`shared/src/i18n/`), communs avec le web ; jamais de texte en dur dans un écran. Un texte nouveau s'ajoute dans les quatre langues.
- Variantes (`app.config.ts`) : « Mesura Temporis dev » par défaut, « Mesura Temporis » avec `APP_VARIANT=production`. L'identifiant `fr.socle_eagtasq.mesuratemporis` ne change jamais.
- Navigation : trois onglets tenus dans `App.tsx` (pas d'Expo Router), comme l'application acta.
- `npx` échoue dans ce dépôt pnpm : `pnpm exec expo …` depuis `mobile/`.
- Construire « Mesura Temporis dev » : `pnpm exec expo prebuild --platform android --clean`, puis `cd android && ./gradlew assembleDebug` (`JAVA_HOME`, `ANDROID_HOME` posés). Émulateur du poste : `acta-essai`, lancé depuis la racine du dépôt.
- L'APK « Mesura Temporis » se construit seulement par `bash scripts/construire-apk.sh <version>` (signature, numéro gravé, serveur de production) : `INSTALL.md` § 7. Il régénère `android/` pour l'APK ; avant de reconstruire « Mesura Temporis dev », relancer `pnpm exec expo prebuild --platform android --clean`.

### Prérequis du poste (Windows)

Partagés avec l'application acta, déjà installés sur le poste (variables d'utilisateur) :
- JDK 17 Microsoft : `JAVA_HOME` ;
- SDK Android en ligne de commande, sans Android Studio : `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`, avec `platform-tools` et `cmdline-tools\latest\bin` dans le `Path` ; `android.cmakeVersion=3.31.6` dans `%USERPROFILE%\.gradle\gradle.properties` (chemins longs). Les versions de plateforme, d'outils de construction et de NDK sont celles de `node_modules/react-native/gradle/libs.versions.toml` ; après une montée de SDK Expo, installer les nouvelles avec `sdkmanager "build-tools/<v>"` (forme avec `/` : le `;` casse le script `.bat`).
- Émulateur `acta-essai` (`$MESURATEMPORIS_AVD` pour en choisir un autre). Sur un nouveau poste : `sdkmanager "emulator" "system-images/android-36/google_apis/x86_64"`, puis `avdmanager create avd -n acta-essai -k "system-images;android-36;google_apis;x86_64" -d pixel_6`.

### Essayer un APK sur l'émulateur

`construire-apk.sh` lance chaque APK sur l'émulateur (`bash scripts/essayer-apk-emulateur.sh <apk> <paquet>`, utilisable seul) et s'arrête si l'application se ferme ou écrit une erreur JavaScript. Pour un arrêt constaté sur un téléphone : reproduire sur l'émulateur, puis lire `adb -e logcat -d` (`FATAL\|ReactNativeJS`). Lancer `adb` et l'émulateur depuis la racine du dépôt, jamais depuis `mobile/android/` : ils verrouilleraient ce dossier, que `prebuild --clean` efface.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

Pas d'Expo Router dans Mesura Temporis : les onglets sont tenus dans `App.tsx` (section « Mesura Temporis » ci-dessus). Code hors écrans dans `src/`.

## Building with EAS

Pas utilisé dans Mesura Temporis (aucun compte Expo, ADR-0031) : tout se construit sur le poste.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: rebuild and reinstall « Mesura Temporis dev » locally (section « Mesura Temporis »), never with EAS.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
