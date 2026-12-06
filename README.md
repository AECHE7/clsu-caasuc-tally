# CAASUC 3 RCAF 2026 — Live Medal Tally

**Culture and the Arts Festival 3 · Regional Culture and the Arts Festival**
NEUST, Cabanatuan City · **6–10 December 2026** · 13 SUCs of Region 3
Awarding: **9 December, 8:00 PM, Closed Gym** — the tally must be final by then.

A live scoreboard for the Regional Culture and the Arts Festival. Google Sheets
is the database, Next.js on Vercel is the public face.

**Tabulators type into a spreadsheet.** There is no encoder app to build, no
login for them to forget, and no database to administer. A `published`
checkbox is the publish gate.

| Route | Who it is for |
| --- | --- |
| `/` | The public board: standings plus results by competition |
| `/display` | Projector / hall screen. Huge type, polls slowly, no interaction |
| `/admin` | Tabulation checks. Lists data problems with real spreadsheet row numbers |
| `/api/standings` | The cached JSON the pages read |

## Scoring

Transcribed from the **FINAL CAASUC 3 OPERATIONAL MANUAL 2026**, General
Guidelines item 15 — "A point system shall be used in all contest categories":

| Place | Points |
| --- | --- |
| 1st | 10 |
| 2nd | 8 |
| 3rd | 6 |
| 4th | 4 |
| 5th | 2 |
| **6th – 13th** | **1 each** |

Two things follow from that last row, and both are easy to get wrong:

- A rank runs from **1 to 13**, not 1 to 5. If judges do rank beyond fifth,
  enter those rows; otherwise the `participants` column covers it.
- Only the **top five are announced** per event ("The top five (5) contestants
  for each event shall be declared/announced immediately right after the
  contest"), so the public page lists only places 1–5 under each competition
  while still counting participation points in the standings.

**One documented exception.** The Mr. and Ms. CAASUC 3 Talent Competition
awards "a corresponding point of 5, 4, 3, 2, 1 to the 1st, 2nd, 3rd, 4th and
5th placers … added to the overall points of SUC winners in the overall tally".
That competition is marked `talent` in the `scale` column of `COMPETITIONS`.
For any other one-off award, put a number in `points_override` on the row.

> **The manual specifies no tie-break for the overall tally.** The ordering
> used here — total points, then most 1st places, then 2nd, and so on — is an
> assumption carried over from the sibling NCR festival system. **Confirm it
> with Prof. Jose Mangahas, Jr. (Chairperson, CAASUC 3 Board of Management)
> before the awarding.** It is one line in `lib/standings.ts`.

The manual also settles two things in your favour: the Board of Judges'
decision is final, and "no protest or complaint shall be entertained", so no
protest workflow is needed. A result that must change is simply corrected in
the sheet.

---

## Architecture

```
Google Sheet  ──▶  Apps Script web app  ──▶  Next.js route handler  ──▶  Vercel edge cache  ──▶  phones + projector
  (database)         (backend, doGet)         (validates + scores)        (30s, absorbs the crowd)
```

Tabulators type into the spreadsheet. Apps Script hands the three tabs to the
Next.js route handler, which validates and scores them. The result is cached at
Vercel's edge for 30 seconds, so **the audience never touches Apps Script** —
it sees roughly two requests a minute no matter how many people are watching.
That is what keeps Apps Script's 30-simultaneous-execution ceiling irrelevant
here, and it is why the token must stay server-side.

---

## Setup

About 30 minutes. Do steps 1 and 2 first — step 2 is the one a school Workspace
policy can block.

### 0. What you need

- Node 20 or newer (`node -v`)
- A **personal Gmail account** to own the spreadsheet and the script. Education
  domains often restrict Apps Script web-app audiences, and you cannot afford
  to discover that at 2am.
- A GitHub account and a Vercel account

### 1. Create the spreadsheet

1. Upload `sheet/CAASUC-3-RCAF-2026-Tally.xlsx` to Google Drive.
2. Right-click ▸ **Open with ▸ Google Sheets**. This converts it to a native
   Sheet, keeping all four tabs and the dropdowns.
3. `COMPETITIONS` already holds the **30 official events** with clusters,
   schedules and venues. Check it against the printed programme in case of late
   changes.
4. Select `RESULTS!F2:F600` ▸ **Insert ▸ Checkbox**, so `published` is a real
   tick box.
5. Check the `participants` column on `COMPETITIONS`. It ships as `ALL`
   (every school in `SCHOOLS`). Narrow it to a comma-separated list for any
   event where only some SUCs entered — this is what drives participation
   points, so a wrong list means a wrong tally.
6. **Protect the reference tabs.** Right-click the `SCHOOLS` tab ▸ *Protect
   sheet*, allow only yourself. Repeat for `COMPETITIONS` and `QA`. Tabulators
   get edit rights on `RESULTS` only.

> **Never sort a single column.** Selecting column C and sorting it scrambles
> the row associations irreversibly, and sheet protection does not stop an
> editor who has rights on that range. Sort whole rows, or not at all.

### 2. Deploy the Apps Script backend

1. In the spreadsheet: **Extensions ▸ Apps Script**. Delete the stub
   `myFunction`, paste the whole of `apps-script/Code.gs`, and save.
2. **Project Settings ▸ Script Properties** — add three:
   | Property | Value |
   | --- | --- |
   | `TALLY_TOKEN` | a long random string (`openssl rand -hex 24`). Reads **published rows only**. |
   | `TALLY_ADMIN_TOKEN` | a **different** long random string. Reads everything, for `/admin`. |
   | `POLL_MS` | optional, e.g. `60000`. How often every viewer polls. |

   `POLL_MS` is the dial to turn if CDN request usage climbs during the
   awarding ceremony — it takes effect for everyone within about a minute,
   **with no redeploy**, which matters because deploys are frozen during the
   event.
3. **Deploy ▸ New deployment ▸ ⚙ ▸ Web app**
   - Description: `tally v1`
   - Execute as: **Me**
   - Who has access: **Anyone** — *not* "Anyone with Google account". If the
     **Anyone** option is missing, your Workspace admin has disabled it; move
     the spreadsheet to a personal Gmail account and redeploy there.
4. Authorise it when prompted. On a personal account you will pass through
   "Google hasn't verified this app" ▸ Advanced ▸ Go to (project).
5. Copy the **Web app URL**. It ends in `/exec`.
6. Test it in a browser with your token appended — it should return JSON:
   `https://script.google.com/macros/s/AKfycb.../exec?token=YOUR_TOKEN`
   Without the token it must return `{"ok":false,"error":"unauthorized"}`.

> **Redeploying later:** use **Deploy ▸ Manage deployments ▸ ✏️ ▸ Version: New
> version ▸ Deploy**. Choosing *New deployment* instead mints a brand-new URL
> and your live site keeps calling the old one.

### 3. Run it locally

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

```
APPS_SCRIPT_URL=https://script.google.com/macros/s/AKfycb.../exec
APPS_SCRIPT_TOKEN=the_public_token_from_step_2
APPS_SCRIPT_ADMIN_TOKEN=the_admin_token_from_step_2
ADMIN_KEY=pick-something-long
NEXT_PUBLIC_EVENT_NAME=CAASUC 3 RCAF 2026
```

Then:

```bash
npm test        # 27 checks on the scoring and parsing logic
npm run dev     # http://localhost:3000
```

Type a couple of rows into `RESULTS`, tick `published`, and refresh. If a
school does not appear, open `/admin` — it names the exact spreadsheet row.

To demo the board before any of this exists, set `DEMO_MODE=1` and it serves
fixture data.

### 4. Push to GitHub

```bash
git init
git add -A
git commit -m "CAASUC 3 RCAF 2026 live tally"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/caasuc-tally.git
git push -u origin main
```

`.env.local` is gitignored. Confirm it did not get committed — the token is the
only thing protecting your unpublished rows.

### 5. Deploy on Vercel

1. <https://vercel.com/new> ▸ import the repository ▸ **Deploy**. The first
   build succeeds but the board shows "Offline" until step 2 below.
2. **Settings ▸ Environment Variables** — add all four from `.env.local`
   (`APPS_SCRIPT_URL`, `APPS_SCRIPT_TOKEN`, `APPS_SCRIPT_ADMIN_TOKEN`,
   `ADMIN_KEY`, `NEXT_PUBLIC_EVENT_NAME`, and `NEXT_PUBLIC_SITE_URL` once you
   know the domain) for Production, Preview and Development.
3. **Settings ▸ Functions ▸ Function Region ▸ Singapore (`sin1`)** — the
   closest region to Nueva Ecija.
4. **Deployments ▸ Redeploy** so the variables take effect.

### 6. Verify the cache before the event

```bash
curl -sI https://your-app.vercel.app/api/standings | grep -i x-vercel-cache
```

Run it twice. First should say `MISS`, second `HIT`. If it says `MISS` every
time, caching is broken and every viewer is hitting Apps Script — stop and fix
it before the opening.

---

## During the festival

Competitions run **7, 8 and 9 December**; awarding is **9 December at 8:00 PM**.

- **Freeze deploys during competition blocks and the awarding.** Every
  deployment cold-starts the CDN cache in all regions at once, which is the one
  realistic way to spike Apps Script.
- **Watch Settings ▸ Usage once or twice a day**, specifically *CDN Requests*.
  Hobby includes 1,000,000 a month and **cache hits count**. Past ~200,000 in a
  day, raise the poll interval.
- Hobby keeps runtime logs for **one hour**. Look while it is happening.
- Keep the printed tabulation sheets. They are the legal record; this is a
  display.

### If request usage climbs too fast

In `app/page.tsx` change `useTally(30_000)` to `useTally(60_000)` and redeploy
between sessions. `/display` already runs at 60s.

### Should you pay for Pro?

One month of Vercel Pro is about 20 dollars and removes the single largest
operational risk: exceeding the Hobby CDN-request allowance pauses the **whole
team** for 30 days with no automatic resume, taking any other project on that
account down with it. Hobby is also restricted to non-commercial, personal use.

---

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Board shows "Offline" | `APPS_SCRIPT_URL` or `APPS_SCRIPT_TOKEN` missing or wrong in Vercel. Check the function logs. |
| `Apps Script did not return JSON` | The web app is deployed with the wrong audience. It must be **Anyone**, not "Anyone with Google account" — otherwise Google returns an HTML login page. |
| `Apps Script: unauthorized` | The token in Vercel does not match `TALLY_TOKEN` in Script Properties. |
| `Missing tab: RESULTS` | A tab was renamed. The script expects exactly `SCHOOLS`, `COMPETITIONS`, `RESULTS`. |
| Changes in the sheet take up to a minute to show | Expected: 20s of Apps Script cache plus 30s at the edge. Append `?fresh=1` to the Apps Script URL to bypass its own cache when testing. |
| Edits still not showing after a redeploy of the script | You created a *new deployment* instead of a new *version* of the existing one, so the old URL is frozen. See step 2. |
| A school sits at 0 that should not | `/admin` names the row. Usually a code typed by hand instead of picked from the dropdown. |
| Results appear that should not | Someone ticked `published`. Untick it; the board catches up within about a minute. |
| Admin page will not open | `ADMIN_KEY` not set in Vercel, or set only for Preview. |

## Project layout

```
apps-script/
  Code.gs                  the backend: doGet (read) and doPost (append)
app/
  page.tsx                 public board: podium, standings, results by cluster
  display/page.tsx         projector view
  admin/page.tsx           tabulation checks
  api/standings/route.ts   cached JSON endpoint
  api/admin-login/route.ts admin cookie
components/
  StandingsTable.tsx       the 13-row table, responsive
  CompetitionCard.tsx      one competition's top five
lib/
  standings.ts             scoring, tie-breaks, ranking    (tested)
  sheets.ts                Apps Script read and validation (tested)
  useTally.ts              polling with visibility gating and jitter
  demo.ts                  fixture data for DEMO_MODE=1
sheet/
  make_template.py         regenerates the workbook
  CAASUC-3-RCAF-2026-Tally.xlsx
```

## Still to confirm with the organisers

- [ ] **The tie-break for the overall tally.** Not in the manual. See Scoring.
- [ ] **Do tied entries take full points each, or split them?** Also not in the
      manual. The code assumes full points each with the next place skipped.
- [ ] **Is BULSU competing this year?** Bulacan State University holds seats on
      both the Board of Management and the Executive Board and appears in the
      programme's SUC roster, so it ships in `SCHOOLS`. If it is not fielding a
      delegation, delete its row — nothing else changes.
- [ ] **Who is authorised to tick `published`?**
- [ ] **Are participation placements (6th–13th) recorded per event**, or only
      the announced top five? The points rule implies they are; confirm who
      supplies those rankings.
- [ ] Are there per-cluster champions (Best in Dance, Best in Music) as well as
      the overall title?
