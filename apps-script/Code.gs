/**
 * 雪花冰點餐系統：Apps Script 後端
 * 第一次使用：執行 setup()，建立所有工作表、菜單與第一個店長帳號。
 * 每張工作表第 1 列是欄位代碼、第 2 列是中文說明，資料從第 3 列開始。
 */
const TZ = 'Asia/Taipei';

// ---------- 資料表定義：[欄位代碼, 中文說明, 是否為數字] ----------
const TABLES = {
  Settings: ['設定', [['id', '代碼'], ['value', '值'], ['note', '說明']]],
  Categories: ['分類', [['id', '分類代號'], ['name', '分類名稱'], ['sort', '排列順序', 1], ['visible', '是否顯示'], ['note', '備註']]],
  Products: ['商品', [['id', '商品代號'], ['category_id', '分類代號'], ['name', '品名'], ['contents', '內容物'], ['price', '售價', 1],
    ['sale_price', '優惠價', 1], ['sale_start', '優惠開始日'], ['sale_end', '優惠結束日'], ['image', '圖片網址'], ['status', '販售狀態'],
    ['service', '供應方式'], ['season_start', '供應起月', 1], ['season_end', '供應迄月', 1], ['allergens', '過敏原'], ['tags', '標籤'],
    ['daily_limit', '每日限量', 1], ['option_groups', '可用選項群組'], ['sort', '排列順序', 1]]],
  OptionGroups: ['選項群組', [['id', '群組代號'], ['name', '群組名稱'], ['required', '是否必選'], ['max', '最多可選', 1], ['sort', '排列順序', 1]]],
  Options: ['選項', [['id', '選項代號'], ['group_id', '群組代號'], ['name', '選項名稱'], ['price', '加價', 1], ['season_start', '供應起月', 1],
    ['season_end', '供應迄月', 1], ['active', '是否啟用'], ['sort', '排列順序', 1]]],
  Recipes: ['製作組合', [['id', '編號'], ['owner_type', '商品或選項'], ['owner_id', '商品或選項代號'], ['item_id', '庫存品項代號'],
    ['qty', '每份用量', 1], ['apply', '適用方式'], ['loss_rate', '損耗率%', 1]]],
  Items: ['庫存品項', [['id', '品項代號'], ['name', '品項名稱'], ['unit', '庫存單位'], ['kind', '品項類別'], ['stock', '目前庫存', 1],
    ['safety', '安全庫存', 1], ['avg_cost', '平均成本', 1], ['storage', '保存方式'], ['supplier_id', '主要供應商'], ['active', '是否啟用']]],
  Suppliers: ['供應商', [['id', '供應商代號'], ['name', '名稱'], ['contact', '聯絡人'], ['phone', '電話'], ['tax_id', '統一編號'], ['terms', '付款條件'], ['active', '是否啟用']]],
  Purchases: ['進貨單', [['id', '進貨單號'], ['date', '進貨日期'], ['supplier_id', '供應商代號'], ['total', '總金額', 1], ['pay_status', '付款狀態'],
    ['doc_no', '單據號碼'], ['note', '備註'], ['created_at', '建立時間'], ['created_by', '經手人']]],
  PurchaseLines: ['進貨明細', [['id', '編號'], ['purchase_id', '進貨單號'], ['item_id', '品項代號'], ['qty', '進貨數量', 1], ['unit', '進貨單位'],
    ['factor', '換算庫存量', 1], ['unit_price', '單價', 1], ['subtotal', '小計', 1], ['expiry', '有效期限']]],
  StockMoves: ['庫存異動', [['id', '編號'], ['at', '時間'], ['item_id', '品項代號'], ['type', '異動類型'], ['qty', '增減數量', 1], ['after', '異動後庫存', 1],
    ['cost', '成本金額', 1], ['ref', '來源單號'], ['reason', '原因'], ['by', '經手人']]],
  Orders: ['訂單', [['id', '訂單編號'], ['biz_date', '營業日'], ['pickup_no', '取餐號碼', 1], ['type', '內用或外帶'], ['table_id', '桌號代號'],
    ['source', '訂單來源'], ['status', '訂單狀態'], ['make_status', '製作狀態'], ['priority', '優先', 1], ['subtotal', '原價合計', 1],
    ['discount', '折扣', 1], ['total', '應付總額', 1], ['customer', '顧客稱呼'], ['phone', '電話'], ['note', '整單備註'], ['created_at', '下單時間'],
    ['paid_at', '付款時間'], ['queue_at', '進入序列時間'], ['done_at', '完成時間'], ['printed_at', '列印時間'], ['cancel_reason', '取消原因'],
    ['tax_id', '統一編號'], ['carrier', '載具'], ['invoice_no', '發票號碼'], ['token', '查詢碼']]],
  OrderLines: ['訂單明細', [['id', '編號'], ['order_id', '訂單編號'], ['product_id', '商品代號'], ['name', '品名'], ['list_price', '原售價', 1],
    ['unit_price', '成交單價', 1], ['options', '選項內容'], ['option_total', '選項加價', 1], ['qty', '數量', 1], ['subtotal', '小計', 1], ['note', '備註']]],
  Payments: ['付款', [['id', '編號'], ['order_id', '訂單編號'], ['kind', '收款或退款'], ['method', '付款方式'], ['amount', '金額', 1], ['received', '實收現金', 1],
    ['change', '找零', 1], ['linepay_txn', 'LINE Pay 交易編號'], ['reason', '退款原因'], ['at', '時間'], ['by', '經手人']]],
  DiningTables: ['餐桌', [['id', '桌號代號'], ['name', '桌號'], ['area', '區域'], ['seats', '座位數', 1], ['code', 'QR 識別碼'], ['code_active', 'QR 是否有效'],
    ['status', '餐桌狀態'], ['seated_at', '入座時間'], ['sort', '排列順序', 1]]],
  Staff: ['員工', [['id', '員工代號'], ['name', '姓名'], ['account', '帳號'], ['role', '角色'], ['active', '是否啟用'], ['salt', '密碼鹽值'], ['hash', '密碼雜湊']]],
  CashDaily: ['現金盤點', [['id', '營業日'], ['opening', '開店零用金', 1], ['counted', '實點現金', 1], ['expected', '應有現金', 1], ['diff', '差額', 1],
    ['note', '備註'], ['by', '經手人'], ['at', '時間']]],
  Logs: ['操作紀錄', [['id', '編號'], ['at', '時間'], ['by', '人員'], ['action', '動作'], ['target', '對象'], ['detail', '內容']]],
};

// ---------- 資料存取 ----------
let memo_ = {};
const cols_ = t => TABLES[t][1];
const sheet_ = t => {
  const s = SpreadsheetApp.getActive().getSheetByName(TABLES[t][0]);
  if (!s) throw new Error('找不到工作表「' + TABLES[t][0] + '」，請先執行 setup');
  return s;
};
function toObj_(t, row, rowNo) {
  const o = {_row: rowNo};
  cols_(t).forEach((c, i) => {
    let v = row[i];
    if (v instanceof Date) v = Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
    o[c[0]] = c[2] ? (v === '' || v == null ? '' : Number(v)) : String(v == null ? '' : v);
  });
  return o;
}
/** 讀取資料。tail 只讀最後幾列，避免訂單變多後越來越慢。 */
function all_(t, tail) {
  const key = t + (tail || '');
  if (memo_[key]) return memo_[key];
  const s = sheet_(t), last = s.getLastRow();
  if (last < 3) return (memo_[key] = []);
  const start = tail ? Math.max(3, last - tail + 1) : 3;
  const rows = s.getRange(start, 1, last - start + 1, cols_(t).length).getValues();
  return (memo_[key] = rows.map((r, i) => toObj_(t, r, start + i)).filter(o => o.id !== ''));
}
const find_ = (t, id, tail) => all_(t, tail).find(o => o.id === String(id));
function forget_(t) { Object.keys(memo_).forEach(k => { if (k.replace(/\d+$/, '') === t) delete memo_[k]; }); }
const toRow_ = (t, o) => cols_(t).map(c => (o[c[0]] == null ? '' : o[c[0]]));
function insert_(t, list) {
  if (!list.length) return;
  const s = sheet_(t), start = Math.max(s.getLastRow() + 1, 3), need = start + list.length - 1;
  if (need > s.getMaxRows()) {
    s.insertRowsAfter(s.getMaxRows(), Math.max(500, need - s.getMaxRows()));
    format_(t, s);
  }
  s.getRange(start, 1, list.length, cols_(t).length).setValues(list.map(o => toRow_(t, o)));
  forget_(t);
}
function update_(t, o, patch) {
  Object.assign(o, patch);
  sheet_(t).getRange(o._row, 1, 1, cols_(t).length).setValues([toRow_(t, o)]);
}
function format_(t, s) {
  cols_(t).forEach((c, i) => s.getRange(3, i + 1, s.getMaxRows() - 2, 1).setNumberFormat(c[2] ? '0.####' : '@'));
}

// ---------- 小工具 ----------
const now_ = () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
const today_ = () => now_().slice(0, 10);
const uid_ = () => Utilities.getUuid().replace(/-/g, '');
const yes_ = v => String(v).toUpperCase() === 'Y';
const round_ = n => Math.round(n * 10000) / 10000;
function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().replace(/^=+/, '').slice(0, max || 100);
}
function num_(v, name, min, max) {
  const n = Number(v === '' || v == null ? 0 : v);
  if (!isFinite(n) || n < min || n > max) throw new Error(name + '不正確');
  return n;
}
function setting_(id) { const s = find_('Settings', id); return s ? s.value : ''; }
function inSeason_(o) {
  if (!o.season_start || !o.season_end) return true;
  const m = Number(today_().slice(5, 7));
  return o.season_start <= o.season_end ? m >= o.season_start && m <= o.season_end : m >= o.season_start || m <= o.season_end;
}
function priceOf_(p) {
  const d = today_();
  const on = p.sale_price !== '' && p.sale_price > 0 && (!p.sale_start || d >= p.sale_start) && (!p.sale_end || d <= p.sale_end);
  return on ? p.sale_price : p.price;
}
function log_(user, action, target, detail) {
  insert_('Logs', [{id: uid_(), at: now_(), by: user ? user.name : '', action: action, target: target, detail: clean_(detail, 500)}]);
}
const cache_ = () => CacheService.getScriptCache();
function bump_() { cache_().put('ver', uid_(), 21600); }
function version_() {
  let v = cache_().get('ver');
  if (!v) { bump_(); v = cache_().get('ver'); }
  return v;
}

// ---------- 進入點 ----------
function doGet() { return ContentService.createTextOutput('雪花冰點餐系統後端運作中'); }
function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    out = {ok: true, data: dispatch_(req)};
  } catch (err) {
    out = {ok: false, error: err.message, auth: !!err.auth};
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function dispatch_(req) {
  memo_ = {};
  const a = Object.prototype.hasOwnProperty.call(ACTIONS, req.action) ? ACTIONS[req.action] : null;
  if (!a) throw new Error('沒有這個功能');
  const user = req.token ? session_(req.token) : null;
  if (a.role && !user) { const er = new Error('請重新登入'); er.auth = true; throw er; }
  if (a.role === 'manager' && user.role !== 'manager') throw new Error('只有店長可以使用這個功能');
  if (!a.write) return a.run(req.args || {}, user);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('系統忙碌中，請再試一次');
  try {
    const r = a.run(req.args || {}, user);
    SpreadsheetApp.flush();
    bump_();
    if (a.menu) cache_().remove('menu');
    return r;
  } finally { lock.releaseLock(); }
}

// ---------- 帳號 ----------
function hash_(pw, salt) {
  let h = salt + pw;
  for (let i = 0; i < 200; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + h, Utilities.Charset.UTF_8));
  }
  return h;
}
function session_(token) {
  const raw = cache_().get('s_' + String(token).slice(0, 80));
  if (!raw) return null;
  const s = JSON.parse(raw), rev = cache_().get('rev_' + s.id);
  return rev && Number(rev) >= s.t ? null : s;
}
function login_(a) {
  const account = clean_(a.account, 40), key = 'f_' + account, fails = Number(cache_().get(key) || 0);
  if (fails >= 5) throw new Error('錯誤次數太多，請 10 分鐘後再試');
  const u = all_('Staff').find(x => x.account === account && yes_(x.active));
  if (!u || hash_(String(a.password || ''), u.salt) !== u.hash) {
    cache_().put(key, String(fails + 1), 600);
    throw new Error('帳號或密碼錯誤');
  }
  cache_().remove(key);
  const token = uid_() + uid_(), user = {id: u.id, name: u.name, role: u.role};
  cache_().put('s_' + token, JSON.stringify(Object.assign({t: Date.now()}, user)), 21600);
  return {token: token, user: user};
}
function setPassword_(staff, pw) {
  if (String(pw || '').length < 8) throw new Error('密碼至少要 8 個字');
  const salt = uid_();
  return {salt: salt, hash: hash_(String(pw), salt)};
}

// ---------- 菜單 ----------
function menuBase_() {
  const hit = cache_().get('menu');
  if (hit) return JSON.parse(hit);
  const bySort = (a, b) => a.sort - b.sort;
  const m = {
    categories: all_('Categories').filter(c => yes_(c.visible)).sort(bySort).map(c => ({id: c.id, name: c.name, note: c.note})),
    products: all_('Products').filter(p => p.status !== 'off' && inSeason_(p)).sort(bySort).map(p => ({
      id: p.id, category_id: p.category_id, name: p.name, contents: p.contents, list_price: p.price, price: priceOf_(p), image: p.image,
      soldout: p.status === 'soldout', service: p.service, season: p.season_start ? p.season_start + '～' + p.season_end + ' 月' : '',
      allergens: p.allergens, tags: p.tags, daily_limit: p.daily_limit, groups: p.option_groups ? p.option_groups.split(',') : [],
    })),
    groups: all_('OptionGroups').sort(bySort).map(g => ({
      id: g.id, name: g.name, required: yes_(g.required), max: g.max,
      options: all_('Options').filter(o => o.group_id === g.id && yes_(o.active) && inSeason_(o)).sort(bySort).map(o => ({id: o.id, name: o.name, price: o.price})),
    })),
    shop: {name: setting_('shop_name'), notice: setting_('notice'), paused: yes_(setting_('paused')), linepay_url: setting_('linepay_url')},
  };
  try { cache_().put('menu', JSON.stringify(m), 60); } catch (e) { /* 超過快取上限時直接讀取 */ }
  return m;
}
function soldToday_() {
  const d = today_(), ids = {}, sold = {};
  all_('Orders', 1000).forEach(o => { if (o.biz_date === d && o.status !== 'cancelled') ids[o.id] = 1; });
  all_('OrderLines', 4000).forEach(l => { if (ids[l.order_id]) sold[l.product_id] = (sold[l.product_id] || 0) + l.qty; });
  return sold;
}
function menu_(a, user) {
  const m = menuBase_();
  if (m.products.some(p => p.daily_limit > 0)) {
    const sold = soldToday_();
    m.products.forEach(p => { if (p.daily_limit > 0 && (sold[p.id] || 0) >= p.daily_limit) p.soldout = true; });
  }
  if (!user) m.place = place_(a.code);
  return m;
}
/** 由 QR 識別碼判斷是哪一桌或外帶 */
function place_(code) {
  code = String(code || '');
  if (code && code === setting_('takeout_code')) return {type: 'takeout', name: '外帶'};
  const t = code && all_('DiningTables').find(x => x.code === code && yes_(x.code_active) && x.status !== 'disabled');
  return t ? {type: 'dine', name: t.name, table_id: t.id} : null;
}

// ---------- 訂單 ----------
const PUBLIC_ORDER = ['id', 'pickup_no', 'type', 'status', 'make_status', 'subtotal', 'discount', 'total', 'created_at', 'note'];
function publicOrder_(o) {
  const r = {};
  PUBLIC_ORDER.forEach(k => { r[k] = o[k]; });
  r.table = o.table_id ? (find_('DiningTables', o.table_id) || {}).name : '';
  r.lines = all_('OrderLines', 4000).filter(l => l.order_id === o.id).map(lineView_);
  return r;
}
const lineView_ = l => ({id: l.id, name: l.name, qty: l.qty, unit_price: l.unit_price, option_total: l.option_total, subtotal: l.subtotal,
  note: l.note, options: JSON.parse(l.options || '[]').map(x => x.name)});

function createOrder_(a, user) {
  const req = String(a.req || '');
  if (!/^[0-9a-f]{32}$/.test(req)) throw new Error('訂單資料不完整，請重新整理頁面');
  const orders = all_('Orders', 1000);
  const dup = orders.find(o => o.token === req);       // 網路重送時回傳同一張訂單，不會重複下單
  if (dup) return publicOrder_(dup);
  const m = menu_({}, user || {});
  let type, tableId = '';
  if (user) {
    type = a.type === 'takeout' ? 'takeout' : 'dine';
    if (type === 'dine' && a.table_id) {
      const t = find_('DiningTables', a.table_id);
      if (!t || t.status === 'disabled') throw new Error('這一桌目前不能使用');
      tableId = t.id;
    }
  } else {
    if (m.shop.paused) throw new Error('目前暫停接單，請洽櫃台');
    const p = place_(a.code);
    if (!p) throw new Error('請重新掃描桌上的 QR Code');
    type = p.type; tableId = p.table_id || '';
    const waiting = orders.filter(o => o.biz_date === today_() && o.status === 'pending');
    if (waiting.length >= 100 || (tableId && waiting.filter(o => o.table_id === tableId).length >= 5)) throw new Error('未付款的訂單太多，請先到櫃台結帳');
  }
  const input = Array.isArray(a.lines) ? a.lines : [];
  if (!input.length || input.length > 30) throw new Error('請先選擇餐點');
  const d = today_(), no = orders.filter(o => o.biz_date === d).reduce((x, o) => Math.max(x, o.pickup_no), 0) + 1;
  const id = 'O' + d.replace(/-/g, '') + '-' + ('00' + no).slice(-3);
  const want = {};
  const lines = input.map((l, i) => {
    const p = m.products.find(x => x.id === l.product_id && m.categories.some(c => c.id === x.category_id));
    if (!p) throw new Error('有餐點目前沒有供應，請重新整理菜單');
    if (p.soldout) throw new Error('「' + p.name + '」今天已售完');
    if (p.service !== 'both' && p.service !== type) throw new Error('「' + p.name + '」' + (p.service === 'dine' ? '僅限內用' : '僅限外帶'));
    const qty = num_(l.qty, '數量', 1, 20);
    if (qty % 1) throw new Error('數量不正確');
    want[p.id] = (want[p.id] || 0) + qty;
    const picked = Array.isArray(l.options) ? l.options : [], opts = [];
    m.groups.filter(g => p.groups.indexOf(g.id) >= 0).forEach(g => {
      const got = g.options.filter(o => picked.indexOf(o.id) >= 0);
      if (g.required && !got.length) throw new Error('「' + p.name + '」請選擇' + g.name);
      if (g.max > 0 && got.length > g.max) throw new Error('「' + p.name + '」的' + g.name + '最多選 ' + g.max + ' 項');
      opts.push.apply(opts, got);
    });
    if (opts.length !== picked.length) throw new Error('「' + p.name + '」有選項目前沒有供應');
    const add = opts.reduce((s, o) => s + o.price, 0);
    return {id: id + '-' + (i + 1), order_id: id, product_id: p.id, name: p.name, list_price: p.list_price, unit_price: p.price,
      options: JSON.stringify(opts), option_total: add, qty: qty, subtotal: (p.price + add) * qty, note: clean_(l.note, 60)};
  });
  const limited = m.products.filter(p => p.daily_limit > 0 && want[p.id]);
  if (limited.length) {
    const sold = soldToday_();
    limited.forEach(p => { if ((sold[p.id] || 0) + want[p.id] > p.daily_limit) throw new Error('「' + p.name + '」今天剩下 ' + Math.max(0, p.daily_limit - (sold[p.id] || 0)) + ' 份'); });
  }
  const list = lines.reduce((s, l) => s + (l.list_price + l.option_total) * l.qty, 0), total = lines.reduce((s, l) => s + l.subtotal, 0);
  const o = {id: id, biz_date: d, pickup_no: no, type: type, table_id: tableId, source: user ? 'counter' : 'qr', status: 'pending', make_status: '',
    priority: 0, subtotal: list, discount: list - total, total: total, customer: clean_(a.customer, 20), phone: clean_(a.phone, 20),
    note: clean_(a.note, 100), created_at: now_(), tax_id: clean_(a.tax_id, 8), carrier: clean_(a.carrier, 20), token: req};
  insert_('OrderLines', lines);
  insert_('Orders', [o]);
  if (tableId) {
    const t = find_('DiningTables', tableId);
    if (t.status !== 'occupied') update_('DiningTables', t, {status: 'occupied', seated_at: now_()});
  }
  return publicOrder_(find_('Orders', id, 1000));
}
function orderStatus_(a) {
  const o = a.req && all_('Orders', 1000).find(x => x.token === String(a.req));
  if (!o) throw new Error('找不到訂單');
  const r = publicOrder_(o);
  if (o.status === 'active' && o.make_status === 'waiting') {
    r.ahead = queue_(all_('Orders', 1000)).findIndex(x => x.id === o.id);
  }
  return r;
}
/** 出單順序：優先單在前，其餘依付款完成時間 */
function queue_(orders) {
  return orders.filter(o => o.status === 'active' && (o.make_status === 'waiting' || o.make_status === 'making'))
    .sort((a, b) => b.priority - a.priority || (a.queue_at < b.queue_at ? -1 : a.queue_at > b.queue_at ? 1 : a.pickup_no - b.pickup_no));
}
function board_(a) {
  const ver = version_() + today_();
  if (a.ver === ver) return {ver: ver, same: true};
  const d = today_(), orders = all_('Orders', 1000).filter(o => o.biz_date === d);
  const keep = orders.filter(o => o.status === 'pending' || o.status === 'active')
    .concat(orders.filter(o => o.status === 'done' || o.status === 'cancelled').slice(-60));
  const byOrder = {};
  all_('OrderLines', 4000).forEach(l => { (byOrder[l.order_id] = byOrder[l.order_id] || []).push(lineView_(l)); });
  const tables = all_('DiningTables').slice().sort((x, y) => x.sort - y.sort), names = {};
  tables.forEach(t => { names[t.id] = t.name; });
  const pays = {};
  all_('Payments', 1500).forEach(p => {
    const x = pays[p.order_id] = pays[p.order_id] || {paid: 0, refunded: 0, method: ''};
    if (p.kind === 'pay') { x.paid += p.amount; x.method = p.method; } else x.refunded += p.amount;
  });
  return {
    ver: ver, now: now_(), queue: queue_(orders).map(o => o.id),
    orders: keep.map(o => {
      const r = {};
      PUBLIC_ORDER.concat(['table_id', 'source', 'priority', 'customer', 'phone', 'paid_at', 'queue_at', 'done_at', 'printed_at', 'cancel_reason', 'tax_id']).forEach(k => { r[k] = o[k]; });
      r.table = names[o.table_id] || '';
      r.lines = byOrder[o.id] || [];
      r.pay = pays[o.id] || null;
      return r;
    }),
    tables: tables.map(t => ({id: t.id, name: t.name, area: t.area, seats: t.seats, status: t.status, seated_at: t.seated_at})),
  };
}
function mustOrder_(id) {
  const o = find_('Orders', id, 1000);
  if (!o) throw new Error('找不到訂單');
  return o;
}
function pay_(a, user) {
  const o = mustOrder_(a.id);
  if (o.status !== 'pending') throw new Error('這張訂單已經處理過了');
  const extra = num_(a.discount, '折扣', 0, o.total), total = o.total - extra;
  if (a.method !== 'cash' && a.method !== 'linepay') throw new Error('請選擇付款方式');
  const received = a.method === 'cash' ? num_(a.received, '實收金額', 0, 1000000) : '';
  if (a.method === 'cash' && received < total) throw new Error('實收金額不足');
  const at = now_();
  insert_('Payments', [{id: uid_(), order_id: o.id, kind: 'pay', method: a.method, amount: total, received: received,
    change: a.method === 'cash' ? received - total : '', linepay_txn: clean_(a.linepay_txn, 40), at: at, by: user.name}]);
  update_('Orders', o, {status: 'active', make_status: 'waiting', discount: o.discount + extra, total: total, paid_at: at, queue_at: at});
  if (extra) log_(user, '整單折扣', o.id, String(extra));
  moveStock_(needs_(o), -1, 'sale', o.id, '', user);
  return {change: a.method === 'cash' ? received - total : 0};
}
/** 依製作組合計算一張訂單需要的庫存 */
function needs_(o) {
  const need = {}, rec = all_('Recipes');
  const add = (type, id, n) => rec.forEach(r => {
    if (r.owner_type === type && r.owner_id === id && (r.apply === 'both' || r.apply === o.type)) {
      need[r.item_id] = (need[r.item_id] || 0) + r.qty * (1 + (r.loss_rate || 0) / 100) * n;
    }
  });
  all_('OrderLines', 4000).filter(l => l.order_id === o.id).forEach(l => {
    add('product', l.product_id, l.qty);
    JSON.parse(l.options || '[]').forEach(x => add('option', x.id, l.qty));
  });
  return need;
}
function moveStock_(need, sign, type, ref, reason, user) {
  const at = now_(), moves = [];
  Object.keys(need).forEach(id => {
    const it = find_('Items', id), q = round_(need[id] * sign);
    if (!it || !q) return;
    const after = round_((it.stock || 0) + q);
    update_('Items', it, {stock: after});
    moves.push({id: uid_(), at: at, item_id: id, type: type, qty: q, after: after, cost: round_(q * (it.avg_cost || 0)), ref: ref, reason: reason, by: user.name});
  });
  insert_('StockMoves', moves);
}
function setMake_(a) {
  const o = mustOrder_(a.id), next = {waiting: 1, making: 1, ready: 1, served: 1};
  if (!next[a.status]) throw new Error('狀態不正確');
  if (o.status !== 'active' && !(o.status === 'done' && a.status !== 'served')) throw new Error('這張訂單不在製作中');
  update_('Orders', o, a.status === 'served' ? {make_status: 'served', status: 'done', done_at: o.done_at || now_()}
    : {make_status: a.status, status: 'active', done_at: a.status === 'ready' ? now_() : ''});
}
function refund_(a, user) {
  const o = mustOrder_(a.id);
  if (o.status !== 'active' && o.status !== 'done') throw new Error('這張訂單不能退款');
  const pays = all_('Payments', 1500).filter(p => p.order_id === o.id);
  const left = pays.reduce((s, p) => s + (p.kind === 'pay' ? p.amount : -p.amount), 0);
  const amount = num_(a.amount, '退款金額', 0, left), reason = clean_(a.reason, 100);
  if (!amount && left) throw new Error('請輸入退款金額');
  if (!reason) throw new Error('請填寫退款原因');
  insert_('Payments', [{id: uid_(), order_id: o.id, kind: 'refund', method: pays[0].method, amount: amount, reason: reason, at: now_(), by: user.name}]);
  if (amount === left) {
    if (o.make_status === 'waiting') moveStock_(needs_(o), 1, 'return', o.id, reason, user);   // 還沒製作才退回庫存
    update_('Orders', o, {status: 'cancelled', cancel_reason: reason});
  }
  log_(user, '退款', o.id, amount + '：' + reason);
}
function cancel_(a, user) {
  const o = mustOrder_(a.id);
  if (o.status !== 'pending') throw new Error('已付款的訂單請改用退款');
  update_('Orders', o, {status: 'cancelled', cancel_reason: clean_(a.reason, 100) || '未付款取消'});
  log_(user, '取消訂單', o.id, o.cancel_reason);
}
function setTable_(a) {
  const t = find_('DiningTables', a.id);
  if (!t || ['empty', 'occupied', 'cleaning', 'disabled'].indexOf(a.status) < 0) throw new Error('餐桌狀態不正確');
  update_('DiningTables', t, {status: a.status, seated_at: a.status === 'occupied' ? now_() : ''});
}

// ---------- 後台 ----------
const SAVE = {   // 後台可修改的資料表與欄位
  Categories: {prefix: 'C', fields: ['name', 'sort', 'visible', 'note'], must: ['name']},
  Products: {fields: ['category_id', 'name', 'contents', 'price', 'sale_price', 'sale_start', 'sale_end', 'image', 'status', 'service', 'season_start',
    'season_end', 'allergens', 'tags', 'daily_limit', 'option_groups', 'sort'], must: ['name', 'category_id', 'price']},
  OptionGroups: {prefix: 'G', fields: ['name', 'required', 'max', 'sort'], must: ['name']},
  Options: {prefix: 'T', fields: ['group_id', 'name', 'price', 'season_start', 'season_end', 'active', 'sort'], must: ['name', 'group_id']},
  Items: {prefix: 'M', fields: ['name', 'unit', 'kind', 'safety', 'storage', 'supplier_id', 'active'], must: ['name', 'unit']},
  Suppliers: {prefix: 'V', fields: ['name', 'contact', 'phone', 'tax_id', 'terms', 'active'], must: ['name']},
  DiningTables: {prefix: 'D', fields: ['name', 'area', 'seats', 'code_active', 'sort'], must: ['name']},
  Settings: {fields: ['value'], must: []},
};
const ONE_OF = {status: ['on', 'soldout', 'off'], service: ['both', 'dine', 'takeout']};
function nextId_(t, prefix) {
  const n = all_(t).reduce((m, o) => Math.max(m, Number((o.id.match(/^[A-Z]+(\d+)$/) || [])[1]) || 0), 0) + 1;
  return prefix + ('00' + n).slice(-3);
}
function save_(a, user) {
  const def = Object.prototype.hasOwnProperty.call(SAVE, a.table) ? SAVE[a.table] : null, t = a.table;
  if (!def) throw new Error('不能修改這個資料');
  const row = a.row || {}, old = row.id && find_(t, row.id), patch = {};
  if (a.isNew && old) throw new Error('代號「' + row.id + '」已經使用過了');
  if (!a.isNew && !old) throw new Error('找不到要修改的資料');
  cols_(t).forEach(c => {
    if (def.fields.indexOf(c[0]) < 0 || row[c[0]] === undefined) return;
    if (c[2]) patch[c[0]] = row[c[0]] === '' || row[c[0]] === null ? '' : num_(row[c[0]], c[1], 0, 10000000);
    else patch[c[0]] = clean_(row[c[0]], 500);
    if (t === 'Products' && ONE_OF[c[0]] && ONE_OF[c[0]].indexOf(patch[c[0]]) < 0) throw new Error(c[1] + '不正確');
  });
  if (patch.image && !/^https:\/\//.test(patch.image)) throw new Error('圖片網址要以 https:// 開頭');
  if (t === 'Settings' && row.id === 'linepay_url' && patch.value && !/^https:\/\//.test(patch.value)) throw new Error('收款連結要以 https:// 開頭');
  const merged = Object.assign({}, old || {}, patch);
  def.must.forEach(f => { if (merged[f] === '' || merged[f] == null) throw new Error('請填寫' + cols_(t).find(c => c[0] === f)[1]); });
  if (old) {
    const diff = Object.keys(patch).filter(k => String(patch[k]) !== String(old[k])).map(k => k + ': ' + old[k] + ' → ' + patch[k]).join('；');
    update_(t, old, patch);
    if (diff) log_(user, '修改' + TABLES[t][0], old.id, diff);
    return {id: old.id};
  }
  const id = def.prefix ? nextId_(t, def.prefix) : clean_(row.id, 20).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(id)) throw new Error('商品代號只能使用英文字母與數字');
  const extra = t === 'DiningTables' ? {code: uid_(), code_active: 'Y', status: 'empty'} : t === 'Items' ? {stock: 0, avg_cost: 0} : {};
  insert_(t, [Object.assign({active: 'Y', visible: 'Y'}, patch, extra, {id: id})]);
  log_(user, '新增' + TABLES[t][0], id, merged.name);
  return {id: id};
}
function saveRecipe_(a, user) {
  const type = a.owner_type === 'option' ? 'option' : 'product';
  if (!find_(type === 'option' ? 'Options' : 'Products', a.owner_id)) throw new Error('找不到商品或選項');
  const rows = (a.rows || []).map(r => {
    if (!find_('Items', r.item_id)) throw new Error('請選擇庫存品項');
    return {id: uid_(), owner_type: type, owner_id: String(a.owner_id), item_id: r.item_id, qty: num_(r.qty, '用量', 0.0001, 100000),
      apply: ['both', 'dine', 'takeout'].indexOf(r.apply) >= 0 ? r.apply : 'both', loss_rate: num_(r.loss_rate, '損耗率', 0, 100)};
  });
  const s = sheet_('Recipes');
  all_('Recipes').filter(r => r.owner_type === type && r.owner_id === String(a.owner_id)).map(r => r._row).sort((x, y) => y - x).forEach(n => s.deleteRow(n));
  forget_('Recipes');
  insert_('Recipes', rows);
  log_(user, '修改製作組合', a.owner_id, rows.map(r => r.item_id + '×' + r.qty).join('、'));
}
function adminData_() {
  const strip = o => { const r = Object.assign({}, o); delete r._row; delete r.salt; delete r.hash; return r; };
  const out = {};
  ['Categories', 'Products', 'OptionGroups', 'Options', 'Recipes', 'Items', 'Suppliers', 'DiningTables', 'Settings', 'Staff'].forEach(t => { out[t] = all_(t).map(strip); });
  out.Purchases = all_('Purchases', 100).map(strip).reverse();
  out.StockMoves = all_('StockMoves', 200).map(strip).reverse();
  out.Logs = all_('Logs', 100).map(strip).reverse();
  return out;
}
function addPurchase_(a, user) {
  const d = String(a.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('請填寫進貨日期');
  const sup = find_('Suppliers', a.supplier_id);
  if (!sup) throw new Error('請選擇供應商');
  const id = 'P' + today_().replace(/-/g, '') + '-' + ('0' + (all_('Purchases').filter(p => p.created_at.slice(0, 10) === today_()).length + 1)).slice(-2);
  const at = now_(), lines = (a.lines || []).map((l, i) => {
    if (!find_('Items', l.item_id)) throw new Error('請選擇庫存品項');
    const qty = num_(l.qty, '進貨數量', 0.0001, 1000000), price = num_(l.unit_price, '單價', 0, 10000000);
    return {id: id + '-' + (i + 1), purchase_id: id, item_id: l.item_id, qty: qty, unit: clean_(l.unit, 10), factor: num_(l.factor, '換算庫存量', 0.0001, 10000000),
      unit_price: price, subtotal: round_(qty * price), expiry: clean_(l.expiry, 10)};
  });
  if (!lines.length) throw new Error('請至少填寫一個品項');
  const moves = lines.map(l => {
    const it = find_('Items', l.item_id), inQty = round_(l.qty * l.factor), base = Math.max(0, it.stock || 0), after = round_((it.stock || 0) + inQty);
    update_('Items', it, {stock: after, avg_cost: round_((base * (it.avg_cost || 0) + l.subtotal) / (base + inQty))});
    return {id: uid_(), at: at, item_id: it.id, type: 'purchase', qty: inQty, after: after, cost: l.subtotal, ref: id, reason: '', by: user.name};
  });
  insert_('PurchaseLines', lines);
  insert_('Purchases', [{id: id, date: d, supplier_id: sup.id, total: round_(lines.reduce((s, l) => s + l.subtotal, 0)),
    pay_status: ['paid', 'unpaid', 'monthly'].indexOf(a.pay_status) >= 0 ? a.pay_status : 'unpaid', doc_no: clean_(a.doc_no, 40), note: clean_(a.note, 200), created_at: at, created_by: user.name}]);
  insert_('StockMoves', moves);
  return {id: id};
}
function purchasePaid_(a, user) {
  const p = find_('Purchases', a.id);
  if (!p) throw new Error('找不到進貨單');
  update_('Purchases', p, {pay_status: 'paid'});
  log_(user, '進貨單已付款', p.id, '');
}
/** 報廢（減少）或盤點（改成實際數量） */
function adjustStock_(a, user) {
  const it = find_('Items', a.item_id), reason = clean_(a.reason, 100);
  if (!it) throw new Error('請選擇庫存品項');
  if (!reason) throw new Error('請填寫原因');
  const qty = num_(a.qty, '數量', 0, 10000000), delta = a.type === 'waste' ? -qty : qty - (it.stock || 0), need = {};
  need[it.id] = Math.abs(delta);
  moveStock_(need, delta < 0 ? -1 : 1, a.type === 'waste' ? 'waste' : 'count', '', reason, user);
}
function regenCode_(a, user) {
  if (a.id === 'takeout') update_('Settings', find_('Settings', 'takeout_code'), {value: uid_()});
  else {
    const t = find_('DiningTables', a.id);
    if (!t) throw new Error('找不到餐桌');
    update_('DiningTables', t, {code: uid_(), code_active: 'Y'});
  }
  log_(user, '重新產生 QR Code', a.id, '');
}
function saveStaff_(a, user) {
  const r = a.row || {}, name = clean_(r.name, 20), account = clean_(r.account, 40), role = r.role === 'manager' ? 'manager' : 'staff', active = yes_(r.active) ? 'Y' : 'N';
  if (!name || !account) throw new Error('請填寫姓名與帳號');
  if (all_('Staff').some(s => s.account === account && s.id !== r.id)) throw new Error('這個帳號已經有人使用');
  const patch = Object.assign({name: name, account: account, role: role, active: active}, r.password || !r.id ? setPassword_(null, r.password) : {});
  if (r.id) {
    const s = find_('Staff', r.id);
    if (!s) throw new Error('找不到員工');
    if (s.id === user.id && (role !== 'manager' || active !== 'Y')) throw new Error('不能停用自己或取消自己的店長權限');
    update_('Staff', s, patch);
    if (s.id !== user.id) cache_().put('rev_' + s.id, String(Date.now()), 21600);
  } else insert_('Staff', [Object.assign({id: nextId_('Staff', 'S')}, patch)]);
  log_(user, '修改員工', account, role + ' ' + active);
}
function changePassword_(a, user) {
  const s = find_('Staff', user.id);
  if (hash_(String(a.old || ''), s.salt) !== s.hash) throw new Error('目前的密碼不正確');
  update_('Staff', s, setPassword_(s, a.password));
}

// ---------- 報表 ----------
function summary_(from, to) {
  const inR = s => { const d = String(s).slice(0, 10); return d >= from && d <= to; };
  const orders = all_('Orders'), byId = {}, r = {orders: 0, gross: 0, discount: 0, refund: 0, net: 0, cash: 0, linepay: 0, dine: 0, takeout: 0, cost: 0};
  const days = {}, hours = {}, prods = {}, cats = {};
  const day = d => days[d] = days[d] || {date: d, orders: 0, net: 0, cash: 0, linepay: 0};
  orders.forEach(o => { byId[o.id] = o; });
  orders.forEach(o => {
    if (!o.paid_at || !inR(o.paid_at)) return;
    r.gross += o.subtotal; r.discount += o.discount;
    if (o.status !== 'cancelled') { r.orders++; day(o.paid_at.slice(0, 10)).orders++; }
  });
  all_('Payments').forEach(p => {
    const o = byId[p.order_id];
    if (!o || !inR(p.at)) return;
    const v = p.kind === 'pay' ? p.amount : -p.amount, d = day(p.at.slice(0, 10)), h = p.at.slice(11, 13);
    if (p.kind === 'refund') r.refund += p.amount;
    r.net += v; r[p.method] += v; r[o.type] += v;
    d.net += v; d[p.method] += v;
    hours[h] = (hours[h] || 0) + v;
  });
  const cat = {}, catOf = {};
  all_('Categories').forEach(c => { cat[c.id] = c.name; });
  all_('Products').forEach(p => { catOf[p.id] = cat[p.category_id] || ''; });
  all_('OrderLines').forEach(l => {
    const o = byId[l.order_id];
    if (!o || !o.paid_at || o.status === 'cancelled' || !inR(o.paid_at)) return;
    const p = prods[l.product_id] = prods[l.product_id] || {id: l.product_id, name: l.name, qty: 0, amount: 0}, c = catOf[l.product_id] || '其他';
    p.qty += l.qty; p.amount += l.subtotal;
    cats[c] = cats[c] || {name: c, qty: 0, amount: 0};
    cats[c].qty += l.qty; cats[c].amount += l.subtotal;
  });
  all_('StockMoves').forEach(m => { if ((m.type === 'sale' || m.type === 'return') && inR(m.at)) r.cost -= m.cost; });
  r.cost = Math.round(r.cost);
  r.avg = r.orders ? Math.round(r.net / r.orders) : 0;
  const vals = o => Object.keys(o).map(k => o[k]), desc = (a, b) => b.amount - a.amount;
  r.hours = Object.keys(hours).sort().map(h => ({hour: h, amount: hours[h]}));
  r.days = vals(days).sort((a, b) => (a.date < b.date ? -1 : 1));
  r.products = vals(prods).sort(desc);
  r.categories = vals(cats).sort(desc);
  return r;
}
function dayReport_(a) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : today_(), r = summary_(d, d), c = find_('CashDaily', d);
  r.date = d;
  r.closing = c ? {opening: c.opening, counted: c.counted, expected: c.expected, diff: c.diff, note: c.note, by: c.by, at: c.at} : null;
  return r;
}
function monthReport_(a) {
  const m = /^\d{4}-\d{2}$/.test(a.month) ? a.month : today_().slice(0, 7), y = Number(m.slice(0, 4)), n = Number(m.slice(5));
  const prev = n === 1 ? (y - 1) + '-12' : y + '-' + ('0' + (n - 1)).slice(-2), r = summary_(m + '-01', m + '-31'), p = summary_(prev + '-01', prev + '-31');
  r.month = m;
  r.prev = {month: prev, net: p.net, orders: p.orders};
  return r;
}
function saveCash_(a, user) {
  const r = dayReport_(a), opening = num_(a.opening, '零用金', 0, 10000000), counted = num_(a.counted, '實點現金', 0, 10000000), expected = opening + r.cash;
  const row = {id: r.date, opening: opening, counted: counted, expected: expected, diff: counted - expected, note: clean_(a.note, 200), by: user.name, at: now_()};
  const old = find_('CashDaily', r.date);
  if (old) update_('CashDaily', old, row); else insert_('CashDaily', [row]);
  log_(user, '現金盤點', r.date, '差額 ' + row.diff);
  return row;
}

// ---------- 功能清單 ----------
const ACTIONS = {
  menu: {run: menu_},
  createOrder: {run: createOrder_, write: 1},
  orderStatus: {run: orderStatus_},
  login: {run: login_},
  logout: {run: a => cache_().remove('s_' + String(a.session).slice(0, 80))},
  board: {role: 'staff', run: board_},
  pay: {role: 'staff', run: pay_, write: 1},
  cancel: {role: 'staff', run: cancel_, write: 1},
  setMake: {role: 'staff', run: setMake_, write: 1},
  setPriority: {role: 'staff', write: 1, run: a => update_('Orders', mustOrder_(a.id), {priority: a.priority ? 1 : 0})},
  markPrinted: {role: 'staff', write: 1, run: a => update_('Orders', mustOrder_(a.id), {printed_at: now_()})},
  setTable: {role: 'staff', run: setTable_, write: 1},
  setSoldout: {role: 'staff', write: 1, menu: 1, run: (a, u) => {
    const p = find_('Products', a.id);
    if (!p || p.status === 'off') throw new Error('找不到商品');
    update_('Products', p, {status: a.soldout ? 'soldout' : 'on'});
    log_(u, a.soldout ? '標記售完' : '恢復販售', p.id, p.name);
  }},
  changePassword: {role: 'staff', run: changePassword_, write: 1},
  refund: {role: 'manager', run: refund_, write: 1},
  adminData: {role: 'manager', run: adminData_},
  save: {role: 'manager', run: save_, write: 1, menu: 1},
  saveRecipe: {role: 'manager', run: saveRecipe_, write: 1},
  addPurchase: {role: 'manager', run: addPurchase_, write: 1},
  purchasePaid: {role: 'manager', run: purchasePaid_, write: 1},
  adjustStock: {role: 'manager', run: adjustStock_, write: 1},
  regenCode: {role: 'manager', run: regenCode_, write: 1},
  saveStaff: {role: 'manager', run: saveStaff_, write: 1},
  dayReport: {role: 'manager', run: dayReport_},
  monthReport: {role: 'manager', run: monthReport_},
  saveCash: {role: 'manager', run: saveCash_, write: 1},
};

// ---------- 第一次安裝 ----------
const MENU_SEED = [
  ['C01', '水果雪花', '', [
    ['F01', '花蓮大西瓜', '西瓜牛奶雪花、特選西瓜鮮果、煉乳', 160, [4, 10], '清爽 TOP1'], ['F02', '芒果雪花', '愛文芒果雪花、西米露、煉乳、特級新鮮愛文芒果', 190, [6, 9]],
    ['F03', '鳳梨金球樂園', '金鑽鳳梨、優格雪花、牛奶冰淇淋、棉花糖、跳跳糖', 235, [5, 7], '', 'dine'], ['F04', '芋見草莓', '特濃牛奶雪花、特選新鮮草莓、白玉、蜜芋頭、芋泥球、煉乳', 220, [12, 4]],
    ['F05', '木瓜牛奶', '木瓜牛奶雪花、蜂蜜珍珠', 120], ['F06', '草莓抹茶金時', '日本靜岡抹茶雪花、特選新鮮草莓、白玉、紅豆、煉乳', 210, [12, 4]],
    ['F07', '埔里百香', '埔里百香果雪花、覆盆子、愛玉、百香果醬', 135], ['F08', '草莓香蕉可可', '法國可可雪花、特選新鮮草莓、鮮奶油、香蕉、牛奶冰淇淋、OREO脆片、煉乳', 220, [12, 4]],
    ['F09', '榴槤忘返', '金枕頭榴槤雪花、杏仁片、鮮奶油、蜂蜜珍珠', 230], ['F10', '草莓狂想曲', '草莓雪花、特選新鮮草莓、煉乳、草莓冰淇淋', 250, [12, 4]]]],
  ['C02', '雪霜雪花', '僅限內用', [
    ['S01', '雪霜炙葡萄', '巨峰葡萄雪花、新鮮葡萄、炙雪霜奶蓋、覆盆子', 235, null, '酸爽 TOP1', 'dine'], ['S02', '雪霜泰式奶茶', '泰式奶茶雪花、麥片、炙雪霜奶蓋、蜂蜜珍珠', 185, null, '', 'dine'],
    ['S03', '雪霜魚池奶茶', '台18號魚池奶茶雪花、蜂蜜雪霜奶蓋、黑糖醬', 140, null, '', 'dine'], ['S04', '雪霜香蕉可可', '法國可可雪花、香蕉、雪霜奶蓋、OREO脆片', 175, null, '', 'dine'],
    ['S05', '雪霜烏龍奶茶', '烏龍奶茶雪花、蜂蜜珍珠、雪霜奶蓋、黑糖醬', 140, null, '', 'dine'], ['S06', '雪霜草莓可可', '法國可可雪花、特選新鮮草莓、雪霜奶蓋、OREO脆片', 205, [12, 4], '', 'dine'],
    ['S07', '濃情太妃糖', '太妃糖雪花、杏仁角、炙雪霜奶蓋、蜂蜜珍珠', 170, null, '', 'dine'], ['S08', '雪霜草莓焙茶', '焙茶雪花、特選新鮮草莓、雪霜奶蓋、特製麵茶粉', 260, null, '', 'dine'],
    ['S09', '雪霜京都焙茶', '焙茶雪花、紅豆、白玉、雪霜奶蓋、特製麵茶粉', 185, null, '', 'dine'], ['S10', '雪霜草莓盛宴', '草莓雪花、特選新鮮草莓、新鮮草莓、炙雪霜奶蓋、覆盆子', 290, null, '', 'dine']]],
  ['C03', '經典雪花', '', [
    ['K01', '濃厚芝麻金時', '特濃黑芝麻雪花、白玉、紅豆、杏仁角、麥片、花生煉乳', 155, null, '濃郁香氣 TOP1'], ['K02', '桂香綠豆奶', '桂圓綠豆雪花、蜂蜜珍珠', 110],
    ['K03', '麵茶紅豆牛奶', '特濃牛奶雪花、紅豆、煉乳、特製麵茶粉、麥片', 100], ['K04', '手炒海鹽花生', '海鹽花生雪花、杏仁角、白玉、花生煉乳', 140],
    ['K05', '芋頭牛奶', '特濃牛奶雪花、蜜芋頭、麥片', 115], ['K06', '法國可可', '法國可可雪花、杏仁角', 110]]],
  ['C04', '茶雪花', '', [
    ['T01', '泰式奶茶', '泰式奶茶雪花、麥片、蜂蜜珍珠', 160, null, '濃茶感 TOP1'], ['T02', '黃金烏龍奶茶', '高山烏龍奶茶雪花、蜂蜜珍珠', 110],
    ['T03', '魚池奶茶', '台18號魚池奶茶雪花、蜂蜜珍珠', 110], ['T04', '靜岡抹茶', '日本靜岡抹茶雪花、白玉、紅豆、杏仁角、麥片、煉乳、牛奶冰淇淋', 155]]],
  ['C05', '燒仙草', '均含西米露', [
    ['H01', '綜合燒仙草', '珍珠、紅豆、湯圓、雙圓、西米露', 60, [11, 3], '濃郁 TOP1'], ['H02', '雙圓燒仙草', '雙圓、西米露', 45, [11, 3]], ['H03', '湯圓燒仙草', '湯圓、西米露', 45, [11, 3]],
    ['H04', '紅豆燒仙草', '紅豆、西米露', 45, [11, 3]], ['H05', '珍珠燒仙草', '珍珠、西米露', 45, [11, 3]]]],
  ['C06', '紫米紅豆粥', '均含鮮奶油', [
    ['R01', '綜合紫米紅豆粥', '芋頭、薏仁、湯圓、西米露、鮮奶油', 65, [11, 3], '綿密系 TOP1'], ['R02', '薏仁紫米紅豆粥', '薏仁、鮮奶油', 55, [11, 3]], ['R03', '湯圓紫米紅豆粥', '湯圓、鮮奶油', 55, [11, 3]],
    ['R04', '芋頭紫米紅豆粥', '芋頭、鮮奶油', 55, [11, 3]], ['R05', '珍珠紫米紅豆粥', '珍珠、鮮奶油', 55, [11, 3]]]],
];
const TOPPING_SEED = [['湯圓', 10], ['珍珠', 10], ['雙圓', 10], ['紅豆', 15], ['薏仁', 15], ['芋泥', 20], ['芋頭', 20], ['芝麻湯圓（2 顆）', 20, 11, 3]];

function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);
  memo_ = {};
  Object.keys(TABLES).forEach(t => {
    if (ss.getSheetByName(TABLES[t][0])) return;
    const s = ss.insertSheet(TABLES[t][0]), c = cols_(t);
    s.getRange(1, 1, 2, c.length).setValues([c.map(x => x[0]), c.map(x => x[1])]).setFontWeight('bold').setBackground('#e6f2f0');
    s.setFrozenRows(2);
    format_(t, s);
  });
  if (!all_('Settings').length) insert_('Settings', [
    {id: 'shop_name', value: '雪花冰', note: '店名'},
    {id: 'notice', value: '低消為每人一品項，或每人平均消費滿 80 元；12 歲以下兒童及 65 歲以上長輩免低消。用餐時間 60 分鐘，未客滿時不限時。', note: '用餐須知'},
    {id: 'paused', value: 'N', note: '暫停客人掃碼點餐（Y 或 N）'},
    {id: 'linepay_url', value: '', note: 'LINE Pay 收款連結'},
    {id: 'takeout_code', value: uid_(), note: '外帶 QR 識別碼'}]);
  if (!all_('Products').length) seedMenu_();
  if (!all_('DiningTables').length) insert_('DiningTables', [1, 2, 3, 4, 5, 6, 7, 8].map(n => (
    {id: 'D00' + n, name: 'A' + n, area: '室內', seats: 4, code: uid_(), code_active: 'Y', status: 'empty', sort: n})));
  if (!all_('Staff').length) {
    const pw = uid_().slice(0, 10);
    insert_('Staff', [Object.assign({id: 'S001', name: '店長', account: 'admin', role: 'manager', active: 'Y'}, setPassword_(null, pw))]);
    console.log('第一個店長帳號：admin　密碼：' + pw + '　（登入後請立即修改密碼）');
  }
  cache_().remove('menu');
  bump_();
  console.log('安裝完成');
}
/** 庫存品項與製作組合由菜單的內容物產生，用量先以「1 份」代替，請在後台改成實際用量。 */
function seedMenu_() {
  const items = {}, recipes = [], products = [];
  const item = n => (items[n] = items[n] || 'M' + ('00' + (Object.keys(items).length + 1)).slice(-3));
  const recipe = (type, id, n) => recipes.push({id: uid_(), owner_type: type, owner_id: id, item_id: item(n), qty: 1, apply: 'both', loss_rate: 0});
  insert_('Categories', MENU_SEED.map((c, i) => ({id: c[0], name: c[1], sort: i + 1, visible: 'Y', note: c[2]})));
  MENU_SEED.forEach(c => c[3].forEach((p, i) => {
    products.push({id: p[0], category_id: c[0], name: p[1], contents: p[2], price: p[3], status: 'on', service: p[6] || 'both',
      season_start: p[4] ? p[4][0] : '', season_end: p[4] ? p[4][1] : '', tags: p[5] || '', option_groups: 'G001', sort: i + 1});
    p[2].split('、').forEach(n => recipe('product', p[0], n));
  }));
  insert_('Products', products);
  insert_('OptionGroups', [{id: 'G001', name: '加料', required: 'N', max: '', sort: 1}]);
  insert_('Options', TOPPING_SEED.map((o, i) => {
    recipe('option', 'T00' + (i + 1), o[0]);
    return {id: 'T00' + (i + 1), group_id: 'G001', name: o[0], price: o[1], season_start: o[2] || '', season_end: o[3] || '', active: 'Y', sort: i + 1};
  }));
  insert_('Items', Object.keys(items).map(n => ({id: items[n], name: n, unit: '份', kind: '食材', stock: 0, safety: 0, avg_cost: 0, active: 'Y'})));
  insert_('Recipes', recipes);
}
