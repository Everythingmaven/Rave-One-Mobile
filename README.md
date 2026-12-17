# RAVE ONE Mobile Transfer

Transfer audio, saved crates, hot cues, tempo, beatgrids, and track metadata from RAVE ONE Studio Suite to the RAVE ONE Mobile library. The transfer is a single versioned `.ravetransfer` file. The exporter pairs each original audio file with its saved metadata and writes the package locally. The mobile importer stores the result on the device in one transaction.

## Try it

Run `npm run dev`. Open `http://localhost:3000/desktop/` on the export machine and `http://localhost:3000/mobile/` in a local test browser.

1. In Studio Suite, export a metadata backup from Settings. On the laptop transfer page, select that JSON file and the original audio files. Click **Create transfer**.
2. Move the resulting `.ravetransfer` file to the phone through a file-sharing method you use, such as AirDrop to iOS or USB file transfer to Android.
3. Serve the mobile page from an HTTPS origin the phone can reach. Open it in Safari on iOS or Chrome on Android and use **Add to Home Screen** or **Install app**, when offered. Open that same installed app, select **Import transfer**, and choose the file in the system file picker.
4. Browse crates, search tracks, open an audio preview, and use saved hot cues to seek. The preview displays the transferred beatgrid BPM and first-beat offset.

After the first successful HTTPS load, the installed web app can reopen offline. Its library belongs to that origin and browser profile. Clearing app or browser site data can remove the imported library. Keep the transfer file or original laptop library for recovery. Available device storage and browser audio codec support apply. Transfers update tracks and crates with matching IDs and preserve other entries on the phone.

## Studio Suite integration

The previous Studio Suite checkout was absent when this workspace opened. The standalone exporter can use a metadata backup from that build right away. The module below is ready to connect when the desktop source is available.

Copy `desktop/install-button.js`, `desktop/mobile-export.js`, and `mobile/transfer.js` into their matching folders in Studio Suite. Import `mountMobileTransfer` in the settings UI and mount it after that panel renders.

```js
import { mountMobileTransfer } from '../desktop/install-button.js'

// Inside the existing Settings panel renderer
mountMobileTransfer(settingsBody, () => ({
  tracks,
  crates: playlists,
  readCues: id => read('cues-' + id, []),
  getAudio: track => track.demo === undefined ? getFile(track.id) : null
}))
```

Use the original library module's `getFile` to obtain IndexedDB audio. Include these three files in desktop packaging and allow their exact URLs in the Electron custom protocol and browser preview server. To export a crate selection, pass `crateIds` and `includeUnfiled: false`. The export reports missing audio and synthetic demo tracks without source files. Beatgrids in the earlier Studio Suite build had a fixed origin at zero and used the track BPM. The exporter preserves a stored `beatgrid: {bpm, offset}` when present. Version 1 supports constant-tempo grids.

## Verification and boundaries

Run `npm test` for format, audio, ordered crate, cue, beatgrid, and validation checks. A Chromium smoke test verified the laptop export, file download, mobile import, WAV decode, beatgrid display, hot-cue seeking, and persistence after reload. The mobile receiver is an installable web app and library preview. Native Android and iOS projects wrap the receiver. The previous Studio Suite source and an existing RAVE Mobile project were unavailable in this workspace. This package includes a standalone exporter, desktop integration module, and native receiver projects.

## Direct laptop-to-phone pairing

Run `npm run dev -- --pair` for local testing. For a phone on your own LAN, set `RAVE_BIND` to the laptop’s LAN IP before starting the server, then open the exporter at that address. In the exporter, select **Create pairing link**. Open that link on the phone and press **Receive library**. The link expires after 15 minutes. The laptop keeps a temporary copy until the receiver successfully saves it or the link expires. Pairing accepts up to 512 MiB per link. Use the file workflow for larger transfers.

For local HTTPS, set `RAVE_TLS_CERT` and `RAVE_TLS_KEY` to certificate and key files trusted by the phone. Open the exporter at the laptop address that the phone can reach before creating the link. In the native app, open **Receive by link** and paste the HTTPS URL. For an HTTP preview protected by a browser login, use the mobile web app in the same signed-in browser origin. The pairing service is opt-in and can stay on the laptop.

## Native Android and iOS builds

Use Node.js 22+ and run `npm ci`, then `npx cap sync`.

- **Android** uses JDK 21, Android SDK 35, and Android Build Tools 34.0.0. Run `cd android && ./gradlew assembleDebug`. The debug APK lands in `android/app/build/outputs/apk/debug/`.
- **iOS** uses Xcode and Swift Package Manager. Open `ios/App/App.xcodeproj`, choose the App scheme, and run it on a simulator. On an iPhone, select your Apple development team and provision the bundle ID `studio.raveone.mobile`. A TestFlight or App Store build uses your Apple distribution credentials.
- The **Mobile Beta builds** workflow builds a debug APK and an unsigned iOS simulator app. It does not publish to either store.
