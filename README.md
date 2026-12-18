# Proofin Cam

A free, simple photo proof app for the trades. Make a job, take photos, and each one gets stamped with the date, time, place and job. It runs in the phone's browser (iPhone and Android) and can be added to the home screen like an app.

- **Simple.** Jobs, photos, send. That's it.
- **No account, no ads, no tracking, no subscription.** The app can't reach the internet. Photos leave the phone only when you send them.
- **Works with no signal.** Basements and new subdivisions are fine.
- **Stamped photos.** Date and time, job, address, note, GPS and your name. The stamp goes *under* the photo by default, so it never covers the work.
- **Honest.** A photo picked from the gallery always says so, with its own date.
- **Yours to change.** In Settings: what prints on the stamp and in what order, its size, colors, letters, date style and logo, the boxes each job has, and the app's text size and colors.

## Use it
Open the hosted page on the phone, then add it to the home screen (iPhone: Share → Add to Home Screen; Android: menu → Install app).

1. Tap **New job**. Give it a name and an address.
2. Tap **Take photo**.
3. Tap **Send all** (or open one photo and tap **Send**) to text or email them.

On iPhone, use it from the home-screen icon, not from a Safari tab: Safari can clear a site's saved data after 7 days without a visit. Deleting the home-screen icon deletes its photos too, so back up first (Settings → Backup). The app reminds you when a backup is due.

Photos live inside the app, not in your Photos app. To put one there, open it, tap **Send**, then **Save Image**.

Deleted photos wait in Settings → Backup → Recently deleted until you clear them.

## Files
- `index.html`: the whole app (HTML, CSS and JavaScript in one file, no libraries)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: offline use and installing to the home screen
- `tests/run-test.mjs`: the test run (headless Edge at phone size)

## Honest limits
- The time comes from the phone's clock and the location from the phone's GPS. A photo shows what the phone said at that moment.
- Each photo also gets a hidden SHA-256 fingerprint and a line in a log, so a changed copy can be spotted later. That catches mistakes and casual edits, not someone rebuilding the files on purpose with this public code.
- One photo per tap of the camera button (the browser opens the phone's own camera).

## License
MIT. See `LICENSE`.
