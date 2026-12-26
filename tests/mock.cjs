// In-memory adapters. No Gmail account, network access or real addresses needed.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const source = fs.readFileSync(path.join(__dirname, '../Code.gs'), 'utf8');
const sender = 'offers@example.com';
const clean = (action = 'CLEAN_READ') => [action, 'FROM', sender, ''];
const msg = (id = 'a', from = sender, subject = 'Weekend sale', labels = []) => ({
  id,
  threadId: 'same-conversation',
  labelIds: ['INBOX', 'CATEGORY_PROMOTIONS', ...labels],
  payload: {
    headers: [
      { name: 'From', value: from },
      { name: 'Subject', value: subject },
    ],
  },
});
function mock(mails = [msg()]) {
  const env = {
    now: Date.UTC(2026, 0, 1),
    messages: new Map(mails.map((x) => [x.id, structuredClone(x)])),
    store: new Map(),
    sheets: {},
    labels: [],
    writes: [],
    reads: [],
    triggers: [],
    confirm: true,
    serial: 0,
  };
  class FakeClock extends Date {
    static now() {
      return env.now;
    }
  }
  env.days = (n) => {
    env.now += n * 86400000;
  };
  const base = {
    setNote() {
      return this;
    },
    setNumberFormat() {
      return this;
    },
    setDataValidation() {
      return this;
    },
    setFontWeight() {
      return this;
    },
    setFontColor() {
      return this;
    },
    setRowHeights() {
      return this;
    },
    setBackground() {
      return this;
    },
    setVerticalAlignment() {
      return this;
    },
    setColumnWidth() {
      return this;
    },
    setFrozenRows() {
      return this;
    },
    clearContent() {
      return this;
    },
  };
  function makeSheet(name) {
    const sh = {
      ...base,
      values: [],
      marker: '',
      getLastRow() {
        return this.values.length + 2;
      },
      getRange(a, b, c, d) {
        return {
          ...base,
          getValue: () => sh.marker,
          getFormulas: () => env.formulas || [],
          getDisplayValues: () => sh.values.map((r) => Array.from(r)),
          setValues(rows) {
            if (a === 3) sh.values = rows.map((r) => Array.from(r));
            if (typeof a === 'string' && a.startsWith('A1:')) sh.marker = rows[0][0];
            return this;
          },
        };
      },
    };
    env.sheets[name] = sh;
    return sh;
  }
  const book = {
    getSheetByName: (name) => env.sheets[name],
    insertSheet: makeSheet,
    setActiveSheet() {},
    toast() {},
  };
  const menu = {
    addItem() {
      return this;
    },
    addSeparator() {
      return this;
    },
    addToUi() {},
  };
  const ui = {
    createMenu: () => menu,
    ButtonSet: { YES_NO: 1 },
    Button: { YES: 1 },
    alert: () => (env.confirm ? 1 : 0),
  };
  const SpreadsheetApp = {
    getActiveSpreadsheet: () => book,
    getUi: () => ui,
    newDataValidation: () => ({
      requireValueInList() {
        return this;
      },
      setAllowInvalid() {
        return this;
      },
      build() {
        return {};
      },
    }),
  };
  const PropertiesService = {
    getUserProperties: () => ({
      getProperty: (k) => env.store.get(k) ?? null,
      setProperty(k, v) {
        if (Buffer.byteLength(v) > 9000) throw Error('property overflow');
        env.store.set(k, v);
      },
      deleteProperty: (k) => env.store.delete(k),
    }),
  };
  const ScriptApp = {
    getProjectTriggers: () => [...env.triggers],
    deleteTrigger(t) {
      env.triggers = env.triggers.filter((x) => x !== t);
    },
    newTrigger(handler) {
      return {
        timeBased() {
          return this;
        },
        everyHours(n) {
          env.interval = n;
          return this;
        },
        create() {
          const uid = String(++env.serial);
          const t = { getHandlerFunction: () => handler, getUniqueId: () => uid };
          env.triggers.push(t);
          return t;
        },
      };
    },
  };
  const Utilities = {
    Charset: { UTF_8: 'utf8' },
    DigestAlgorithm: { SHA_256: 'sha256' },
    computeDigest: (algo, text) => crypto.createHash(algo).update(text).digest(),
    base64EncodeWebSafe: (b) => b.toString('base64url'),
  };
  const LockService = { getUserLock: () => ({ tryLock: () => !env.busy, releaseLock() {} }) };
  function change(id, add, remove, action) {
    const m = env.messages.get(id);
    if (!m) throw Error('not found');
    m.labelIds = [...new Set([...m.labelIds.filter((x) => !remove.includes(x)), ...add])];
    env.writes.push([action, id]);
  }
  const Gmail = {
    Users: {
      Labels: {
        list: () => ({ labels: env.labels }),
        create: (o) => {
          const l = { name: o.name, id: 'L' + (env.labels.length + 1) };
          env.labels.push(l);
          env.writes.push(['label', l.name]);
          return l;
        },
      },
      Messages: {
        list(me, opt) {
          const ids = Array.from(env.messages.values())
            .filter((m) => m.labelIds.includes('INBOX'))
            .map((m) => ({ id: m.id }));
          const pos = Number(opt.pageToken || 0),
            next = pos + opt.maxResults;
          return {
            messages: ids.slice(pos, next),
            nextPageToken: next < ids.length ? String(next) : undefined,
          };
        },
        get(me, id, opt) {
          env.reads.push([id, opt]);
          if (env.onRead) env.onRead(id);
          if (!env.messages.has(id)) throw Error('not found');
          return structuredClone(env.messages.get(id));
        },
        modify(body, me, id) {
          change(id, body.addLabelIds, body.removeLabelIds, 'modify');
        },
        trash(me, id) {
          if (env.failTrash) throw Error('not moved');
          change(id, ['TRASH'], ['INBOX'], 'trash');
        },
        untrash(me, id) {
          change(id, [], ['TRASH'], 'untrash');
        },
      },
    },
  };
  const ctx = vm.createContext({
    Date: FakeClock,
    SpreadsheetApp,
    PropertiesService,
    ScriptApp,
    Utilities,
    LockService,
    Gmail,
  });
  vm.runInContext(source, ctx);
  ctx.setupThunai();
  env.ctx = ctx;
  env.rules = env.sheets['Thunai Rules'].values;
  env.label = (n) => env.labels.find((l) => l.name === 'Thunai - ' + n)?.id;
  env.has = (id, n) => env.messages.get(id).labelIds.includes(env.label(n) || n);
  env.state = (k) => ctx.get_(k, null);
  env.enable = (action = 'CLEAN_READ') => {
    env.rules.push(clean(action));
    ctx.previewInbox();
    ctx.startCleanup();
    ctx.runNow();
  };
  return env;
}
module.exports = { mock, msg, clean, sender };
