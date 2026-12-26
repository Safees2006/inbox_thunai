const test = require('node:test');
const assert = require('node:assert/strict');
const { mock, msg, clean, sender } = require('./mock.cjs');
test('setup and preview write no Gmail data, inspect only selected headers', () => {
  const e = mock();
  e.ctx.previewInbox();
  assert.equal(e.writes.length, 0);
  assert.equal(e.reads[0][1].format, 'metadata');
  assert.equal(e.reads[0][1].metadataHeaders.join(','), 'From,Subject');
  assert.equal(e.triggers.length, 0);
  assert.ok(!JSON.stringify(e.sheets['Thunai Report'].values).includes(sender));
});
test('setup preserves edited rules', () => {
  const e = mock();
  e.rules.push(clean());
  e.ctx.setupThunai();
  assert.equal(e.rules.at(-1)[0], 'CLEAN_READ');
});
test('preview and a sender are required before activation', () => {
  const e = mock();
  assert.throws(() => e.ctx.startLabels(), /Preview/);
  e.ctx.previewInbox();
  assert.throws(() => e.ctx.startCleanup(), /No exact/);
  e.rules.push(clean());
  assert.throws(() => e.ctx.startCleanup(), /Preview/);
  e.ctx.previewInbox();
  e.confirm = false;
  e.ctx.startCleanup();
  assert.equal(e.triggers.length, 0);
});
test('malformed, formula and broad cleanup rules are rejected', () => {
  const e = mock();
  for (const row of [
    ['CLEAN_READ', 'DOMAIN', 'example.com', ''],
    ['CLEAN_ALL', 'FROM', '*@example.com', ''],
    ['LABEL', 'CATEGORY', 'UPDATES', 'Keep'],
    ['', 'FROM', sender, ''],
  ]) {
    assert.throws(() => e.ctx.compile_([row]));
  }
  assert.throws(() => e.ctx.compile_([clean(), clean('CLEAN_ALL')]));
  e.formulas = [['=A1']];
  assert.throws(() => e.ctx.previewInbox(), /formulas/);
});
test('labels are additive, repeated runs make no duplicate changes', () => {
  const e = mock([msg('a', 'Bot <dev@news.github.com>', 'Invoice from GitHub', ['STARRED'])]);
  e.ctx.previewInbox();
  e.ctx.startLabels();
  e.ctx.runNow();
  for (const k of ['GitHub', 'Finance', 'Promotions', 'STARRED', 'INBOX'])
    assert.ok(e.has('a', k), k);
  const count = e.writes.length;
  e.ctx.runNow();
  assert.equal(e.writes.length, count);
});
test('domain matches respect boundaries', () => {
  const e = mock([msg('a', 'dev@notgithub.com')]);
  e.ctx.previewInbox();
  e.ctx.startLabels();
  e.ctx.runNow();
  assert.ok(!e.has('a', 'GitHub'));
});
test('label-only mode never arms a timer or trashes even with CLEAN rules', () => {
  const e = mock();
  e.rules.push(clean());
  e.ctx.previewInbox();
  e.ctx.startLabels();
  e.ctx.runNow();
  e.days(15);
  e.ctx.runNow();
  assert.equal(e.state('queue').length, 0);
  assert.ok(e.has('a', 'Review'));
  assert.ok(!e.has('a', 'TRASH'));
});
test('only eligible messages enter Trash after the full seven days', () => {
  const e = mock([msg('a'), msg('b', sender, 'Payment receipt')]);
  e.enable();
  assert.ok(e.has('a', 'Review'));
  e.days(7);
  e.now -= 1;
  e.ctx.runNow();
  assert.ok(!e.has('a', 'TRASH'));
  e.now++;
  e.ctx.runNow();
  assert.ok(e.has('a', 'TRASH'));
  assert.ok(e.has('b', 'INBOX'));
  assert.equal(e.writes.filter(([a]) => a === 'trash').length, 1);
});
test('unread stays safe with CLEAN_READ and requires explicit CLEAN_ALL', () => {
  for (const [rule, expected] of [
    ['CLEAN_READ', false],
    ['CLEAN_ALL', true],
  ]) {
    const e = mock([msg('a', sender, 'Offers', ['UNREAD'])]);
    e.enable(rule);
    e.days(8);
    e.ctx.runNow();
    assert.equal(e.has('a', 'TRASH'), expected);
  }
});
for (const label of ['STARRED', 'IMPORTANT', 'SENT', 'SPAM', 'DRAFT', 'TRASH', 'CHAT']) {
  test('protects ' + label + ' mail', () => {
    const e = mock([msg('a', sender, 'Offers', [label])]);
    e.enable('CLEAN_ALL');
    e.days(9);
    e.ctx.runNow();
    assert.ok(!e.writes.some(([action]) => action === 'trash'));
  });
}
test('lack of Promotions blocks cleanup, even with a matching sender', () => {
  const m = msg();
  m.labelIds = ['INBOX', 'CATEGORY_UPDATES'];
  const e = mock([m]);
  e.enable('CLEAN_ALL');
  assert.equal(e.state('queue').length, 0);
});
test('sender display name tricks, malformed input and missing subjects stay safe', () => {
  const a = msg('a', '"offers@example.com" <other@example.com>');
  const b = msg('b', sender, '');
  const c = msg('c', sender, '=?utf-8?B?TmV3?=');
  const d = msg('d');
  d.payload.headers.push({ name: 'From', value: 'fake@example.com' });
  const e = mock([a, b, c, d]);
  e.enable();
  assert.equal(e.state('queue').length, 0);
});
test('KEEP rules have priority over cleanup', () => {
  const e = mock();
  e.rules.push(['KEEP', 'DOMAIN', 'example.com', '']);
  e.enable();
  assert.equal(e.state('queue').length, 0);
});
test('newly protected or archived mail is rechecked', () => {
  for (const k of ['Keep', 'STARRED', 'archived', 'removedReview']) {
    const e = mock();
    e.enable();
    const m = e.messages.get('a');
    if (k === 'archived') m.labelIds = m.labelIds.filter((x) => x !== 'INBOX');
    else if (k === 'removedReview') m.labelIds = m.labelIds.filter((x) => x !== e.label('Review'));
    else m.labelIds.push(e.label(k) || k);
    e.days(7);
    e.ctx.runNow();
    assert.ok(!e.has('a', 'TRASH'));
    assert.equal(e.state('queue').length, 0);
  }
});
test('a change between final reads prevents trashing', () => {
  const e = mock();
  e.enable();
  e.days(7);
  let reads = 0;
  e.onRead = (id) => {
    if (++reads === 2) e.messages.get(id).labelIds.push('STARRED');
  };
  e.ctx.runNow();
  assert.ok(!e.has('a', 'TRASH'));
});
test('changing rules or removing the Keep label pauses the trigger', () => {
  for (const change of [
    (e) => e.rules.push(['LABEL', 'SUBJECT', 'news', 'Press']),
    (e) => e.labels.splice(0, 1),
  ]) {
    const e = mock();
    e.enable();
    e.days(8);
    change(e);
    assert.throws(() => e.ctx.runNow());
    assert.equal(e.triggers.length, 0);
    assert.ok(!e.has('a', 'TRASH'));
  }
});
test('stop, restart and stale trigger events cannot reuse review time', () => {
  const e = mock();
  e.enable();
  const old = e.state('mode').trigger;
  e.days(6);
  e.ctx.stopAutomation();
  assert.equal(e.triggers.length, 0);
  assert.throws(() => e.ctx.runNow());
  e.ctx.startCleanup();
  e.ctx.runNow();
  e.days(1);
  e.ctx.runNow();
  assert.ok(!e.has('a', 'TRASH'));
  e.days(10);
  e.ctx.scheduledThunai({ triggerUid: old });
  assert.ok(!e.has('a', 'TRASH'));
  assert.equal(e.triggers.length, 1);
  assert.equal(e.interval, 6);
});
test('one run moves no more than ten and undo restores only the last batch with Keep', () => {
  const e = mock(Array.from({ length: 12 }, (_, k) => msg('item' + k)));
  e.enable();
  e.days(8);
  e.ctx.runNow();
  assert.equal(e.state('undo').length, 10);
  assert.equal(e.state('queue').length, 2);
  e.ctx.runNow();
  assert.equal(e.state('undo').length, 2);
  e.ctx.undoLastBatch();
  assert.ok(e.has('item1', 'TRASH'));
  assert.ok(e.has('item10', 'Keep'));
  assert.ok(e.has('item10', 'INBOX'));
  assert.ok(!e.has('item10', 'Review'));
  assert.equal(e.triggers.length, 0);
});
test('the rotating page finds older mail and the queue stays bounded', () => {
  const e = mock(Array.from({ length: 115 }, (_, k) => msg('id' + k)));
  e.enable();
  e.ctx.runNow();
  e.ctx.runNow();
  assert.ok(e.has('id110', 'Review'));
  assert.equal(e.state('queue').length, 100);
});
test('failed Trash is not counted and unavailable mail cannot be trashed', () => {
  const e = mock([msg('a'), msg('b')]);
  e.enable();
  e.days(7);
  e.messages.delete('a');
  e.failTrash = true;
  e.ctx.runNow();
  assert.ok(e.has('b', 'INBOX'));
  assert.equal(e.state('undo').length, 0);
});
test('concurrent runs are refused', () => {
  const e = mock();
  e.busy = true;
  assert.throws(() => e.ctx.previewInbox(), /active/);
});
test('no sending, external fetch or permanent Gmail deletion helpers', () => {
  const src = require('node:fs').readFileSync(
    require('node:path').join(__dirname, '../Code.gs'),
    'utf8',
  );
  assert.doesNotMatch(
    src,
    /UrlFetchApp|GmailApp|MailApp|Users\.Threads|Messages\.(send|remove|delete|batchDelete)/,
  );
  const m = require('../appsscript.json');
  assert.ok(m.oauthScopes.includes('https://www.googleapis.com/auth/gmail.modify'));
  assert.ok(!m.oauthScopes.some((s) => s.includes('mail.google.com')));
});
