/**
 * CAASUC 3 RCAF 2026 — live tally backend.
 *
 * This is a CONTAINER-BOUND script: open the tally spreadsheet and choose
 * Extensions ▸ Apps Script, then paste this file in. Being bound means
 * SpreadsheetApp.getActive() returns the tally sheet with no ID to configure.
 *
 * It returns the three tabs almost verbatim. All validation and scoring happen
 * in the Next.js app, where they are unit-tested — this script's only jobs are
 * to read the sheet, cache the read, and check the shared token.
 *
 * SETUP (once):
 *   1. Project Settings ▸ Script Properties ▸ add:
 *        TALLY_TOKEN        a long random string (openssl rand -hex 24)
 *        TALLY_ADMIN_TOKEN  a DIFFERENT long random string
 *        POLL_MS            optional, e.g. 60000 — changes how often every
 *                           viewer polls, WITHOUT redeploying anything. This is
 *                           the dial to turn if request usage climbs mid-event.
 *        BANNER_TEXT        optional ceremony banner shown on / and /display,
 *                           e.g. "Awarding in progress — updates follow each announcement"
 *        HOLD_STANDINGS     optional ("true") — emergency kill-switch to pause
 *                           displaying standings during a judge recount.
 *   2. Deploy ▸ New deployment ▸ Web app
 *        Execute as:      Me
 *        Who has access:  Anyone                  <- NOT "Anyone with Google account"
 *   3. Copy the /exec URL. That URL plus the token goes in Vercel, never in a
 *      browser. Anyone holding both can read every row, published or not.
 *
 * REDEPLOYING: use Deploy ▸ Manage deployments ▸ (pencil) ▸ Version: New
 * version ▸ Deploy. Creating a *new deployment* mints a NEW URL and your
 * production site keeps calling the old one.
 */

var SHEET_SCHOOLS = 'SCHOOLS';
var SHEET_COMPETITIONS = 'COMPETITIONS';
var SHEET_RESULTS = 'RESULTS';
var SHEET_NEWS = 'NEWS';

var CACHE_KEY = 'tally-payload-v2';
var LIFEBOAT_KEY = 'tally-lifeboat-v2'; // last good payload, 6 hours
var CACHE_SECONDS = 30; // matches the Vercel edge TTL so most origin fetches hit this

/** Reads a tab from row 2 to the last used row. Never pulls empty rows. */
function readTab_(name, lastColumn) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) throw new Error('Missing tab: ' + name);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
}

/** Dates and checkboxes must survive JSON. Everything else passes through. */
function clean_(rows) {
  return rows.map(function (row) {
    return row.map(function (cell) {
      if (cell instanceof Date) return cell.toISOString();
      return cell;
    });
  });
}

/**
 * mode "public" strips everything the public board does not need: unpublished
 * rows, the publish flag itself, and the encoder/form columns. A leaked public
 * token then exposes nothing that is not already on the board. mode "admin"
 * returns everything and needs the separate TALLY_ADMIN_TOKEN.
 */
function buildPayload_(mode) {
  var props = PropertiesService.getScriptProperties();
  var pollMs = Number(props.getProperty('POLL_MS'));
  var bannerText = String(props.getProperty('BANNER_TEXT') || '').trim();
  var incomingEvent = String(props.getProperty('INCOMING_EVENT') || '').trim();
  var holdRaw = String(props.getProperty('HOLD_STANDINGS') || '').trim().toUpperCase();
  var holdStandings = holdRaw === 'TRUE' || holdRaw === '1' || holdRaw === 'YES';
  var results = clean_(readTab_(SHEET_RESULTS, 9));
  var competitions = clean_(readTab_(SHEET_COMPETITIONS, 7));

  if (mode !== 'admin') {
    results = results
      .filter(function (r) { return r[5] === true || String(r[5]).toUpperCase() === 'TRUE'; })
      .map(function (r) {
        // timestamp, competition, school, rank, entry, published, -, -, override
        return [r[0], r[1], r[2], r[3], r[4], true, '', '', r[8]];
      });
  }

  var newsSheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NEWS);
  var news = [];
  if (newsSheet && newsSheet.getLastRow() >= 2) {
    news = clean_(newsSheet.getRange(2, 1, newsSheet.getLastRow() - 1, 8).getValues());
    if (mode !== 'admin') {
      news = news
        .filter(function (n) { return n[6] === true || String(n[6]).toUpperCase() === 'TRUE'; })
        .map(function (n) { return [n[0], n[1], n[2], n[3], n[4], n[5], true, '']; });
    }
  }

  return {
    ok: true,
    mode: mode,
    updatedAt: new Date().toISOString(),
    pollMs: pollMs > 0 ? pollMs : null,
    banner: bannerText || null,
    incomingEvent: incomingEvent || null,
    holdStandings: holdStandings,
    schools: clean_(readTab_(SHEET_SCHOOLS, 4)),
    competitions: competitions,
    results: results,
    news: news
  };
}

function json_(obj) {
  // Apps Script web apps cannot set status codes or custom headers, so every
  // outcome — including failure — is a 200 carrying an `ok` flag.
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/** Returns 'admin', 'public' or null. Admin needs its own, separate token. */
function authorise_(token) {
  var props = PropertiesService.getScriptProperties();
  var adminToken = props.getProperty('TALLY_ADMIN_TOKEN');
  var publicToken = props.getProperty('TALLY_TOKEN');
  if (adminToken && token === adminToken) return 'admin';
  if (publicToken && token === publicToken) return 'public';
  return null;
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  try {
    var role = authorise_(params.token || '');
    if (!role) return json_({ ok: false, error: 'unauthorized' });

    // Admin asks for everything and is a handful of requests a day, so it is
    // never cached and never allowed to poison the public cache entry.
    var mode = role === 'admin' && params.mode === 'admin' ? 'admin' : 'public';
    var cache = CacheService.getScriptCache();
    var key = CACHE_KEY + ':' + mode;

    if (mode === 'public' && params.fresh !== '1') {
      var hit = cache.get(key);
      if (hit) {
        return ContentService.createTextOutput(hit).setMimeType(
          ContentService.MimeType.JSON
        );
      }
    }

    var payload = JSON.stringify(buildPayload_(mode));
    if (mode === 'public') {
      // put() throws past 100 KB. A cache miss is harmless, so never let it
      // break the response — but do keep a long-lived copy as a lifeboat.
      try { cache.put(key, payload, CACHE_SECONDS); } catch (ignored) {}
      try { cache.put(LIFEBOAT_KEY, payload, 21600); } catch (ignored) {}
    }
    return ContentService.createTextOutput(payload).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    // The spreadsheet read failed. Serve the last good public payload rather
    // than nothing — a slightly old board beats a blank one.
    try {
      var boat = CacheService.getScriptCache().get(LIFEBOAT_KEY);
      if (boat && (params.mode !== 'admin')) {
        return ContentService.createTextOutput(boat).setMimeType(
          ContentService.MimeType.JSON
        );
      }
    } catch (ignored) {}
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Writes one or more result rows from the /encode staff portal (or a future form).
 * Accepts JSON with `token` (must be TALLY_ADMIN_TOKEN) and either:
 *   - `rows`: array of { competition, school, rank, entry, published, enteredBy, formNo, pointsOverride }
 *   - or single-row fields at the top level.
 *
 * Writes into the first empty row of column B (so pre-filled FALSE checkboxes
 * in F2:F600 don't push new entries down to row 601).
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var p = (e && e.parameter) || {};
    if (e && e.postData && e.postData.contents) {
      try {
        var body = JSON.parse(e.postData.contents);
        for (var k in body) if (body.hasOwnProperty(k)) p[k] = body[k];
      } catch (ignored) {}
    }
    if (authorise_(p.token || '') !== 'admin') {
      return json_({ ok: false, error: 'unauthorized (admin token required)' });
    }

    if (!lock.tryLock(10000)) return json_({ ok: false, error: 'busy, try again' });

    var sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_RESULTS);
    if (!sheet) return json_({ ok: false, error: 'Missing tab: ' + SHEET_RESULTS });

    // Action 1: retract an encoded row (clears A:I, resets F to FALSE, preserves J:K formulas)
    if (p.action === 'retract') {
      var rNum = Number(p.rowNumber);
      if (!(rNum >= 2 && rNum === Math.floor(rNum) && rNum <= sheet.getMaxRows())) {
        return json_({ ok: false, error: 'Invalid rowNumber for retract' });
      }
      sheet.getRange(rNum, 1, 1, 9).setValues([['', '', '', '', '', false, '', '', '']]);
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: 'retract', rowNumber: rNum });
    }

    // Action 2: toggle published flag on an existing row
    if (p.action === 'setPublished') {
      var pRow = Number(p.rowNumber);
      if (!(pRow >= 2 && pRow === Math.floor(pRow) && pRow <= sheet.getMaxRows())) {
        return json_({ ok: false, error: 'Invalid rowNumber for setPublished' });
      }
      var pubFlag = p.published === true || String(p.published).toUpperCase() === 'TRUE';
      sheet.getRange(pRow, 6).setValue(pubFlag);
      if (pubFlag) sheet.getRange(pRow, 1).setValue(new Date());
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: 'setPublished', rowNumber: pRow, published: pubFlag });
    }

    // Action 3: add a News / CLSU Collegian article update (auto-creates NEWS tab if missing)
    if (p.action === 'addNews') {
      var nTitle = String(p.title || '').trim();
      var nSummary = String(p.summary || '').trim();
      var nUrl = String(p.url || '').trim();
      var nImg = String(p.imageUrl || '').trim();
      var nSource = String(p.source || 'The CLSU Collegian').trim();
      var nPub = p.published === true || String(p.published).toUpperCase() === 'TRUE';
      var nBy = String(p.postedBy || '').trim();
      if (!nTitle) return json_({ ok: false, error: 'Article headline is required' });
      var ss = SpreadsheetApp.getActive();
      var nSheet = ss.getSheetByName(SHEET_NEWS);
      if (!nSheet) {
        nSheet = ss.insertSheet(SHEET_NEWS);
        nSheet.getRange(1, 1, 1, 8).setValues([['timestamp', 'title', 'summary', 'url', 'image_url', 'source', 'published', 'posted_by']]);
        nSheet.setFrozenRows(1);
      }
      var nRow = Math.max(2, nSheet.getLastRow() + 1);
      nSheet.getRange(nRow, 1, 1, 8).setValues([[new Date(), nTitle, nSummary, nUrl, nImg, nSource, nPub, nBy]]);
      nSheet.getRange(nRow, 7).insertCheckboxes();
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: 'addNews', rowNumber: nRow });
    }

    // Action 4: toggle published or retract a News row
    if (p.action === 'retractNews' || p.action === 'setNewsPublished') {
      var nr = Number(p.rowNumber);
      var ns = SpreadsheetApp.getActive().getSheetByName(SHEET_NEWS);
      if (!ns || !(nr >= 2 && nr === Math.floor(nr) && nr <= ns.getMaxRows())) {
        return json_({ ok: false, error: 'Invalid news rowNumber' });
      }
      if (p.action === 'retractNews') {
        ns.getRange(nr, 1, 1, 8).setValues([['', '', '', '', '', '', false, '']]);
      } else {
        var np = p.published === true || String(p.published).toUpperCase() === 'TRUE';
        ns.getRange(nr, 7).setValue(np);
      }
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: p.action, rowNumber: nr });
    }

    // Action 5: update participating SUCs in COMPETITIONS column G for an event
    if (p.action === 'setParticipants') {
      var targetComp = String(p.competition || '').trim().toUpperCase();
      var partList = String(p.participants || '').trim().toUpperCase();
      if (!targetComp) return json_({ ok: false, error: 'Competition name is required' });
      var cSheet = SpreadsheetApp.getActive().getSheetByName(SHEET_COMPETITIONS);
      if (!cSheet) return json_({ ok: false, error: 'Missing tab: ' + SHEET_COMPETITIONS });
      var cLast = cSheet.getLastRow();
      if (cLast < 2) return json_({ ok: false, error: 'No competitions in tab' });
      var cNames = cSheet.getRange(2, 3, cLast - 1, 1).getValues();
      var foundRow = -1;
      for (var ci = 0; ci < cNames.length; ci++) {
        if (String(cNames[ci][0] || '').trim().toUpperCase() === targetComp) {
          foundRow = ci + 2;
          break;
        }
      }
      if (foundRow === -1) return json_({ ok: false, error: 'Competition not found: ' + p.competition });
      cSheet.getRange(foundRow, 7).setValue(partList || 'ALL');
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: 'setParticipants', competition: p.competition, rowNumber: foundRow, participants: partList || 'ALL' });
    }

    // Action 6: update live ceremony banner & emergency standings hold (PropertiesService)
    if (p.action === 'setCeremonyControls') {
      var props = PropertiesService.getScriptProperties();
      var bText = String(p.banner || '').trim().slice(0, 260);
      var hold = p.holdStandings === true || String(p.holdStandings).toUpperCase() === 'TRUE';
      if (bText) props.setProperty('BANNER_TEXT', bText);
      else props.deleteProperty('BANNER_TEXT');
      if (hold) props.setProperty('HOLD_STANDINGS', 'true');
      else props.deleteProperty('HOLD_STANDINGS');
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: 'setCeremonyControls', banner: bText || null, holdStandings: hold });
    }

    // Action 7: trigger or clear "Incoming Event" live hype announcement on / and /display
    if (p.action === 'setIncoming') {
      var propsIn = PropertiesService.getScriptProperties();
      var evName = String(p.competition || '').trim().slice(0, 140);
      if (evName) propsIn.setProperty('INCOMING_EVENT', evName);
      else propsIn.deleteProperty('INCOMING_EVENT');
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
      return json_({ ok: true, action: 'setIncoming', incomingEvent: evName || null });
    }

    var incoming = Array.isArray(p.rows) && p.rows.length > 0 ? p.rows : [p];
    var now = new Date();
    var toWrite = [];

    // Build existing (competition|school|rank) set so a retried submit never double-counts
    var maxRows = Math.max(2, sheet.getLastRow());
    var existingVals = sheet.getRange(2, 2, maxRows - 1, 3).getValues();
    var existingKeys = {};
    for (var ex = 0; ex < existingVals.length; ex++) {
      var ec = String(existingVals[ex][0] || '').trim().toUpperCase();
      var es = String(existingVals[ex][1] || '').trim().toUpperCase();
      var er = Number(existingVals[ex][2]);
      if (ec && es && er) existingKeys[ec + '|' + es + '|' + er] = true;
    }

    for (var i = 0; i < incoming.length; i++) {
      var item = incoming[i] || {};
      var competition = String(item.competition || '').trim();
      var school = String(item.school || '').trim().toUpperCase();
      var rank = Number(item.rank);
      if (!competition) return json_({ ok: false, error: 'Row ' + (i + 1) + ': competition is required' });
      if (!school) return json_({ ok: false, error: 'Row ' + (i + 1) + ': school is required' });
      if (!(rank >= 1 && rank <= 13 && rank === Math.floor(rank))) {
        return json_({ ok: false, error: 'Row ' + (i + 1) + ': rank must be a whole number from 1 to 13' });
      }
      var dupKey = competition.toUpperCase() + '|' + school + '|' + rank;
      if (existingKeys[dupKey]) {
        return json_({
          ok: false,
          error: school + ' at #' + rank + ' for "' + competition + '" is already in the sheet. Retract it first to replace.'
        });
      }
      existingKeys[dupKey] = true;

      var published = item.published === true || String(item.published).toUpperCase() === 'TRUE';
      var override =
        item.pointsOverride === '' || item.pointsOverride === undefined || item.pointsOverride === null
          ? ''
          : Number(item.pointsOverride);
      if (override !== '' && !isFinite(override)) {
        return json_({ ok: false, error: 'Row ' + (i + 1) + ': pointsOverride must be a number' });
      }
      toWrite.push([
        now,
        competition,
        school,
        rank,
        String(item.entry || '').trim(),
        published,
        String(item.enteredBy || '').trim(),
        String(item.formNo || '').trim(),
        override
      ]);
    }

    // Find the first row >= 2 where column B (competition) is blank.
    var targetRow = maxRows + 1;
    for (var r = 0; r < existingVals.length; r++) {
      if (String(existingVals[r][0] || '').trim() === '') {
        targetRow = r + 2;
        break;
      }
    }

    sheet.getRange(targetRow, 1, toWrite.length, 9).setValues(toWrite);
    // Automatically clear the Incoming Event hype call once results are written
    try { PropertiesService.getScriptProperties().deleteProperty('INCOMING_EVENT'); } catch (ignored) {}
    CacheService.getScriptCache().remove(CACHE_KEY + ':public');
    return json_({ ok: true, startRow: targetRow, count: toWrite.length });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

/**
 * Simple trigger: auto-stamps column A (timestamp) in RESULTS whenever a
 * tabulator fills in a competition/school (if blank) or ticks published=TRUE.
 * That keeps the "Just announced" feed accurate with zero manual typing.
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sheet = e.range.getSheet();
    if (sheet.getName() !== SHEET_RESULTS) return;
    var row = e.range.getRow();
    var col = e.range.getColumn();
    if (row < 2 || e.range.getNumRows() > 1) return;

    var tsCell = sheet.getRange(row, 1);
    // Stamp when published (col F = 6) is ticked TRUE, or when comp/school (col B/C) is entered and timestamp is blank.
    if (col === 6 && e.range.getValue() === true) {
      tsCell.setValue(new Date());
      CacheService.getScriptCache().remove(CACHE_KEY + ':public');
    } else if ((col === 2 || col === 3) && e.range.getValue() && !tsCell.getValue()) {
      tsCell.setValue(new Date());
    }
  } catch (ignored) {}
}

/**
 * One-click Sheet UX & CLSU/CAASUC branding upgrade.
 * Run this ONCE from the Apps Script editor (Select `upgradeSheetDesign` -> Run):
 *   - Styles SCHOOLS, COMPETITIONS, RESULTS, and QA in CLSU Forest Green & Gold
 *   - Adds non-breaking live preview columns J (Category) & K (Points) to RESULTS
 *   - Adds conditional formatting (green = published, red = missing school/rank)
 *   - Creates/updates a HOW_TO_ENCODE quick-guide tab for tabulators
 */
function upgradeSheetDesign() {
  var ss = SpreadsheetApp.getActive();
  var CLSU_GREEN = '#0B4F2A';
  var CLSU_GOLD = '#E5B84B';
  var PREVIEW_HEAD = '#14532D';
  var PREVIEW_BG = '#F8FAFC';

  function styleHeader_(sheet, numCols, previewFrom) {
    var hdr = sheet.getRange(1, 1, 1, numCols);
    hdr.setBackground(CLSU_GREEN)
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setVerticalAlignment('middle')
      .setBorder(null, null, true, null, null, null, CLSU_GOLD, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    if (previewFrom && previewFrom <= numCols) {
      sheet.getRange(1, previewFrom, 1, numCols - previewFrom + 1)
        .setBackground(PREVIEW_HEAD)
        .setFontColor(CLSU_GOLD);
    }
  }

  var schools = ss.getSheetByName(SHEET_SCHOOLS);
  if (schools) {
    // Remove BULSU (not participating in CAASUC 3 RCAF 2026)
    var sRows = schools.getRange(2, 1, Math.max(1, schools.getLastRow() - 1), 1).getValues();
    for (var si = sRows.length - 1; si >= 0; si--) {
      if (String(sRows[si][0] || '').trim().toUpperCase() === 'BULSU') {
        schools.deleteRow(si + 2);
      }
    }
    styleHeader_(schools, Math.max(4, schools.getLastColumn()));
  }

  var comps = ss.getSheetByName(SHEET_COMPETITIONS);
  if (comps) {
    styleHeader_(comps, Math.max(7, comps.getLastColumn()));
    // Clear participants on the talent row so non-scoring rows aren't derived
    var cData = comps.getRange(2, 1, Math.max(1, comps.getLastRow() - 1), 7).getValues();
    for (var i = 0; i < cData.length; i++) {
      if (String(cData[i][5]).trim().toLowerCase() === 'talent' && String(cData[i][6]).trim().toUpperCase() === 'ALL') {
        comps.getRange(i + 2, 7).setValue('');
      }
    }
  }

  var results = ss.getSheetByName(SHEET_RESULTS);
  if (results) {
    var maxRows = Math.max(600, results.getMaxRows());
    results.getRange(1, 5).setValue('entry_or_title');
    results.getRange(1, 10).setValue('category_preview (auto)');
    results.getRange(1, 11).setValue('points_preview (auto)');
    styleHeader_(results, 11, 10);
    results.setColumnWidth(10, 155);
    results.setColumnWidth(11, 145);

    var compEnd = comps ? Math.max(31, comps.getLastRow()) : 31;
    var catFormulas = [];
    var ptsFormulas = [];
    for (var r = 2; r <= maxRows; r++) {
      catFormulas.push([
        '=IF(B' + r + '="","",IFERROR(INDEX(COMPETITIONS!$B$2:$B$' + compEnd + ',MATCH(B' + r + ',COMPETITIONS!$C$2:$C$' + compEnd + ',0)),"Not listed"))'
      ]);
      ptsFormulas.push([
        '=IF(OR(B' + r + '="",D' + r + '=""),"",IF(I' + r + '<>"",I' + r + ',IF(IFERROR(INDEX(COMPETITIONS!$F$2:$F$' + compEnd + ',MATCH(B' + r + ',COMPETITIONS!$C$2:$C$' + compEnd + ',0)),"")="talent",IF(D' + r + '<=5,6-D' + r + ',0),IF(D' + r + '<=5,12-2*D' + r + ',IF(D' + r + '<=13,1,0)))))'
      ]);
    }
    var jRange = results.getRange(2, 10, maxRows - 1, 1);
    var kRange = results.getRange(2, 11, maxRows - 1, 1);
    jRange.setFormulas(catFormulas).setBackground(PREVIEW_BG).setFontColor('#374151');
    kRange.setFormulas(ptsFormulas).setBackground(PREVIEW_BG).setFontColor('#07361C').setFontWeight('bold').setHorizontalAlignment('right');

    // Apply native Google Sheets dropdowns (B=competition, C=school, D=rank) & real checkboxes (F=published)
    var rowCount = maxRows - 1;
    if (comps) {
      // Find last actual competition row (column A has ID like C001..C030)
      var cIds = comps.getRange(2, 1, Math.max(1, comps.getLastRow() - 1), 1).getValues();
      var lastCompRow = 2;
      for (var ci = 0; ci < cIds.length; ci++) {
        if (String(cIds[ci][0] || '').trim() !== '') lastCompRow = ci + 2;
      }
      var dvComp = SpreadsheetApp.newDataValidation()
        .requireValueInRange(comps.getRange(2, 3, lastCompRow - 1, 1), true)
        .setAllowInvalid(false)
        .build();
      results.getRange(2, 2, rowCount, 1).setDataValidation(dvComp);
    }
    if (schools) {
      var lastSchoolRow = Math.max(2, schools.getLastRow());
      var dvSchool = SpreadsheetApp.newDataValidation()
        .requireValueInRange(schools.getRange(2, 1, lastSchoolRow - 1, 1), true)
        .setAllowInvalid(false)
        .build();
      results.getRange(2, 3, rowCount, 1).setDataValidation(dvSchool);
    }
    var dvRank = SpreadsheetApp.newDataValidation()
      .requireValueInList(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'], true)
      .setAllowInvalid(false)
      .build();
    results.getRange(2, 4, rowCount, 1).setDataValidation(dvRank);
    // Replace TRUE/FALSE dropdown in column F with real clickable checkboxes
    results.getRange(2, 6, rowCount, 1).clearDataValidations().insertCheckboxes();

    // Conditional formatting on A2:I600
    var targetRange = results.getRange(2, 1, maxRows - 1, 9);
    var publishedRule = SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$F2=TRUE')
      .setBackground('#DCFCE7')
      .setFontColor('#14532D')
      .setRanges([targetRange])
      .build();
    var incompleteRule = SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND($B2<>"",OR($C2="",$D2=""))')
      .setBackground('#FEE2E2')
      .setFontColor('#991B1B')
      .setRanges([targetRange])
      .build();
    results.setConditionalFormatRules([incompleteRule, publishedRule]);
  }

  var qa = ss.getSheetByName('QA');
  if (qa) styleHeader_(qa, Math.max(3, qa.getLastColumn()));

  var guide = ss.getSheetByName('HOW_TO_ENCODE') || ss.insertSheet('HOW_TO_ENCODE');
  guide.clear();
  guide.setColumnWidth(1, 210);
  guide.setColumnWidth(2, 620);
  guide.getRange('A1').setValue('CAASUC 3 RCAF 2026 — Tabulator Quick Guide').setFontSize(14).setFontWeight('bold').setFontColor('#07361C');
  guide.getRange('A2').setValue('CLSU × CAASUC Region 3 Live Medal Tally · How to enter Category, Points & Titles Won').setFontSize(11).setFontWeight('bold').setFontColor(CLSU_GREEN);
  var rows = [
    ['Column A (timestamp)', 'Auto-filled by Apps Script when you enter a row or tick published. Do not type manually.'],
    ['Column B (competition)', 'Pick the event from the dropdown. Its Category/Cluster (Dance, Music, etc.) auto-appears in Column J.'],
    ['Column C (school)', 'Pick the 3-5 letter SUC code from the dropdown (e.g., CLSU, NEUST, TSU).'],
    ['Column D (rank)', 'Pick 1 to 13. Points auto-calculate in Column K: 1st=10, 2nd=8, 3rd=6, 4th=4, 5th=2, 6th-13th=1 (Talent: 5/4/3/2/1).'],
    ['Column E (entry_or_title)', 'Type the contestant/group name or title won (e.g., "CLSU Rondalla Dancers" or "Best in Talent — Maria Santos").'],
    ['Column F (published)', 'Tick TRUE only after verifying the signed tabulation sheet. Published rows highlight green and go live within ~1 minute.'],
    ['Column G & H', 'Internal audit: encoder initials (entered_by) and official form number (form_no). Never shown publicly.'],
    ['Column I (points_override)', 'Leave blank for normal events. Enter a number ONLY for special/minor awards with custom points.'],
    ['Column J & K (previews)', 'Read-only auto-preview columns showing Category and Points. Do not overwrite these formulas.'],
    ['Important Rule', 'NEVER sort a single column in RESULTS! Always sort whole rows, or do not sort at all.']
  ];
  guide.getRange(4, 1, rows.length, 2).setValues(rows).setWrap(true).setVerticalAlignment('top');
  guide.getRange(4, 1, rows.length, 1).setFontWeight('bold').setFontColor('#07361C');
  for (var g = 0; g < rows.length; g++) {
    if (g % 2 === 0) guide.getRange(4 + g, 1, 1, 2).setBackground('#F2F8F4');
  }
  CacheService.getScriptCache().remove(CACHE_KEY + ':public');
}
