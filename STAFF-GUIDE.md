# CAASUC 3 RCAF 2026 — Staff Operations & Encoding Guide

**CLSU Cultural Affairs Office · Regional Culture and the Arts Festival**  
NEUST, Cabanatuan City · **6–10 December 2026** · 12 Competing Region III SUCs  
Awarding Ceremony: **9 December 2026, 8:00 PM · NEUST Closed Gym**

---

## 1. Quick Links & Access

| Purpose | URL | Access |
| --- | --- | --- |
| **Public Live Tally** | https://clsu-caasuc-tally.vercel.app | Open to everyone |
| **Hall Projector Screen** | https://clsu-caasuc-tally.vercel.app/display | Open (press `F11` for fullscreen) |
| **Staff Result Encoder** | https://clsu-caasuc-tally.vercel.app/encode | Password: *`<assigned by CAO Tabulation Head>`* |
| **Tabulation QA Checks** | https://clsu-caasuc-tally.vercel.app/admin | Committee Head / Admin only |
| **Master Google Sheet** | *Ask CAO Tabulation Head for link* | Authorized editors only |

> **Important:** The live tally is an **unofficial display** for spectators and delegations. Always keep the **signed tabulation sheets** of the Board of Judges as the official legal record.

---

## 2. How to Encode Results (Recommended: Web Staff Portal)

Use **https://clsu-caasuc-tally.vercel.app/encode** on any laptop, tablet, or phone. You do **not** need to open the spreadsheet or compute points manually.

### Step 1 — Sign In
1. Open **https://clsu-caasuc-tally.vercel.app/encode**.
2. Enter the designated staff password assigned by the CAO Tabulation Head (tap **Show** if you want to double-check your typing).
3. Click **Sign in to Encoder →**.

### Step 2 — Select Category & Competition
1. Pick the **Category / cluster** (e.g., `Dance`, `Music`, `Literary Arts`, `Visual Arts`, `Dramatic Arts`, `Special Category`).
2. Pick the **Competition / event** from the filtered dropdown.
3. Verify the **scale pill** and **schedule/venue** shown below the dropdown so you are sure you picked the right event.

### Step 3 — Enter the Winners
1. For each place (`#1` to `#5`):
   - Pick the winning **University** from the dropdown (`CLSU`, `NEUST`, `TSU`, etc.).
   - *(Optional)* Type the **Title / performer / group name** (e.g., `Maglalatik`, `CLSU Rondalla Dancers`, `Juan Dela Cruz`).
   - **Points calculate automatically** on the right (`+10 pts`, `+8 pts`, `+6 pts`, `+4 pts`, `+2 pts`; or `+5/+4/+3/+2/+1` for the Talent Competition).
2. Leave unused rows blank (or click `×` to remove them). Blank rows show `awaiting` and are skipped automatically.
3. **Handling Ties:**
   - Set both tied schools to the **same place** (e.g., two rows set to `#1`). Both receive full points (`+10 pts` each).
   - **Skip the next place** per the manual (after two `#1`s, the next winner is **`#3`**, not `#2`). The form will warn you if a tie-skip is missed.
4. **Two winners from the same university (e.g., soloists):**
   - Allowed when they hold **different ranks** (e.g., `#1` and `#3`). The form will show a note asking you to confirm.
   - Entering the same school at the **same rank twice** is automatically blocked.
5. **Special / Custom Points:**
   - Only if a special award uses custom points outside the standard table, tick **Custom points override** and enter the exact point value.

### Step 4 — Check the Readback & Submit
1. Read the **Readback banner** above Section 3 (e.g., *`Readback: 5 placements · 30 points · ranks 6–13 credited from the event's participant list`*).
2. In **3 · Audit & Publish**:
   - Type your **Name / initials** (`Encoded by`) and the **Official form no.** (e.g., `TAB-014`).
   - Leave **Publish immediately** ticked to push results live, **or untick it** to save as a hidden **Draft** for later release.
3. Click **Review & submit** (wait until it says **Written** — do not double-click on slow Wi-Fi).
4. **Live update timing:** Published results appear on phones and the projector within **30 to 60 seconds**.

### Step 5 — Fixing a Mistake or Publishing a Draft
When you select a competition that already has entries, an **Already Encoded for "<Event>"** box appears automatically:
- **To publish a Draft (or hide a Live row):** click **Publish** / **Unpublish**.
- **To fix a wrong school, rank, or typo:** click **Retract** on the wrong row first, then submit the corrected row. **Never re-submit on top of a wrong row** without retracting it first, or both rows will score.
- **Sharing a laptop?** Click **Sign out** in the top-right corner when your shift ends.

---

## 3. Scoring Rules Quick Reference

Per the **CAASUC 3 Operational Manual 2026 (General Guidelines, Item 15)**:

| Place | Standard Events | Mr. & Ms. CAASUC 3 (Talent Competition) |
| --- | --- | --- |
| **1st Place (Gold)** | **10 pts** | **5 pts** |
| **2nd Place (Silver)** | **8 pts** | **4 pts** |
| **3rd Place (Bronze)** | **6 pts** | **3 pts** |
| **4th Place** | **4 pts** | **2 pts** |
| **5th Place** | **2 pts** | **1 pt** |
| **6th – 12th Place** | **1 pt each** *(auto-credited)* | **0 pts** |

- **Participation points (1 pt)** are credited **automatically** to every competing SUC listed in `COMPETITIONS!G` (`participants`) that did not place in the Top 5 — **you do NOT need to enter rows for 6th–12th place**.
- Participation points only activate **after an event has at least one published result**, so unplayed events never add premature points.
- Only the **Top 5 placements** are displayed under each competition card on the public board; participation points are included in the **Overall Standings** total.

---

## 4. Fallback: Editing Directly in Google Sheets

If you ever need to edit directly in the `RESULTS` tab of the Google Sheet:

| Column | Header | What to enter |
| --- | --- | --- |
| `A` | `timestamp` | **Leave blank** — auto-stamped when you enter a row or tick `published`. |
| `B` | `competition` | Pick from the dropdown. |
| `C` | `school` | Pick the SUC code from the dropdown (`CLSU`, `NEUST`, `TSU`, etc.). |
| `D` | `rank` | Pick `1`–`13` from the dropdown. |
| `E` | `entry_or_title` | Contestant / group name or title won *(optional)*. |
| `F` | `published` | Tick the checkbox (`TRUE`) to show on the public board; untick (`FALSE`) to hide. |
| `G` | `entered_by` | Encoder's initials *(internal audit only)*. |
| `H` | `form_no` | Tabulation sheet reference number *(internal audit only)*. |
| `I` | `points_override` | Leave blank unless overriding points for a special award. |
| `J` & `K` | `category_preview` / `points_preview` | **Read-only auto-preview** — do not overwrite these formulas. |

> **Golden Rule in Google Sheets:** **NEVER sort a single column** in `RESULTS`. Sorting one column scrambles the rows irreversibly. Do not edit `SCHOOLS`, `COMPETITIONS`, or `QA` unless authorized.

---

## 5. Hall Projector Setup (`/display`)

1. Open **https://clsu-caasuc-tally.vercel.app/display** on the projector laptop.
2. Press **`F11`** for full-screen mode.
3. The screen refreshes automatically every 60 seconds, displays the **Scan to follow** QR code for the audience, shows the latest 3 announced events in the bottom ticker, and auto-reloads every 30 minutes to prevent browser freezes.
4. Keep `/admin` and `/encode` **off** the projector screen.

---

## 6. Quick Troubleshooting

| Issue | What to do |
| --- | --- |
| Submitted results aren't showing yet | Wait **30–60 seconds** (cache refresh) and reload the public page. Confirm **Publish immediately** was ticked. |
| A school's points look wrong | Check `/encode` → **Already Encoded** for duplicate/typo rows, or ask the Committee Head to open `/admin` (shows exact spreadsheet row numbers for any errors). |
| Wrong school or rank was submitted | Open `/encode`, pick the event, click **Retract** on the wrong row, then submit the corrected placement. |
| Encoder says "Apps Script did not return JSON" or "Unauthorized" | Notify the Technical Admin immediately to verify Apps Script deployment and tokens. |
| Board says "Stale" or "Reconnecting" | Venue Wi-Fi dropped momentarily — the board keeps showing the last good standings and reconnects automatically once internet returns. |
