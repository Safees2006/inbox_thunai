/**
 * Inbox Thunai | Google Sheets + the Advanced Gmail service. MIT.
 * Use a new, PRIVATE spreadsheet. See GUIDE_TA.md or README.md.
 * @OnlyCurrentDoc
 */
const IT = Object.freeze({
  rules: 'Thunai Rules',
  report: 'Thunai Report',
  title: 'Inbox Thunai',
  prefix: 'Thunai - ',
  review: 'Thunai - Review',
  keep: 'Thunai - Keep',
  handler: 'scheduledThunai',
  days: 7,
  hours: 6,
  batch: 40,
  maxQueue: 100,
  maxTrash: 10,
  recent: 'in:inbox newer_than:30d -in:spam -in:trash -is:draft -in:sent',
  marker: 'Inbox Thunai v1',
  key: 'inboxthunai.v1.',
});

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(IT.title)
    .addItem('1  Setup / அமைப்பு', 'setupThunai')
    .addItem('2  Preview / முன்னோட்டம்', 'previewInbox')
    .addItem('3  Start labels only / வகைப்படுத்து', 'startLabels')
    .addItem('4  Start labels + cleanup / நீக்கமும் இயக்கு', 'startCleanup')
    .addSeparator()
    .addItem('Run active mode now / இப்போது இயக்கு', 'runNow')
    .addItem('Stop automation / நிறுத்து', 'stopAutomation')
    .addItem('Stop + undo last Trash batch / மீட்டெடு', 'undoLastBatch')
    .addToUi();
}

// Safe examples. CLEAN_READ / CLEAN_ALL are never enabled by setup.
function starterRules_() {
  return [
    ['LABEL', 'DOMAIN', 'github.com', 'GitHub'],
    ['LABEL', 'DOMAIN', 'linkedin.com', 'Career'],
    ['LABEL', 'SUBJECT', 'interview', 'Career'],
    ['LABEL', 'SUBJECT', 'invoice', 'Finance'],
    ['LABEL', 'SUBJECT', 'receipt', 'Finance'],
    ['LABEL', 'SUBJECT', 'order confirmed', 'Orders'],
    ['LABEL', 'SUBJECT', 'delivery', 'Orders'],
    ['LABEL', 'SUBJECT', 'assignment', 'Education'],
    ['LABEL', 'CATEGORY', 'PROMOTIONS', 'Promotions'],
    ['LABEL', 'CATEGORY', 'UPDATES', 'Updates'],
    ['LABEL', 'CATEGORY', 'SOCIAL', 'Social'],
    ['LABEL', 'CATEGORY', 'FORUMS', 'Forums'],
    ['LABEL', 'CATEGORY', 'PERSONAL', 'Personal'],
    ['OFF', 'DOMAIN', 'office.example', 'Work'],
    ['OFF', 'FROM', 'manager@example.com', ''],
    ['OFF', 'FROM', 'offers@example.com', ''],
  ];
}

function setupThunai() {
  locked_(function () {
    const book = book_();
    let rules = book.getSheetByName(IT.rules);
    let report = book.getSheetByName(IT.report);
    if (
      (rules && rules.getRange('A1').getValue() !== IT.marker) ||
      (report && report.getRange('A1').getValue() !== IT.marker)
    ) {
      throw new Error('A sheet name is already in use. Use a new private spreadsheet.');
    }
    if (!rules) {
      rules = book.insertSheet(IT.rules);
      rules
        .getRange('A1:D1')
        .setValues([[IT.marker, 'Rule settings', 'Private sheet', 'No formulas']]);
      rules.getRange('A2:D2').setValues([['Action', 'Match by', 'Value / முகவரி', 'Label / வகை']]);
      rules.getRange('A3:D102').setNumberFormat('@');
      const rows = starterRules_();
      rules.getRange(3, 1, rows.length, 4).setValues(rows);
      const validator = (values) =>
        SpreadsheetApp.newDataValidation()
          .requireValueInList(values, true)
          .setAllowInvalid(false)
          .build();
      rules
        .getRange('A3:A102')
        .setDataValidation(validator(['OFF', 'LABEL', 'KEEP', 'CLEAN_READ', 'CLEAN_ALL']));
      rules
        .getRange('B3:B102')
        .setDataValidation(validator(['FROM', 'DOMAIN', 'SUBJECT', 'CATEGORY']));
      rules
        .getRange('A2')
        .setNote(
          'LABEL sorts. KEEP protects. CLEAN_READ covers read promotions only. CLEAN_ALL includes unread promotions. Both require an exact FROM address and separate cleanup activation.',
        );
      rules
        .getRange('C2')
        .setNote(
          'One value per row. No wildcards. Type example.org for DOMAIN. Put a full sender address in FROM.',
        );
      rules
        .getRange('D2')
        .setNote('Only LABEL uses this column. The prefix Thunai - is added for you.');
      rules
        .setColumnWidth(1, 165)
        .setColumnWidth(2, 155)
        .setColumnWidth(3, 310)
        .setColumnWidth(4, 215);
      rules.getRange('A3:D102').setBackground('#f1f8f5').setVerticalAlignment('middle');
      rules.setRowHeights(3, 100, 29);
      header_(rules, 4);
    }
    if (!report) {
      report = book.insertSheet(IT.report);
      report.getRange('A1:B2').setValues([
        [IT.marker, 'No messages changed'],
        ['Metric / விவரம்', 'Value / எண்ணிக்கை'],
      ]);
      report.setColumnWidth(1, 340).setColumnWidth(2, 360);
      header_(report, 2);
    }
    book.setActiveSheet(rules);
    book.toast('Edit rules, then select Preview. Gmail is unchanged.', IT.title, 8);
  });
  onOpen();
}

function header_(sheet, n) {
  sheet.setFrozenRows(2);
  sheet.setRowHeights(1, 2, 34);
  sheet.getRange(1, 1, 1, n).setBackground('#104739').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange(2, 1, 1, n).setBackground('#c4e9d8').setFontColor('#123d33').setFontWeight('bold');
}

function book_() {
  const b = SpreadsheetApp.getActiveSpreadsheet();
  if (!b) throw new Error('Install inside Google Sheets using Extensions > Apps Script.');
  return b;
}

function sheet_(name) {
  const s = book_().getSheetByName(name);
  if (!s || s.getRange('A1').getValue() !== IT.marker)
    throw new Error('Run setupThunai in a new private sheet first.');
  return s;
}

function locked_(fn) {
  const l = LockService.getUserLock();
  if (!l.tryLock(5000)) throw new Error('Another run is active. Try again shortly.');
  try {
    return fn();
  } finally {
    l.releaseLock();
  }
}

function get_(key, fallback) {
  const raw = PropertiesService.getUserProperties().getProperty(IT.key + key);
  return raw == null ? fallback : JSON.parse(raw);
}

function put_(key, value) {
  const p = PropertiesService.getUserProperties();
  if (value === null) p.deleteProperty(IT.key + key);
  else p.setProperty(IT.key + key, JSON.stringify(value));
}

function readRules_() {
  const sheet = sheet_(IT.rules);
  if (sheet.getLastRow() > 102) throw new Error('Use rows 3 to 102 only.');
  const range = sheet.getRange('A3:D102');
  if (range.getFormulas().some((row) => row.some(Boolean)))
    throw new Error('Rules must be plain values. No formulas.');
  return compile_(range.getDisplayValues());
}

function compile_(rows) {
  const rules = [],
    cleanup = new Set();
  rows.forEach((r, index) => {
    const [a, b, c, d] = r.map((x) => String(x).trim());
    const action = a.toUpperCase(),
      by = b.toUpperCase(),
      value = c.toLowerCase();
    if (action === 'OFF' || (!a && !b && !c && !d)) return;
    const bad = () => {
      throw new Error(
        'Invalid rule at row ' + (index + 3) + '. Check Action, Match by, Value and Label.',
      );
    };
    if (
      !['LABEL', 'KEEP', 'CLEAN_READ', 'CLEAN_ALL'].includes(action) ||
      !['FROM', 'DOMAIN', 'SUBJECT', 'CATEGORY'].includes(by) ||
      !value ||
      value.length > 180
    )
      bad();
    if (by === 'FROM' && !validEmail_(value)) bad();
    if (by === 'DOMAIN' && !domain_(value)) bad();
    if (
      by === 'CATEGORY' &&
      !['social', 'promotions', 'updates', 'forums', 'personal'].includes(value)
    )
      bad();
    if (by === 'SUBJECT' && value.length < 3) bad();
    if (
      action === 'LABEL' &&
      (!d || d.length > 42 || /[\/:<>\x00-\x1f]/.test(d) || /^(keep|review)$/i.test(d))
    )
      bad();
    if (action !== 'LABEL' && d) bad();
    if (action.startsWith('CLEAN_')) {
      if (by !== 'FROM' || cleanup.has(value)) bad();
      cleanup.add(value);
    }
    rules.push({ action, by, value, group: d });
  });
  if (!rules.length) throw new Error('Add at least one active rule.');
  return rules;
}

function domain_(s) {
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(s);
}

function validEmail_(s) {
  const parts = s.split('@');
  return (
    parts.length === 2 &&
    /^[a-z0-9][a-z0-9._%+'-]*$/i.test(parts[0]) &&
    !parts[0].includes('..') &&
    !parts[0].endsWith('.') &&
    domain_(parts[1])
  );
}

// Reject multiple or ambiguous From headers. Display names never count as an address.
function describe_(m) {
  const headers = (m.payload && m.payload.headers) || [];
  const values = (k) =>
    headers
      .filter((h) => String(h.name).toLowerCase() === k)
      .map((h) => String(h.value || '').trim());
  const from = values('from'),
    subjects = values('subject');
  const s = from.length === 1 ? from[0].toLowerCase() : '';
  const match = s.match(/^[^<>@;]*<([^<>]+)>$/);
  const addr = match ? match[1] : s;
  const sender = validEmail_(addr) ? addr : '';
  const subject = subjects.length === 1 ? subjects[0].toLowerCase() : '';
  return { sender, domain: sender.split('@')[1] || '', subject, ids: m.labelIds || [] };
}

function matches_(r, m) {
  if (r.by === 'FROM') return r.value === m.sender;
  if (r.by === 'DOMAIN') return m.domain === r.value || m.domain.endsWith('.' + r.value);
  if (r.by === 'SUBJECT') return m.subject.includes(r.value);
  return m.ids.includes('CATEGORY_' + r.value.toUpperCase());
}

function decide_(message, rules, keepId) {
  const m = describe_(message);
  const inScope =
    m.ids.includes('INBOX') &&
    !['SPAM', 'SENT', 'TRASH', 'DRAFT', 'CHAT'].some((x) => m.ids.includes(x));
  if (!inScope) return { inScope: false, groups: [], eligible: false, protected: true };
  const matched = rules.filter((r) => matches_(r, m));
  const groups = Array.from(
    new Set(matched.filter((r) => r.action === 'LABEL').map((r) => r.group)),
  );
  const keep = matched.some((r) => r.action === 'KEEP');
  const blocked =
    m.ids.some((id) => ['STARRED', 'IMPORTANT', keepId].includes(id)) ||
    keep ||
    !m.sender ||
    !m.subject ||
    m.subject.includes('=?') ||
    /otp|one[ -]?time|passcode|password|verification|security|sign[ -]?in|login|alert|invoice|receipt|payment|transaction|statement|bank|order|delivery|shipment|refund|ticket|reservation|booking|salary|interview|appointment|tax|medical|insurance|கட்டணம்|வங்கி|பணம்|கடவுச்சொல்|ரசீது|ගෙවීම්|බැංකු|මුරපද/.test(
      m.subject,
    );
  const target = matched.find((r) => r.action === 'CLEAN_READ' || r.action === 'CLEAN_ALL');
  const eligible = Boolean(
    !blocked &&
      m.ids.includes('CATEGORY_PROMOTIONS') &&
      target &&
      (target.action === 'CLEAN_ALL' || !m.ids.includes('UNREAD')),
  );
  return { inScope, groups, eligible, protected: blocked, keep };
}

function fingerprint_(rules) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(rules),
    Utilities.Charset.UTF_8,
  );
  return Utilities.base64EncodeWebSafe(bytes);
}

function labelMap_() {
  const out = Object.create(null);
  for (const label of Gmail.Users.Labels.list('me').labels || [])
    out[label.name.toLowerCase()] = label.id;
  return out;
}

function ensure_(dict, name) {
  const k = name.toLowerCase();
  if (!dict[k]) {
    const v = Gmail.Users.Labels.create(
      { name: name, labelListVisibility: 'labelShow', messageListVisibility: 'show' },
      'me',
    );
    dict[k] = v.id;
  }
  return dict[k];
}

function fetchMessage_(id) {
  return Gmail.Users.Messages.get('me', id, {
    format: 'metadata',
    metadataHeaders: ['From', 'Subject'],
    fields: 'id,labelIds,payload(headers)',
  });
}

function apply_(m, add, remove) {
  const ids = m.labelIds || [];
  const plus = Array.from(new Set(add)).filter((id) => id && !ids.includes(id));
  const minus = remove.filter((id) => id && ids.includes(id));
  if (!plus.length && !minus.length) return false;
  Gmail.Users.Messages.modify({ addLabelIds: plus, removeLabelIds: minus }, 'me', m.id);
  return true;
}

// Every active run visits the first page and, when available, one rotating older page.
function discover_(cursor, preview) {
  const query = {
    q: IT.recent,
    maxResults: IT.batch,
    includeSpamTrash: false,
    fields: 'messages(id),nextPageToken',
  };
  const page = Gmail.Users.Messages.list('me', query);
  const ids = (page.messages || []).map((m) => m.id);
  let next = page.nextPageToken || null;
  if (!preview && next && cursor) {
    try {
      const older = Gmail.Users.Messages.list(
        'me',
        Object.assign({}, query, { pageToken: cursor }),
      );
      (older.messages || []).forEach((m) => ids.push(m.id));
      next = older.nextPageToken || null;
    } catch (_) {
      next = page.nextPageToken || null;
    }
  }
  return { ids: Array.from(new Set(ids)), next };
}

function stats_(mode) {
  return {
    mode,
    seen: 0,
    eligible: 0,
    blocked: 0,
    changed: 0,
    queued: 0,
    trashed: 0,
    failed: 0,
    full: 0,
    reviewed: 0,
    groups: Object.create(null),
  };
}

function tally_(s, d) {
  s.seen++;
  if (d.eligible) s.eligible++;
  if (d.protected) s.blocked++;
  for (const group of d.groups) s.groups[group] = (s.groups[group] || 0) + 1;
}

function report_(s) {
  const sheet = sheet_(IT.report);
  const rows = [
    ['Run / இயக்கம்', s.mode],
    ['Time (UTC)', new Date().toISOString()],
    ['Active schedule', (get_('mode', null) || {}).name || 'OFF'],
    ['Recent messages checked', s.seen],
    ['Protected in sample', s.blocked],
    ['Eligible in sample', s.eligible],
    ['Messages relabelled', s.changed],
    ['In 7-day queue', get_('queue', []).length],
    ['Newly queued', s.queued],
    ['Older candidates rechecked', s.reviewed],
    ['Moved to Trash', s.trashed],
    ['Queue full / skipped', s.full],
    ['Skipped after errors', s.failed],
  ];
  Object.keys(s.groups)
    .sort()
    .forEach((k) => rows.push([IT.prefix + k, s.groups[k]]));
  sheet.getRange('A3:B120').clearContent();
  sheet.getRange(3, 1, rows.length, 2).setValues(rows);
  sheet.getRange('A3:A15').setFontWeight('bold');
  sheet.getRange('B3:B15').setBackground('#f0f8f4');
  return sheet;
}

function previewInbox() {
  const summary = locked_(function () {
    const rules = readRules_(),
      labels = labelMap_(),
      s = stats_('PREVIEW / No Gmail writes');
    const sample = discover_(null, true);
    for (const id of sample.ids) {
      const m = fetchMessage_(id);
      tally_(s, decide_(m, rules, labels[IT.keep.toLowerCase()]));
    }
    book_().setActiveSheet(report_(s));
    put_('preview', fingerprint_(rules));
    return s;
  });
  book_().toast(
    'Checked ' +
      summary.seen +
      ' recent messages. Eligible for review: ' +
      summary.eligible +
      '. No Gmail changes.',
    IT.title,
    10,
  );
}

function clearMode_() {
  put_('mode', null);
  put_('queue', null);
  put_('cursor', null);
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === IT.handler) ScriptApp.deleteTrigger(trigger);
  }
}

function startLabels() {
  start_('LABELS');
}
function startCleanup() {
  start_('CLEANUP');
}

function start_(name) {
  const cleanup = name === 'CLEANUP';
  const rules = readRules_(),
    stamp = fingerprint_(rules);
  const clean = rules.filter((r) => r.action.startsWith('CLEAN_'));
  if (stamp !== get_('preview', '')) throw new Error('Run Preview after the last rule change.');
  if (cleanup && !clean.length)
    throw new Error('No exact CLEAN_READ or CLEAN_ALL sender. Labels only is available.');
  const ui = SpreadsheetApp.getUi();
  const msg = cleanup
    ? 'Move eligible Promotions to Gmail Trash after at least 7 days in Review? Up to 10 per run. Gmail normally permanently deletes Trash after 30 days. CLEAN_ALL includes unread mail.' +
      '\n\n7 நாட்கள் கழித்து Trash-க்கு நகர்த்த அனுமதிக்கிறீர்களா?\n\n' +
      clean.map((r) => r.action + ' · ' + r.value).join('\n')
    : 'Label matching messages every 6 hours? Review labels may be added. No mail will be trashed. Existing timers reset.\n\nவகைப்படுத்தல் மட்டும். மின்னஞ்சல்கள் நீக்கப்படாது.';
  if (ui.alert(IT.title, msg, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  locked_(function () {
    if (stamp !== fingerprint_(readRules_()) || stamp !== get_('preview', ''))
      throw new Error('Rules changed. Preview again.');
    sheet_(IT.report);
    clearMode_();
    const labels = labelMap_();
    const keep = ensure_(labels, IT.keep),
      review = ensure_(labels, IT.review);
    const tr = ScriptApp.newTrigger(IT.handler).timeBased().everyHours(IT.hours).create();
    put_('mode', { name, stamp, keep, review, trigger: String(tr.getUniqueId()) });
    report_(stats_('Started ' + name + ' / next run within the schedule'));
  });
  book_().toast(
    name + ' enabled. Select Run active mode now to process the first batch.',
    IT.title,
    10,
  );
}

function stopAutomation() {
  locked_(function () {
    clearMode_();
    report_(stats_('STOPPED / queue cleared'));
  });
  book_().toast('Stopped. Gmail labels remain. Waiting timers have been cleared.', IT.title, 8);
}

function runNow() {
  if (!get_('mode', null))
    throw new Error('No active mode. Preview and start labels or cleanup first.');
  scheduledThunai();
  book_().setActiveSheet(sheet_(IT.report));
}

function scheduledThunai(event) {
  locked_(function () {
    const mode = get_('mode', null);
    if (!mode || !['LABELS', 'CLEANUP'].includes(mode.name)) return;
    if (event && String(event.triggerUid) !== mode.trigger) return;
    let rules;
    try {
      sheet_(IT.report);
      rules = readRules_();
      if (mode.stamp !== fingerprint_(rules)) throw new Error('Rules changed.');
    } catch (_) {
      clearMode_();
      put_('preview', null);
      try {
        report_(stats_('PAUSED / check rules, Preview and start again'));
      } catch (ignored) {}
      throw new Error('Automation stopped. Check the rule sheet, run Preview and start again.');
    }
    const labels = labelMap_();
    if (
      !mode.keep ||
      !mode.review ||
      labels[IT.keep.toLowerCase()] !== mode.keep ||
      labels[IT.review.toLowerCase()] !== mode.review
    ) {
      clearMode_();
      put_('preview', null);
      report_(stats_('PAUSED / Keep or Review label changed'));
      throw new Error('Keep or Review changed. Check Gmail, then preview and start again.');
    }
    const s = stats_(mode.name);
    const queue = new Map(get_('queue', []));
    const until = Date.now() + 210000;
    try {
      if (mode.name === 'CLEANUP') processDue_(mode, rules, queue, s, until);
      const discovery = discover_(get_('cursor', null), false);
      for (const id of discovery.ids) {
        if (Date.now() >= until) {
          s.failed++;
          break;
        }
        try {
          const message = fetchMessage_(id);
          const d = decide_(message, rules, mode.keep);
          tally_(s, d);
          if (!d.inScope) {
            queue.delete(id);
            continue;
          }
          const add = d.groups.map((k) => ensure_(labels, IT.prefix + k));
          const remove = [];
          const reviewed = (message.labelIds || []).includes(mode.review);
          if (queue.has(id) && !reviewed) {
            // Removing Review is a veto for a pending item.
            queue.delete(id);
            add.push(mode.keep);
          } else if (d.eligible) {
            add.push(mode.review);
          } else {
            queue.delete(id);
            if (reviewed) remove.push(mode.review);
          }
          if (apply_(message, add, remove)) s.changed++;
          if (mode.name === 'CLEANUP' && d.eligible && !queue.has(id) && !add.includes(mode.keep)) {
            if (queue.size >= IT.maxQueue) {
              s.full++;
              continue;
            }
            queue.set(id, Date.now());
            s.queued++;
          }
        } catch (_) {
          s.failed++;
        }
      }
      put_('cursor', discovery.next);
    } finally {
      put_('queue', Array.from(queue));
      report_(s);
    }
  });
}

// A new, successful eligibility check is required before each individual Trash call.
// We never trash a whole conversation. Inaccessible messages are not retried blindly.
function processDue_(mode, rules, queue, s, until) {
  const journal = [];
  for (const [id, since] of Array.from(queue)) {
    if (journal.length >= IT.maxTrash || Date.now() >= until) break;
    if (!Number.isSafeInteger(since) || since <= 0) {
      queue.delete(id);
      continue;
    }
    if (Date.now() - since < IT.days * 86400000) continue;
    const m = tryReadDue_(id, s);
    if (!m) {
      queue.delete(id);
      continue;
    }
    s.reviewed++;
    const d = decide_(m, rules, mode.keep),
      ids = m.labelIds || [];
    if (!d.inScope || !d.eligible || !ids.includes(mode.review)) {
      queue.delete(id);
      try {
        if (d.inScope && !ids.includes(mode.review)) apply_(m, [mode.keep], []);
        else if (d.inScope) apply_(m, [], [mode.review]);
      } catch (_) {
        s.failed++;
      }
      continue;
    }
    // Stop this batch if configuration changed during the run.
    if (fingerprint_(readRules_()) !== mode.stamp)
      throw new Error('Rules changed during the run. Stop and re-preview.');
    const fresh = fetchMessage_(id);
    if (
      !decide_(fresh, rules, mode.keep).eligible ||
      !(fresh.labelIds || []).includes(mode.review)
    ) {
      queue.delete(id);
      continue;
    }
    const prior = get_('undo', []);
    put_('undo', journal.concat(id));
    try {
      Gmail.Users.Messages.trash('me', id);
      journal.push(id);
      s.trashed++;
      queue.delete(id);
    } catch (_) {
      // A network error may be ambiguous. Keep the journal if Trash cannot be ruled out.
      const latest = tryReadDue_(id, s);
      if (latest && !(latest.labelIds || []).includes('TRASH')) put_('undo', prior);
      queue.delete(id);
      s.failed++;
      break;
    }
  }
}

function tryReadDue_(id, s) {
  try {
    return fetchMessage_(id);
  } catch (_) {
    s.failed++;
    return null;
  }
}

function undoLastBatch() {
  const ui = SpreadsheetApp.getUi();
  if (
    ui.alert(
      IT.title,
      'Stop automation, restore the last available batch from Trash to Inbox and apply Keep?',
      ui.ButtonSet.YES_NO,
    ) !== ui.Button.YES
  )
    return;
  const restored = locked_(function () {
    clearMode_();
    const labels = labelMap_(),
      keep = ensure_(labels, IT.keep),
      review = labels[IT.review.toLowerCase()];
    const pending = get_('undo', []),
      remaining = [];
    let count = 0;
    for (const id of pending) {
      try {
        const m = fetchMessage_(id);
        if ((m.labelIds || []).includes('TRASH')) {
          Gmail.Users.Messages.untrash('me', id);
          apply_(fetchMessage_(id), ['INBOX', keep], [review]);
          count++;
        } else if ((m.labelIds || []).includes('INBOX')) {
          apply_(m, [keep], [review]);
        }
      } catch (_) {
        remaining.push(id);
      }
    }
    put_('undo', remaining);
    const s = stats_('STOPPED / restored ' + count);
    s.failed = remaining.length;
    report_(s);
    return count;
  });
  book_().toast('Restored ' + restored + '. Check Gmail Trash for older batches.', IT.title, 9);
}
