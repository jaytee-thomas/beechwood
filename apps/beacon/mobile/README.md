# Beacon for iPhone and Android

One tap (or "Hey Siri, start Beacon") counts down 3 seconds, starts recording, and sends your exact
GPS location to your people and every outlet you set up.

- **By itself:** connected accounts (Bluesky, Discord, Telegram, ntfy, Slack, Mastodon, IFTTT), and
  texts, calls and emails once the [Beacon server](../server/README.md) is set up.
- **One tap each:** the ready-written text, email, and the social apps that don't allow automatic posts.

There is no Beacon account. People, settings and recordings stay on the phone, and passwords for
connected accounts stay in its locked storage.

## Run it on your iPhone (Mac)

Needs Node 22.13 or newer, CocoaPods, and Xcode 26.4 or newer. Plug the iPhone in and unlock it.

```bash
npm install
DEVELOPER_DIR=/Applications/Xcode-26.6.app/Contents/Developer npx expo run:ios --device --configuration Release
```

`DEVELOPER_DIR` picks Xcode 26.6 for this one command only. The Xcode used for Visual Counter is not changed.

## Run it on Android

Needs Android Studio, and a phone with USB debugging on.

```bash
npm install
npx expo run:android --device --variant release
```

## Check the code

```bash
npm test
npm run typecheck
```

## Where things are

- `App.tsx`: decides which screen shows, and what happens when an alert starts and ends
- `src/alert.ts`, `src/outlets.ts`: the words that get sent, and the rules (tested)
- `src/screens/`: one file per screen
- `src/connect.ts`, `src/vault.ts`: accounts Beacon posts to by itself, and where their keys are kept
- `src/texter.ts`: talks to the Beacon server
- `src/sound.ts`, `src/VideoRecorder.tsx`, `src/evidence.ts`: recording and saved files
- `plugins/withSiri.js`: adds the Siri phrase to the iPhone app

`ios/` and `android/` are created by Expo and are not saved in git.

## Known limits

- Beacon never contacts 911. The Call 911 button opens the phone, and the person confirms the call.
- Video pauses while another app is on screen. A phone call can interrupt the sound.
- Android does not tell Beacon whether a text was sent, so Beacon does not claim that it was.
- On Android, "Hey Google, open Beacon" only opens the app. "Start when Beacon opens" adds the countdown.
