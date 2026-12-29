const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto'), load = require('./mock');
const clock = {t: Date.parse('2026-12-29T12:00:00+08:00')}, gs = load(clock);
let token = '';
const call = (action, args, tk = token) => gs.raw({action, args, token: tk});
const ok = (a, b, tk) => { const r = call(a, b, tk); assert.ok(r.ok, a + ': ' + r.error); return r.data; };
const bad = (re, a, b, tk) => { const r = call(a, b, tk); assert.ok(!r.ok, a + ' 應該失敗'); assert.match(r.error, re); };
const req = () => crypto.randomBytes(16).toString('hex');
const code = n => gs.sheets['餐桌'].d.find(r => r[1] === n)[4];
const take = () => gs.sheets['設定'].d.find(r => r[0] === 'takeout_code')[1];
const stock = n => gs.sheets['庫存品項'].d.find(r => r[1] === n)[4];
const order = (lines, extra) => ({req: req(), code: code('A1'), lines, ...extra});

test('登入與權限', () => {
  bad(/重新登入/, 'board', {}, ''); bad(/重新登入/, 'adminData', {}, 'x'); bad(/沒有這個功能/, 'constructor', {}, '');
  bad(/錯誤/, 'login', {account: 'admin', password: 'no'}, '');
  token = ok('login', {account: 'admin', password: gs.password}, '').token;
  ok('saveStaff', {row: {name: '小美', account: 'mei', password: 'password1', role: 'staff', active: 'Y'}});
  const st = ok('login', {account: 'mei', password: 'password1'}, '').token;
  ok('board', {}, st); bad(/店長/, 'dayReport', {}, st); bad(/店長/, 'refund', {}, st);
  assert.ok(!JSON.stringify(ok('adminData')).includes('hash'));
  ok('saveStaff', {row: {id: 'S002', name: '小美', account: 'mei', role: 'staff', active: 'N'}});
  bad(/重新登入/, 'board', {}, st);
});
test('菜單季節、內用限制', () => {
  const m = ok('menu', {code: code('A1')}, ''), ids = m.products.map(p => p.id);
  assert.equal(m.place.name, 'A1'); assert.ok(ids.includes('F04') && ids.includes('H01') && !ids.includes('F01') && !ids.includes('F02'));
  assert.equal(m.groups[0].options.length, 8);
  bad(/僅限內用/, 'createOrder', order([{product_id: 'S01', qty: 1}], {code: take()}), '');
  bad(/沒有供應/, 'createOrder', order([{product_id: 'F01', qty: 1}]), '');
  bad(/QR/, 'createOrder', order([{product_id: 'K03', qty: 1}], {code: 'zz'}), '');
  bad(/數量/, 'createOrder', order([{product_id: 'K03', qty: -1}]), '');
});
let o1;
test('下單、重送、付款、扣庫存、出單', () => {
  const a = order([{product_id: 'K03', qty: 2, options: ['T004', 'T008'], note: '=1+1'}], {price: 1});
  o1 = ok('createOrder', a, ''); assert.equal(o1.total, 270); assert.equal(o1.pickup_no, 1);
  assert.equal(ok('createOrder', a, '').id, o1.id);
  assert.equal(stock('紅豆'), 0);
  bad(/不足/, 'pay', {id: o1.id, method: 'cash', received: 200});
  assert.equal(ok('pay', {id: o1.id, method: 'cash', received: 500, discount: 20}).change, 250);
  bad(/處理過/, 'pay', {id: o1.id, method: 'cash', received: 500});
  assert.equal(stock('紅豆'), -4); assert.equal(stock('芝麻湯圓（2 顆）'), -2);
  clock.t += 60000;
  const o2 = ok('createOrder', {req: req(), type: 'takeout', lines: [{product_id: 'H01', qty: 1}]});
  ok('pay', {id: o2.id, method: 'linepay'});
  let b = ok('board'); assert.deepEqual([...b.queue], [o1.id, o2.id]); assert.equal(b.tables[0].status, 'occupied');
  assert.ok(ok('board', {ver: b.ver}).same);
  assert.equal(ok('orderStatus', {req: a.req}, '').ahead, 0);
  ok('setPriority', {id: o2.id, priority: 1}); assert.equal(ok('board').queue[0], o2.id);
  ok('setMake', {id: o1.id, status: 'making'}); ok('setMake', {id: o1.id, status: 'ready'}); ok('setMake', {id: o1.id, status: 'served'});
  bad(/原因/, 'refund', {id: o2.id, amount: 60});
  bad(/退款金額/, 'refund', {id: o2.id, amount: 61, reason: 'x'});
  const before = stock('雙圓'); ok('refund', {id: o2.id, amount: 60, reason: '客人取消'}); assert.equal(stock('雙圓'), before + 1);
});
test('進貨換算、平均成本、報廢、盤點', () => {
  ok('save', {table: 'Suppliers', isNew: true, row: {name: '果菜行', phone: '0912345678'}});
  assert.equal(ok('adminData').Suppliers[0].phone, '0912345678');
  const id = ok('adminData').Items.find(i => i.name === '煉乳').id;
  const start = stock('煉乳');
  ok('addPurchase', {date: '2026-12-29', supplier_id: 'V001', lines: [{item_id: id, qty: 2, unit: '箱', factor: 50, unit_price: 500}]});
  assert.equal(stock('煉乳'), start + 100); assert.equal(ok('adminData').Items.find(i => i.id === id).avg_cost, 10);
  ok('adjustStock', {item_id: id, type: 'waste', qty: 3, reason: '過期'}); assert.equal(stock('煉乳'), start + 97);
  ok('adjustStock', {item_id: id, type: 'count', qty: 90, reason: '盤點'}); assert.equal(stock('煉乳'), 90);
});
test('優惠價、限量、製作組合', () => {
  ok('save', {table: 'Products', row: {id: 'K06', sale_price: 90, sale_start: '2026-12-01', sale_end: '2026-12-31', daily_limit: 2}});
  ok('saveRecipe', {owner_type: 'product', owner_id: 'K06', rows: [{item_id: 'M001', qty: 120, loss_rate: 20, apply: 'dine'}]});
  bad(/剩下 2 份/, 'createOrder', order([{product_id: 'K06', qty: 3}]), '');
  const o = ok('createOrder', order([{product_id: 'K06', qty: 2}]), ''); assert.equal(o.total, 180); assert.equal(o.discount, 40);
  const n = gs.sheets['庫存品項'].d.find(r => r[0] === 'M001'), s = n[4];
  ok('pay', {id: o.id, method: 'cash', received: 180}); assert.equal(n[4], s - 288);
  bad(/售完/, 'createOrder', order([{product_id: 'K06', qty: 1}]), '');
  bad(/已經使用/, 'save', {table: 'Products', isNew: true, row: {id: 'K06', name: 'x', category_id: 'C01', price: 1}});
  bad(/不能修改/, 'save', {table: 'Staff', row: {id: 'S001'}});
});
test('日報表、月報表、現金盤點', () => {
  const r = ok('dayReport', {date: '2026-12-29'});
  assert.equal(r.gross, 270 + 60 + 220); assert.equal(r.discount, 20 + 40); assert.equal(r.refund, 60); assert.equal(r.net, 430);
  assert.equal(r.gross - r.discount - r.refund, r.net); assert.equal(r.cash, 430); assert.equal(r.linepay, 0); assert.equal(r.orders, 2);
  assert.equal(ok('saveCash', {date: '2026-12-29', opening: 1000, counted: 1420}).diff, -10);
  const m = ok('monthReport', {month: '2027-01'}); assert.equal(m.prev.net, 430); assert.equal(m.net, 0);
});
test('隔天號碼重新開始、工作表自動加列', () => {
  clock.t += 86400000;
  assert.equal(ok('createOrder', order([{product_id: 'K03', qty: 1}]), '').pickup_no, 1);
  const s = gs.sheets['訂單明細']; s.max = s.getLastRow(); ok('createOrder', order([{product_id: 'K03', qty: 1}]), '');
});
