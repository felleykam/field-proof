# Field Proof

A free, open-source photo proof app for the trades. It runs in the phone's browser (iPhone and Android) and can be added to the home screen like an app.

- **No account, no ads, no tracking, no subscription.** The page's own security rule blocks it from reaching the internet. Photos leave the phone only when you send or save them.
- **Works with no signal.** Basements and new subdivisions are fine.
- **Stamped photos.** Date and time, job, address, lot, stage, shot, note, GPS, your name: you pick the lines, their order, size, colors, font, date style and logo. The stamp goes *under* the photo by default, so it never covers the work.
- **Honest.** A photo picked from the gallery always says so, with its own date. A marked-up copy says it's a copy, and the original is kept.
- **Checkable.** Every photo gets a SHA-256 fingerprint and a proof number, and every photo, move, trash and delete goes into a chained log. *Check my records* finds anything missing or changed. Anyone can check an exported zip with the shield button.
- **Proof code.** One tap on a job gives a short code (like `A827-FC03-C9CC-E2C6-EDF7`) to text to the office or GC. Later, a zip checked against that code shows its photos already existed when the code was sent.
- **Organized.** Jobs, then stages, then a checklist of shots to take. Job types and job boxes (address, lot, permit, anything) are yours to edit.
- **Gets the photos out.** Send or save photos, a zip of a job (photos, report, records, fingerprints), a one-file report, or print it to PDF. Full backup and restore.
- **Share a setup.** One code gives your whole crew the same stamp and job types.

## Use it
Open the hosted page on the phone, then add it to the home screen (iPhone: Share → Add to Home Screen; Android: menu → Install app).

On iPhone, use it from the home-screen icon, not from a Safari tab: Safari can clear a site's saved data after 7 days without a visit, and the home-screen app keeps its own photos separate from Safari's. Deleting the home-screen icon deletes its photos too, so back up first. The app reminds you when a backup is due.

Proof photos live inside the app, not in your Photos app. To put one there, open it and tap *Send or save*, then *Save Image*.

## Getting photos to the office
- **One photo:** open it, tap *Send or save*, and pick Messages, Mail or AirDrop. Texting can shrink a photo, which changes its fingerprint, so for proof send the zip.
- **A whole job:** tap *Zip* on the job. A big zip is too much for a text or most email: use AirDrop, or *Save to Files* and then Google Drive, OneDrive or iCloud.
- **Same day, for anything that might become a dispute:** tap *Proof code* and text it to the office or GC.

## Files
- `index.html`: the whole app (HTML, CSS and JavaScript in one file, no libraries)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: offline use and installing to the home screen

`index.html` also works by itself (for example opened from a computer), just without offline install.

## Honest limits
- The time comes from the phone's clock and the location from the phone's GPS. A proof photo shows what the phone said at that moment. It can't prove the clock was right. If the clock goes backward or the time zone changes between photos, the stamp says so.
- A photo picked from the gallery is marked *Gallery*, with the date from the file when there is one, or "unknown" when there isn't.
- The fingerprints and the chained log catch mistakes and casual edits. Someone who knows how could rebuild a whole log on purpose with this public code. That's why the proof code matters: once it's sent to someone else, nobody can quietly redo the photos before it.
- **Privacy:** a job's zip includes a fingerprints-only outline of the app's whole log (entry numbers and hashes, no names, notes or photos), so a proof code can be checked against it. It shows how many log entries the phone has, nothing more.
- Field Proof takes one photo per tap of the camera button (the browser opens the phone's own camera). A rapid-fire camera inside the app is on the to-do list.

## License
MIT. See `LICENSE`.
