# Pitstop

A car maintenance tracker for two phones: oil changes, fill-ups, a fix list for the garage,
service history, costs, and the yearly Moroccan papers (vignette, visite technique, insurance).
No App Store: it's a web app you add to your home screen. Dark theme only.

## How it works

- **Home**: fuel pump (L/100 km from your fill-ups), odometer and speed gauge, what is coming up, and the oil jug.
  The gauge, odometer and jug animate when the screen opens.
- **Fixes**: a list for the garage. Each item is *Fix soon*, *Next garage visit* or *Whenever*.
  Open an item for a photo, a note and the cost. A cost lands in Costs as a repair.
  *Share list* sends the open items to the garage.
- **Add** (the centre button): fill-up, service, payment, fix, or a paper.
  - A **fill-up** takes the amount in MAD and the station, and works out litres from the diesel price.
  - A **service** lists what was done (oil, filters, brakes, tires...). Each job can set its own reminder.
    Ticking fixes from your list marks them done.
  - A **payment** (insurance, vignette, visite technique, other) sets the next due date.
- **Upcoming**: every reminder in one list: oil, vignette, visite technique, insurance, timing belt and any part you track.
  Reminders that still need a date or an interval show up under *Needs info*.
- **Costs**: totals by year and by category (fuel, service, repairs, insurance and tax), grouped by month.
- **Settings**: car details, notifications, car papers (scans), a car scan importer (paste an OBD report), CSV export, backup, sync.

Nothing is pre-filled. The first time you open the app it asks for your car and mileage.

### Estimates
- **km a day** needs at least a week of mileage updates. Until then the app shows kilometres, not "in about 3 weeks".
- **L/100 km** assumes you fill the tank each time, and needs two fill-ups with different mileage.
- The vignette is due by 31 January. A payment made between 1 November and 31 January counts for that year.

### Photos and scans stay on the phone that took them
Fix photos, receipts and paper scans are stored in that phone's browser storage (IndexedDB),
not in the synced data, so the sync file stays small. The other phone sees that a file exists, not the file.

### Notifications
A web app cannot wake a phone by itself. Pitstop shows its notifications **when you open it**
(once per reminder per day, after the time you set). On iPhone they need the app on the Home Screen (iOS 16.4+).

### Sync
Data lives in `data.json` in a **private** GitHub repo. Each phone pulls, merges per record
(newest edit wins, deletes are tombstones), and pushes. If both phones push at once, GitHub rejects
the stale one, which pulls and merges again. It syncs every 15 s while open and a few seconds after each change.
It works offline and catches up later.

## Install on iPhone

1. Open the app URL in **Safari**, tap Share, then **Add to Home Screen**.
2. Open **Pitstop** from the home screen and enter your car.

### First phone: set up sync (once)
1. Create a private repo, e.g. `pitstop-data` (empty is fine).
2. GitHub, Settings, Developer settings, **Fine-grained tokens**, Generate new token.
   - Repository access: **Only select repositories**, then `pitstop-data`
   - Permissions, Repository: **Contents: Read and write**
   - Expiration: the longest available. When it expires the app shows a sync error and you make a new one.
3. In the app: Settings, **Sync between phones**, enter your GitHub user, the repo name and the token.

### Second phone: join
On the first phone: Settings, Sync between phones, **Invite another phone**, and send the code privately
(it contains the token). On the second phone: open the app, paste the code under *Already use Pitstop on another phone?*.

## Development

Plain HTML, CSS and JS modules. No build step.

```bash
npm start   # http://localhost:8080
npm test    # unit tests: reminders, estimates, merge
```

- Logic without the DOM: `js/predict.js`, `js/merge.js`. Views are string templates in `js/views/`, drawn by `js/morph.js`,
  which keeps existing elements so the illustrations do not replay their animations on every change.
- The app icon is the dark icon from the design (`tools/icon-dark.html`). Regenerate the PNGs with `node tools/make-icons.cjs` (needs Playwright).
- After changing app files, bump `CACHE` in `sw.js`.
