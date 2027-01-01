# Menduch for Android

The app on Google Play is the site itself, in full screen: a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity).
A deploy of the site updates the games in the app too. Only its name, icon, colours or Android
version need a new upload.

- **Children.** Google's rules for apps that children use are stricter than the site's. In the app
  there are no accounts, no typed messages, no open tables and no links to contact or buy anything.
  The site finds out it is inside the app in `apps/web/src/lib/in-app.ts` (and `hit.js`); what gets
  hidden is in `apps/web/public/app/app.css`.
- **Who owns whom.** `apps/web/public/.well-known/assetlinks.json` lists the keys that sign the app.
  Without the right one the app shows an address bar. Google Play signs again with its own key:
  copy its SHA-256 from Play Console (App integrity → App signing) next to the one that is there.
- **Build.** The `Android` workflow leaves an unsigned `.aab` (for Google Play) and `.apk`. The upload
  key is kept outside this repository, which is public. To sign the bundle:
  `jarsigner -keystore menduch-subida.jks app-release.aab subida`.
- **Each upload** needs a higher `versionCode` in `app/build.gradle`.
- **Once published**, put its address in `PLAY_URL` (`in-app.ts`) and the home page offers it.
