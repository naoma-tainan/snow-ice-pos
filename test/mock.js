// 在 Node 裡模擬 Apps Script 服務，直接執行 apps-script/Code.gs
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
module.exports = function load(clock) {
  const sheets = {};
  class Sheet {
    constructor() { this.d = []; this.max = 1000; this.fmt = {}; }
    getLastRow() { let i = this.d.length; while (i && !(this.d[i - 1] || []).some(v => v !== '' && v != null)) i--; return i; }
    getMaxRows() { return this.max; }
    insertRowsAfter(a, n) { this.max += n; }
    deleteRow(n) { this.d.splice(n - 1, 1); this.max--; }
    setFrozenRows() {}
    getRange(r, c, h = 1, w = 1) {
      if (r < 1 || h < 1 || r + h - 1 > this.max) throw new Error('range out of bounds');
      const s = this, api = {
        getValues: () => Array.from({length: h}, (_, i) => Array.from({length: w}, (_, j) => (s.d[r - 1 + i] || [])[c - 1 + j] ?? '')),
        setValues(v) {
          if (v.length !== h || v.some(x => x.length !== w)) throw new Error('size mismatch');
          v.forEach((row, i) => { const t = s.d[r - 1 + i] = s.d[r - 1 + i] || []; row.forEach((x, j) => {
            if (typeof x === 'string' && x[0] === '=') throw new Error('formula written');
            t[c - 1 + j] = x === '' ? '' : s.fmt[c + j] === '@' && r > 2 ? String(x) : x; }); });
          return api;
        },
        setNumberFormat(f) { s.fmt[c] = f; return api; }, setFontWeight: () => api, setBackground: () => api,
      };
      return api;
    }
  }
  const store = {}, logs = [];
  const ss = {getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet()), setSpreadsheetTimeZone() {}};
  const RealDate = Date, now = () => (clock.t ? new RealDate(clock.t) : new RealDate());
  const ctx = {
    console: {log: m => logs.push(m)}, SpreadsheetApp: {getActive: () => ss, flush() {}},
    CacheService: {getScriptCache: () => ({get: k => store[k] ?? null, put: (k, v) => { if (v.length > 1e5) throw new Error('too big'); store[k] = v; }, remove: k => { delete store[k]; }})},
    LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})},
    ContentService: {MimeType: {JSON: 1}, createTextOutput: t => ({t, setMimeType() { return this; }})},
    Utilities: {
      getUuid: () => crypto.randomUUID(), DigestAlgorithm: {SHA_256: 1}, Charset: {UTF_8: 1},
      computeDigest: (a, s) => crypto.createHash('sha256').update(s).digest(), base64Encode: b => b.toString('base64'),
      formatDate: (d, tz, f) => { const s = new RealDate((clock.t ? now() : d).getTime() + 8 * 3600e3).toISOString(); return f.length > 10 ? s.slice(0, 19).replace('T', ' ') : s.slice(0, 10); },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
  ctx.setup();
  const raw = body => JSON.parse(ctx.doPost({postData: {contents: JSON.stringify(body)}}).t);
  return {ctx, sheets, logs, raw, password: logs[0].match(/密碼：(\w+)/)[1]};
};
