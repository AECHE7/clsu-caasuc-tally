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

  return {
    ok: true,
    mode: mode,
    updatedAt: new Date().toISOString(),
    pollMs: pollMs > 0 ? pollMs : null,
    schools: clean_(readTab_(SHEET_SCHOOLS, 2)),
    competitions: competitions,
    results: results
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
 * Appends one result row. For a future encoder form — the spreadsheet itself
 * is the encoder for now. Body: form-encoded or JSON with token, competition,
 * school, rank, entry, enteredBy, formNo.
 *
 * LockService serialises concurrent writes so two encoders cannot land on the
 * same row.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    // Parse the body FIRST, then check the token once, so a JSON client that
    // puts its token in the body is accepted.
    var p = (e && e.parameter) || {};
    if (e && e.postData && e.postData.type === 'application/json') {
      try {
        var body = JSON.parse(e.postData.contents);
        for (var k in body) if (body.hasOwnProperty(k)) p[k] = body[k];
      } catch (ignored) {}
    }
    if (!authorise_(p.token || '')) return json_({ ok: false, error: 'unauthorized' });

    var competition = String(p.competition || '').trim();
    var school = String(p.school || '').trim().toUpperCase();
    var rank = Number(p.rank);
    if (!competition) return json_({ ok: false, error: 'competition is required' });
    if (!school) return json_({ ok: false, error: 'school is required' });
    if (!(rank >= 1 && rank <= 13 && rank === Math.floor(rank))) {
      return json_({ ok: false, error: 'rank must be a whole number from 1 to 13' });
    }

    if (!lock.tryLock(10000)) return json_({ ok: false, error: 'busy, try again' });

    var sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_RESULTS);
    sheet.appendRow([
      new Date(),
      competition,
      school,
      rank,
      String(p.entry || '').trim(),
      false, // published stays false until someone ticks it
      String(p.enteredBy || '').trim(),
      String(p.formNo || '').trim(),
      ''
    ]);
    CacheService.getScriptCache().remove(CACHE_KEY + ':public');
    return json_({ ok: true, row: sheet.getLastRow() });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}
