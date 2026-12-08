"""Builds CAASUC-3-RCAF-2026-Tally.xlsx — upload to Google Drive and open
with Google Sheets, which converts it to a native Sheet keeping all tabs,
dropdowns, conditional formatting, live category/points previews, and QA formulas."""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter

# CLSU & CAASUC 3 Brand Palette
CLSU_GREEN = "0B4F2A"
CLSU_GREEN_DARK = "07361C"
CLSU_GOLD = "E5B84B"
MINT_SOFT = "F2F8F4"
PUBLISHED_BG = "DCFCE7"
PUBLISHED_FG = "14532D"
ERROR_BG = "FEE2E2"
ERROR_FG = "991B1B"
PREVIEW_HEAD = "14532D"
PREVIEW_BG = "F8FAFC"

HEAD_FILL = PatternFill("solid", fgColor=CLSU_GREEN)
HEAD_FONT = Font(bold=True, color="FFFFFF", size=11)
PREVIEW_HEAD_FILL = PatternFill("solid", fgColor=PREVIEW_HEAD)
PREVIEW_HEAD_FONT = Font(bold=True, color=CLSU_GOLD, size=11)
ZEBRA_FILL = PatternFill("solid", fgColor=MINT_SOFT)
PREVIEW_FILL = PatternFill("solid", fgColor=PREVIEW_BG)
NOTE_FONT = Font(italic=True, color="4B5563", size=10)
TITLE_FONT = Font(bold=True, color=CLSU_GREEN_DARK, size=14)
SUB_FONT = Font(bold=True, color=CLSU_GREEN, size=11)
GOLD_BORDER = Border(bottom=Side(style="medium", color=CLSU_GOLD))

SCHOOLS = [
    ("ASCOT", "Aurora State College of Technology", "ASCOT"),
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


def head(ws, cols, widths, preview_from=None):
    ws.row_dimensions[1].height = 28
    for i, (c, w) in enumerate(zip(cols, widths), start=1):
        cell = ws.cell(row=1, column=i, value=c)
        if preview_from and i >= preview_from:
            cell.fill, cell.font = PREVIEW_HEAD_FILL, PREVIEW_HEAD_FONT
        else:
            cell.fill, cell.font = HEAD_FILL, HEAD_FONT
        cell.border = GOLD_BORDER
        cell.alignment = Alignment(vertical="center")
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"


wb = Workbook()

# ---------------- SCHOOLS ----------------
ws = wb.active
ws.title = "SCHOOLS"
head(ws, ["code", "name", "short", "logo_url"], [12, 54, 12, 34])
for r, (code, name, short) in enumerate(SCHOOLS, start=2):
    ws.cell(row=r, column=1, value=code).font = Font(bold=True, color=CLSU_GREEN_DARK)
    ws.cell(row=r, column=2, value=name)
    ws.cell(row=r, column=3, value=short)
    if r % 2 == 1:
        for col in range(1, 5):
            ws.cell(row=r, column=col).fill = ZEBRA_FILL

# ---------------- COMPETITIONS ----------------
ws = wb.create_sheet("COMPETITIONS")
head(ws, ["id", "cluster", "name", "schedule", "status", "scale", "participants"],
     [8, 18, 48, 44, 12, 10, 30])
for r, (cluster, name, sched, scale) in enumerate(COMPETITIONS, start=2):
    ws.cell(row=r, column=1, value=f"C{r-1:03d}")
    ws.cell(row=r, column=2, value=cluster)
    ws.cell(row=r, column=3, value=name)
    ws.cell(row=r, column=4, value=sched)
    ws.cell(row=r, column=5, value="pending")
    ws.cell(row=r, column=6, value=scale)
    # Talent competition has no participation points in the manual.
    ws.cell(row=r, column=7, value="" if scale == "talent" else "ALL")
    if r % 2 == 1:
        for col in range(1, 8):
            ws.cell(row=r, column=col).fill = ZEBRA_FILL

ws.cell(row=len(COMPETITIONS) + 3, column=3,
        value='scale: leave blank for 10/8/6/4/2. Only the talent competition uses '
              '"talent" (5/4/3/2/1).').font = NOTE_FONT
ws.cell(row=len(COMPETITIONS) + 4, column=3,
        value='participants: ALL, or a comma-separated list of school codes. Every '
              'listed school that is not in the top five is awarded its 1 participation '
              'point automatically - you do NOT enter a row for it.').font = NOTE_FONT

# ---------------- RESULTS ----------------
ws = wb.create_sheet("RESULTS")
head(
    ws,
    [
        "timestamp",
        "competition",
        "school",
        "rank",
        "entry_or_title",
        "published",
        "entered_by",
        "form_no",
        "points_override",
        "category_preview (auto)",
        "points_preview (auto)",
    ],
    [19, 46, 12, 8, 34, 12, 16, 12, 16, 20, 20],
    preview_from=10,
)

LAST = 600
COMP_END = len(COMPETITIONS) + 1

dv_comp = DataValidation(
    type="list", formula1=f"=COMPETITIONS!$C$2:$C${COMP_END}",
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
    # Column J: live Category/Cluster lookup from COMPETITIONS
    c_cat = ws.cell(
        row=r,
        column=10,
        value=f'=IF(B{r}="","",IFERROR(INDEX(COMPETITIONS!$B$2:$B${COMP_END},MATCH(B{r},COMPETITIONS!$C$2:$C${COMP_END},0)),"Not listed"))',
    )
    c_cat.fill = PREVIEW_FILL
    c_cat.font = Font(color="374151", size=10)
    # Column K: live Points preview (respects points_override, talent scale, and default 10/8/6/4/2/1)
    c_pts = ws.cell(
        row=r,
        column=11,
        value=(
            f'=IF(OR(B{r}="",D{r}=""),"",'
            f'IF(I{r}<>"",I{r},'
            f'IF(IFERROR(INDEX(COMPETITIONS!$F$2:$F${COMP_END},MATCH(B{r},COMPETITIONS!$C$2:$C${COMP_END},0)),"")="talent",'
            f'IF(D{r}<=5,6-D{r},0),'
            f'IF(D{r}<=5,12-2*D{r},IF(D{r}<=13,1,0)))))'
        ),
    )
    c_pts.fill = PREVIEW_FILL
    c_pts.font = Font(bold=True, color=CLSU_GREEN_DARK, size=10)
    c_pts.alignment = Alignment(horizontal="right")

# Conditional formatting: highlight published rows in soft green, incomplete rows in soft red
ws.conditional_formatting.add(
    f"A2:I{LAST}",
    FormulaRule(
        formula=["$F2=TRUE"],
        fill=PatternFill("solid", fgColor=PUBLISHED_BG),
        font=Font(color=PUBLISHED_FG),
    ),
)
ws.conditional_formatting.add(
    f"A2:I{LAST}",
    FormulaRule(
        formula=['AND($B2<>"",OR($C2="",$D2=""))'],
        fill=PatternFill("solid", fgColor=ERROR_BG),
        font=Font(color=ERROR_FG),
    ),
)

# ---------------- QA ----------------
ws = wb.create_sheet("QA")
head(ws, ["check", "count", "what it means"], [38, 12, 72])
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
    ws.cell(row=r, column=1, value=label).font = Font(bold=True)
    c_val = ws.cell(row=r, column=2, value=formula)
    c_val.alignment = Alignment(horizontal="right")
    c_val.font = Font(bold=True, color=CLSU_GREEN_DARK)
    ws.cell(row=r, column=3, value=meaning)
    if r % 2 == 1:
        for col in range(1, 4):
            ws.cell(row=r, column=col).fill = ZEBRA_FILL

ws.cell(row=len(rows) + 3, column=1,
        value="Anything above zero in the blank/duplicate rows needs fixing before those "
              "results are published. /admin shows the exact spreadsheet row numbers.").font = NOTE_FONT

# ---------------- HOW_TO_ENCODE ----------------
ws = wb.create_sheet("HOW_TO_ENCODE")
ws.column_dimensions["A"].width = 24
ws.column_dimensions["B"].width = 84
ws["A1"] = "CAASUC 3 RCAF 2026 — Tabulator Quick Guide"
ws["A1"].font = TITLE_FONT
ws["A2"] = "CLSU × CAASUC Region 3 Live Medal Tally · How to enter Category, Points & Titles Won"
ws["A2"].font = SUB_FONT

guide = [
    ("Column A (timestamp)", "Auto-filled by Apps Script when you enter a row or tick published. Do not type manually."),
    ("Column B (competition)", "Pick the event from the dropdown. Its Category/Cluster (Dance, Music, etc.) is automatically shown in Column J."),
    ("Column C (school)", "Pick the 3–5 letter SUC code from the dropdown (e.g., CLSU, NEUST, TSU)."),
    ("Column D (rank)", "Pick 1 to 13. Points are calculated automatically in Column K: 1st=10, 2nd=8, 3rd=6, 4th=4, 5th=2, 6th–13th=1 (Talent: 5/4/3/2/1)."),
    ("Column E (entry_or_title)", "Type the contestant/group name or title won (e.g., 'CLSU Rondalla Dancers' or 'Best in Talent — Maria Santos')."),
    ("Column F (published)", "Tick TRUE only after verifying the signed tabulation sheet. Unticked rows stay hidden from the public board."),
    ("Column G & H", "Internal audit: encoder name/initials (entered_by) and official tabulation form number (form_no). Never shown publicly."),
    ("Column I (points_override)", "Leave blank for normal events. Enter a number ONLY for special/minor awards that use custom points."),
    ("Column J & K (previews)", "Read-only auto-preview columns showing the Category and Points. Do not overwrite these formulas."),
    ("Important Rule", "NEVER sort a single column in RESULTS! Always sort whole rows, or do not sort at all."),
]
for idx, (col_name, desc) in enumerate(guide, start=4):
    c1 = ws.cell(row=idx, column=1, value=col_name)
    c1.font = Font(bold=True, color=CLSU_GREEN_DARK)
    c2 = ws.cell(row=idx, column=2, value=desc)
    c2.alignment = Alignment(wrap_text=True)
    if idx % 2 == 0:
        c1.fill = ZEBRA_FILL
        c2.fill = ZEBRA_FILL

wb.save("sheet/CAASUC-3-RCAF-2026-Tally.xlsx")
print("wrote sheet/CAASUC-3-RCAF-2026-Tally.xlsx")
print(f"  SCHOOLS: {len(SCHOOLS)} rows")
print(f"  COMPETITIONS: {len(COMPETITIONS)} official 2026 events")
print(f"  RESULTS: dropdowns, conditional formatting, and J/K live previews down to row {LAST}")
print("  HOW_TO_ENCODE: added tabulator quick guide")
