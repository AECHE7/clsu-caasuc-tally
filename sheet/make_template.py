"""Builds CAASUC-3-RCAF-2026-Tally.xlsx — upload to Google Drive and open
with Google Sheets, which converts it to a native Sheet keeping all four tabs,
the dropdowns and the QA formulas."""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

HEAD_FILL = PatternFill("solid", fgColor="1F2A33")
HEAD_FONT = Font(bold=True, color="FFFFFF", size=11)
NOTE_FONT = Font(italic=True, color="7A858E", size=10)

SCHOOLS = [
    ("ASCOT", "Aurora State College of Technology", "ASCOT"),
    ("BULSU", "Bulacan State University", "BulSU"),
    ("BASC", "Bulacan Agricultural State College", "BASC"),
    ("BPSU", "Bataan Peninsula State University", "BPSU"),
    ("CLSU", "Central Luzon State University", "CLSU"),
    ("NAAP", "National Aviation Academy of the Philippines", "NAAP"),
    ("NEUST", "Nueva Ecija University of Science and Technology", "NEUST"),
    ("PMMA", "Philippine Merchant Marine Academy", "PMMA"),
    ("PRMSU", "President Ramon Magsaysay State University", "PRMSU"),
    ("PSAU", "Pampanga State Agricultural University", "PSAU"),
    ("PSU", "Pampanga State University", "PSU"),
    ("TAU", "Tarlac Agricultural University", "TAU"),
    ("TSU", "Tarlac State University", "TSU"),
]

# Official 2026 line-up, taken from the CAASUC 3 PROGRAM (V2).
# Clusters follow the FINAL CAASUC 3 OPERATIONAL MANUAL 2026 event table.
# scale: blank = 10/8/6/4/2 + 1 for 6th-13th ; "talent" = 5/4/3/2/1
COMPETITIONS = [
    # Day 2 - December 7
    ("Literary Arts", "Pagsulat ng Sanaysay", "Dec 7, 8:00 AM - Mini Convention Nets Hall", ""),
    ("Literary Arts", "Essay Writing", "Dec 7, 8:00 AM - Mini Convention Nets Hall", ""),
    ("Literary Arts", "Pagkukuwento", "Dec 7, 8:00 AM - COE Seminar Room", ""),
    ("Literary Arts", "Oral Interpretation of Poetry", "Dec 7, 8:00 AM - Mini Convention Wright Hall", ""),
    ("Literary Arts", "Story Telling", "Dec 7, 10:00 AM - COE Seminar Room", ""),
    ("Literary Arts", "Persuasive Oratory", "Dec 7, 10:00 AM - Mini Convention Wright Hall", ""),
    ("Music", "Live Band Competition", "Dec 7, 7:00 PM - NEUST Grandstand", ""),
    # Day 3 - December 8
    ("Dance", "Folk Dance", "Dec 8, 8:00 AM - Closed Gym", ""),
    ("Dance", "Indigenous Dance", "Dec 8, 10:00 AM - Closed Gym", ""),
    ("Dance", "Contemporary Dance", "Dec 8, 1:00 PM - Closed Gym", ""),
    ("Dance", "Street Dance", "Dec 8, 4:00 PM - Closed Gym", ""),
    ("Music", "Pop Solo", "Dec 8, 8:00 AM - Amphitheater", ""),
    ("Music", "Violin", "Dec 8, 8:00 AM - COED Auditorium", ""),
    ("Music", "Vocal Duet", "Dec 8, 10:00 AM - Amphitheater", ""),
    ("Music", "Piano", "Dec 8, 10:00 AM - COED Auditorium", ""),
    ("Music", "Banduria", "Dec 8, 1:00 PM - COED Auditorium", ""),
    ("Music", "Kundiman", "Dec 8, 1:00 PM - Amphitheater", ""),
    ("Music", "Classical Guitar", "Dec 8, 4:00 PM - COED Auditorium", ""),
    ("Visual Arts", "On-the-Spot Poster Making", "Dec 8, 8:00 AM - COARCH Seminar Room", ""),
    ("Visual Arts", "Pencil Drawing", "Dec 8, 8:00 AM - COARCH Seminar Room", ""),
    ("Visual Arts", "Charcoal Rendering", "Dec 8, 8:00 AM - COARCH Seminar Room", ""),
    ("Visual Arts", "Painting", "Dec 8, 8:00 AM - COARCH Seminar Room", ""),
    ("Visual Arts", "Photography Contest", "Dec 8, 8:00 AM - COARCH Seminar Room", ""),
    ("Special Category", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "Dec 8, 4:00 PM - Amphitheater", "talent"),
    # Day 4 - December 9
    ("Music", "Standard Chorale Competition", "Dec 9, 8:00 AM - Amphitheater", ""),
    ("Music", "Show Choir Competition", "Dec 9, 1:00 PM - Amphitheater", ""),
    ("Dramatic Arts", "Short and Sweet Play (Dialogue)", "Dec 9, 8:00 AM - COED Auditorium", ""),
    ("Dramatic Arts", "Radio Drama", "Dec 9, 8:00 AM - The Blaze Office", ""),
    ("Dramatic Arts", "Short and Sweet Play (Musical)", "Dec 9, 10:30 AM - COED Auditorium", ""),
    ("Special Category", "Mr. and Ms. CAASUC 3 Coronation Night", "Dec 9, 5:00 PM - Closed Gym", ""),
]

def head(ws, cols, widths):
    for i, (c, w) in enumerate(zip(cols, widths), start=1):
        cell = ws.cell(row=1, column=i, value=c)
        cell.fill, cell.font = HEAD_FILL, HEAD_FONT
        cell.alignment = Alignment(vertical="center")
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"

wb = Workbook()

# ---------------- SCHOOLS ----------------
ws = wb.active
ws.title = "SCHOOLS"
head(ws, ["code", "name", "short", "logo_url"], [12, 52, 12, 34])
for r, (code, name, short) in enumerate(SCHOOLS, start=2):
    ws.cell(row=r, column=1, value=code)
    ws.cell(row=r, column=2, value=name)
    ws.cell(row=r, column=3, value=short)

# ---------------- COMPETITIONS ----------------
ws = wb.create_sheet("COMPETITIONS")
head(ws, ["id", "cluster", "name", "schedule", "status", "scale", "participants"],
     [8, 18, 46, 44, 12, 10, 30])
for r, (cluster, name, sched, scale) in enumerate(COMPETITIONS, start=2):
    ws.cell(row=r, column=1, value=f"C{r-1:03d}")
    ws.cell(row=r, column=2, value=cluster)
    ws.cell(row=r, column=3, value=name)
    ws.cell(row=r, column=4, value=sched)
    ws.cell(row=r, column=5, value="pending")
    ws.cell(row=r, column=6, value=scale)
    # ALL = every school in SCHOOLS competed. Replace with a comma-separated
    # list of codes for events where only some SUCs entered.
    ws.cell(row=r, column=7, value="ALL")
ws.cell(row=len(COMPETITIONS) + 3, column=3,
        value='scale: leave blank for 10/8/6/4/2. Only the talent competition uses '
              '"talent" (5/4/3/2/1).').font = NOTE_FONT
ws.cell(row=len(COMPETITIONS) + 4, column=3,
        value='participants: ALL, or a comma-separated list of school codes. Every '
              'listed school that is not in the top five is awarded its 1 participation '
              'point automatically - you do NOT enter a row for it.').font = NOTE_FONT

# ---------------- RESULTS ----------------
ws = wb.create_sheet("RESULTS")
head(ws, ["timestamp", "competition", "school", "rank", "entry", "published",
          "entered_by", "form_no", "points_override"],
     [18, 46, 12, 9, 30, 12, 16, 12, 16])

LAST = 600
dv_comp = DataValidation(
    type="list", formula1=f"=COMPETITIONS!$C$2:$C${len(COMPETITIONS)+1}",
    allow_blank=True, showErrorMessage=True,
    errorTitle="Not a listed competition",
    error="Pick from the COMPETITIONS tab.")
dv_school = DataValidation(
    type="list", formula1=f"=SCHOOLS!$A$2:$A${len(SCHOOLS)+1}",
    allow_blank=True, showErrorMessage=True,
    errorTitle="Not a competing school",
    error="Pick a school code from the SCHOOLS tab.")
dv_rank = DataValidation(
    type="list", formula1='"1,2,3,4,5,6,7,8,9,10,11,12,13"',
    allow_blank=True, showErrorMessage=True,
    errorTitle="Rank must be 1-13",
    error="1-5 are the announced places. 6-13 each earn 1 participation point.")
dv_pub = DataValidation(
    type="list", formula1='"TRUE,FALSE"', allow_blank=True, showErrorMessage=True,
    errorTitle="TRUE or FALSE", error="TRUE publishes the row to the public board.")

for dv, col in ((dv_comp, "B"), (dv_school, "C"), (dv_rank, "D"), (dv_pub, "F")):
    ws.add_data_validation(dv)
    dv.add(f"{col}2:{col}{LAST}")

for r in range(2, LAST + 1):
    ws.cell(row=r, column=6, value=False)

# ---------------- QA ----------------
ws = wb.create_sheet("QA")
head(ws, ["check", "count", "what it means"], [38, 10, 68])
rows = [
    ("Rows entered", f'=COUNTA(RESULTS!B2:B{LAST})',
     "Total non-empty result rows."),
    ("Rows published", f'=COUNTIF(RESULTS!F2:F{LAST},TRUE)',
     "Rows currently visible on the public board."),
    ("Blank school", f'=SUMPRODUCT((RESULTS!B2:B{LAST}<>"")*(RESULTS!C2:C{LAST}=""))',
     "A competition was typed without a school. Fix before publishing."),
    ("Blank rank", f'=SUMPRODUCT((RESULTS!B2:B{LAST}<>"")*(RESULTS!D2:D{LAST}=""))',
     "A row that will never score. Fix before publishing."),
    ("Duplicate school in a competition",
     f'=SUMPRODUCT((RESULTS!B2:B{LAST}<>"")*(COUNTIFS(RESULTS!B2:B{LAST},RESULTS!B2:B{LAST},RESULTS!C2:C{LAST},RESULTS!C2:C{LAST})>1))',
     "Same school twice in one competition. Confirm with the committee whether that is legal."),
]
for r, (label, formula, meaning) in enumerate(rows, start=2):
    ws.cell(row=r, column=1, value=label)
    ws.cell(row=r, column=2, value=formula)
    ws.cell(row=r, column=3, value=meaning)
ws.cell(row=len(rows) + 3, column=1,
        value="Anything above zero in the blank/duplicate rows needs fixing before those "
              "results are published. /admin shows the exact spreadsheet row numbers.").font = NOTE_FONT

wb.save("sheet/CAASUC-3-RCAF-2026-Tally.xlsx")
print("wrote sheet/CAASUC-3-RCAF-2026-Tally.xlsx")
print(f"  SCHOOLS: {len(SCHOOLS)} rows")
print(f"  COMPETITIONS: {len(COMPETITIONS)} official 2026 events")
print(f"  RESULTS: dropdowns on B, C, D, F down to row {LAST}")
