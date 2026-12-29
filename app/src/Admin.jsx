import {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {call} from './api.js';
import {Err, Field, Sheet, money, useAction} from './ui.jsx';

const YN = {Y: '是', N: '否'}, today = () => new Date(Date.now() + 288e5).toISOString().slice(0, 10);
const TABS = [['day', '日報表'], ['month', '月報表'], ['Products', '商品'], ['Categories', '分類'], ['OptionGroups', '選項群組'], ['Options', '選項與加料'], ['Items', '庫存'], ['buy', '進貨'], ['moves', '庫存異動'], ['Suppliers', '供應商'], ['DiningTables', '餐桌與 QR Code'], ['Staff', '員工'], ['Settings', '店家設定'], ['Logs', '操作紀錄']];
// 欄位：[代碼, 名稱, 類型, 選項]；list 是清單要顯示的欄位
const opt = (d, t) => Object.fromEntries(d[t].map(x => [x.id, x.name]));
const DEF = {
  Products: {list: ['id', 'name', 'category_id', 'price', 'sale_price', 'status', 'service'], blank: {status: 'on', service: 'both', option_groups: ''}, fields: d => [['id', '商品代號', 'id'], ['name', '品名'], ['category_id', '分類', 'sel', opt(d, 'Categories')], ['contents', '內容物', 'area'], ['price', '售價', 'num'], ['sale_price', '優惠價', 'num'], ['sale_start', '優惠開始日', 'date'], ['sale_end', '優惠結束日', 'date'],
    ['status', '販售狀態', 'sel', {on: '販售中', soldout: '今日售完', off: '已下架'}], ['service', '供應方式', 'sel', {both: '內用與外帶', dine: '僅限內用', takeout: '僅限外帶'}], ['season_start', '供應起月', 'num'], ['season_end', '供應迄月', 'num'], ['daily_limit', '每日限量', 'num'], ['option_groups', '可用選項群組', 'multi', opt(d, 'OptionGroups')], ['image', '圖片網址'], ['allergens', '過敏原'], ['tags', '標籤'], ['sort', '排列順序', 'num']]},
  Categories: {list: ['name', 'note', 'visible', 'sort'], blank: {visible: 'Y'}, fields: () => [['name', '分類名稱'], ['note', '備註'], ['visible', '顯示', 'sel', YN], ['sort', '排列順序', 'num']]},
  OptionGroups: {list: ['name', 'required', 'max', 'sort'], blank: {required: 'N'}, fields: () => [['name', '群組名稱'], ['required', '必選', 'sel', YN], ['max', '最多可選', 'num'], ['sort', '排列順序', 'num']]},
  Options: {list: ['name', 'group_id', 'price', 'active'], blank: {active: 'Y'}, fields: d => [['name', '選項名稱'], ['group_id', '群組', 'sel', opt(d, 'OptionGroups')], ['price', '加價', 'num'], ['season_start', '供應起月', 'num'], ['season_end', '供應迄月', 'num'], ['active', '啟用', 'sel', YN], ['sort', '排列順序', 'num']]},
  Items: {list: ['id', 'name', 'stock', 'unit', 'safety', 'avg_cost', 'active'], blank: {active: 'Y', kind: '食材'}, fields: d => [['name', '品項名稱'], ['unit', '庫存單位'], ['kind', '類別', 'sel', {食材: '食材', 包材: '包材', 耗材: '耗材'}], ['safety', '安全庫存', 'num'], ['storage', '保存方式', 'sel', {常溫: '常溫', 冷藏: '冷藏', 冷凍: '冷凍'}], ['supplier_id', '主要供應商', 'sel', opt(d, 'Suppliers')], ['active', '啟用', 'sel', YN]], extra: {stock: '目前庫存', avg_cost: '平均成本', id: '代號'}},
  Suppliers: {list: ['name', 'contact', 'phone', 'terms', 'active'], blank: {active: 'Y'}, fields: () => [['name', '名稱'], ['contact', '聯絡人'], ['phone', '電話'], ['tax_id', '統一編號'], ['terms', '付款條件'], ['active', '啟用', 'sel', YN]]},
  DiningTables: {list: ['name', 'area', 'seats', 'code_active'], blank: {code_active: 'Y', seats: 4}, fields: () => [['name', '桌號'], ['area', '區域'], ['seats', '座位數', 'num'], ['code_active', 'QR Code 有效', 'sel', YN], ['sort', '排列順序', 'num']]},
  Staff: {list: ['name', 'account', 'role', 'active'], blank: {role: 'staff', active: 'Y'}, fields: () => [['name', '姓名'], ['account', '帳號'], ['role', '角色', 'sel', {staff: '店員', manager: '店長'}], ['active', '啟用', 'sel', YN], ['password', '密碼（至少 8 個字；修改資料時可留白）', 'pw']]},
  Settings: {list: ['note', 'value'], fields: () => [['value', '內容', 'area']], extra: {note: '項目'}, noNew: true},
};

export default function Admin() {
  const [tab, setTab] = useState('day'), [d, setD] = useState(null), act = useAction();
  const load = () => call('adminData').then(setD);
  useEffect(() => { act.run(load); }, []);
  const p = {d, load};
  return <div className="admin"><nav className="subnav" aria-label="後台功能">{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</nav>
    <div className="pad"><Err>{act.error}</Err>{tab === 'day' ? <Day/> : tab === 'month' ? <Month/> : !d ? <p>讀取中…</p> : tab === 'buy' ? <Purchases {...p}/> : tab === 'moves' ? <Moves {...p}/> : tab === 'Logs' ? <Table head={['時間', '人員', '動作', '對象', '內容']} rows={d.Logs.map(l => [l.at, l.by, l.action, l.target, l.detail])}/> : <Crud key={tab} t={tab} {...p}/>}</div></div>;
}
const Table = ({head, rows, right = []}) => <div className="scroll"><table><thead><tr>{head.map((h, i) => <th key={i} className={right.includes(i) ? 'r' : ''}>{h}</th>)}</tr></thead>
  <tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={right.includes(j) ? 'r' : ''}>{c}</td>)}</tr>) : <tr><td colSpan={head.length}>目前沒有資料。</td></tr>}</tbody></table></div>;

function Input({f: [, , kind, choices], value = '', onChange, locked}) {
  if (kind === 'sel') return <select value={value} onChange={e => onChange(e.target.value)}><option value="">請選擇</option>{Object.entries(choices).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
  if (kind === 'area') return <textarea rows={3} value={value} onChange={e => onChange(e.target.value)}/>;
  if (kind === 'multi') { const on = value ? value.split(',') : []; return <span className="opts">{Object.entries(choices).map(([k, n]) => <button type="button" key={k} aria-pressed={on.includes(k)} onClick={() => onChange((on.includes(k) ? on.filter(x => x !== k) : [...on, k]).join(','))}>{n}</button>)}</span>; }
  return <input type={kind === 'date' ? 'date' : kind === 'pw' ? 'password' : 'text'} autoComplete={kind === 'pw' ? 'new-password' : 'off'} inputMode={kind === 'num' ? 'decimal' : undefined} disabled={kind === 'id' && locked} value={value} onChange={e => onChange(e.target.value)}/>;
}
function Crud({t, d, load}) {
  const def = DEF[t], fields = def.fields(d), [row, setRow] = useState(null), [recipe, setRecipe] = useState(null), [adj, setAdj] = useState(null), [q, setQ] = useState(''), act = useAction();
  const label = k => fields.find(f => f[0] === k)?.[1] || def.extra?.[k] || k, show = (r, k) => { const f = fields.find(x => x[0] === k); return f?.[2] === 'sel' ? f[3][r[k]] || r[k] : k === 'stock' && r.safety > 0 && r.stock <= r.safety ? <b className="low">{r.stock}（該補貨）</b> : r[k]; };
  const rows = d[t].filter(r => !q || JSON.stringify(r).includes(q));
  const save = () => act.run(async () => { await call(t === 'Staff' ? 'saveStaff' : 'save', {table: t, isNew: !row._old, row}); await load(); setRow(null); });
  return <><div className="row">{!def.noNew && <button className="main" onClick={() => setRow({...def.blank})}>新增</button>}<input aria-label="搜尋" placeholder="搜尋" value={q} onChange={e => setQ(e.target.value)}/></div>
    <Table head={[...def.list.map(label), '']} rows={rows.map(r => [...def.list.map(k => show(r, k)), <span className="acts" key="a"><button onClick={() => setRow({...r, _old: 1})}>修改</button>
      {(t === 'Products' || t === 'Options') && <button onClick={() => setRecipe(r)}>製作組合</button>}{t === 'Items' && <button onClick={() => setAdj(r)}>報廢或盤點</button>}</span>])}/>
    {t === 'DiningTables' && <Codes d={d} load={load}/>}
    {row && <Sheet title={row._old ? '修改 ' + (row.name || row.note || '') : '新增'} onClose={() => setRow(null)} wide><form onSubmit={e => { e.preventDefault(); save(); }}><div className="form">{fields.map(f => <Field key={f[0]} label={f[1]}><Input f={f} locked={row._old} value={row[f[0]]} onChange={v => setRow({...row, [f[0]]: v})}/></Field>)}</div>
      <Err>{act.error}</Err><footer><button className="main" disabled={act.busy}>{act.busy ? '儲存中…' : '儲存'}</button></footer></form></Sheet>}
    {recipe && <Recipe o={recipe} type={t === 'Options' ? 'option' : 'product'} d={d} load={load} onClose={() => setRecipe(null)}/>}
    {adj && <Adjust it={adj} load={load} onClose={() => setAdj(null)}/>}</>;
}
function Recipe({o, type, d, load, onClose}) {
  const [rows, setRows] = useState(() => d.Recipes.filter(r => r.owner_type === type && r.owner_id === o.id)), act = useAction(), items = Object.fromEntries(d.Items.map(i => [i.id, i]));
  const set = (i, p) => setRows(rows.map((r, j) => (j === i ? {...r, ...p} : r))), cost = rows.reduce((s, r) => s + (items[r.item_id]?.avg_cost || 0) * r.qty * (1 + (r.loss_rate || 0) / 100), 0);
  return <Sheet title={o.name + ' 製作組合'} onClose={onClose} wide><p>售出一份時，會依下列用量扣庫存。</p>
    <div className="scroll"><table><thead><tr><th>庫存品項</th><th>用量</th><th>單位</th><th>適用</th><th>損耗 %</th><th/></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>
      <td><select aria-label="庫存品項" value={r.item_id} onChange={e => set(i, {item_id: e.target.value})}><option value="">請選擇</option>{d.Items.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
      <td><input aria-label="用量" className="n" inputMode="decimal" value={r.qty} onChange={e => set(i, {qty: e.target.value})}/></td><td>{items[r.item_id]?.unit}</td>
      <td><select aria-label="適用" value={r.apply} onChange={e => set(i, {apply: e.target.value})}><option value="both">都扣</option><option value="dine">內用</option><option value="takeout">外帶</option></select></td>
      <td><input aria-label="損耗" className="n" inputMode="decimal" value={r.loss_rate} onChange={e => set(i, {loss_rate: e.target.value})}/></td><td><button onClick={() => setRows(rows.filter((_, j) => j !== i))}>移除</button></td></tr>)}</tbody></table></div>
    <button onClick={() => setRows([...rows, {item_id: '', qty: 1, apply: 'both', loss_rate: 0}])}>加入品項</button><Err>{act.error}</Err>
    <footer><strong>每份成本約 {money(Math.round(cost * 10) / 10)}</strong><button className="main" disabled={act.busy} onClick={() => act.run(async () => { await call('saveRecipe', {owner_type: type, owner_id: o.id, rows}); await load(); onClose(); })}>儲存</button></footer></Sheet>;
}
function Adjust({it, load, onClose}) {
  const [type, setT] = useState('waste'), [qty, setQ] = useState(''), [reason, setR] = useState(''), act = useAction();
  return <Sheet title={it.name} onClose={onClose}><form onSubmit={e => { e.preventDefault(); act.run(async () => { await call('adjustStock', {item_id: it.id, type, qty, reason}); await load(); onClose(); }); }}>
    <p>目前庫存 {it.stock} {it.unit}</p><div className="seg"><button type="button" aria-pressed={type === 'waste'} onClick={() => setT('waste')}>報廢</button><button type="button" aria-pressed={type === 'count'} onClick={() => setT('count')}>盤點</button></div>
    <Field label={type === 'waste' ? '報廢數量' : '實際數量'}><input inputMode="decimal" required value={qty} onChange={e => setQ(e.target.value)}/></Field><Field label="原因"><input required value={reason} onChange={e => setR(e.target.value)}/></Field>
    <Err>{act.error}</Err><footer><button className="main" disabled={act.busy}>儲存</button></footer></form></Sheet>;
}
const PS = {paid: '已付款', unpaid: '未付款', monthly: '月結'}, blankLine = () => ({item_id: '', qty: 1, unit: '', factor: 1, unit_price: '', expiry: ''});
function Purchases({d, load}) {
  const [h, setH] = useState(null), [ls, setLs] = useState([]), act = useAction(), sup = opt(d, 'Suppliers'), items = Object.fromEntries(d.Items.map(i => [i.id, i])), set = (i, p) => setLs(ls.map((r, j) => (j === i ? {...r, ...p} : r)));
  return <><div className="row"><button className="main" disabled={!d.Suppliers.length} onClick={() => { setH({date: today(), supplier_id: '', pay_status: 'paid', doc_no: '', note: ''}); setLs([blankLine()]); }}>新增進貨單</button>{!d.Suppliers.length && <span>請先新增供應商。</span>}</div><Err>{!h && act.error}</Err>
    <Table right={[3]} head={['單號', '日期', '供應商', '金額', '付款', '單據', '備註', '']} rows={d.Purchases.map(p => [p.id, p.date, sup[p.supplier_id], money(p.total), PS[p.pay_status], p.doc_no, p.note, p.pay_status !== 'paid' && <button disabled={act.busy} onClick={() => act.run(async () => { await call('purchasePaid', {id: p.id}); await load(); })}>標記已付款</button>])}/>
    {h && <Sheet title="新增進貨單" onClose={() => setH(null)} wide><div className="form"><Field label="進貨日期"><input type="date" value={h.date} onChange={e => setH({...h, date: e.target.value})}/></Field>
      <Field label="供應商"><select value={h.supplier_id} onChange={e => setH({...h, supplier_id: e.target.value})}><option value="">請選擇</option>{Object.entries(sup).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field>
      <Field label="付款狀態"><select value={h.pay_status} onChange={e => setH({...h, pay_status: e.target.value})}>{Object.entries(PS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field><Field label="單據號碼"><input value={h.doc_no} onChange={e => setH({...h, doc_no: e.target.value})}/></Field><Field label="備註"><input value={h.note} onChange={e => setH({...h, note: e.target.value})}/></Field></div>
      {ls.map((l, i) => <fieldset key={i}><legend>品項 {i + 1}{ls.length > 1 && <button onClick={() => setLs(ls.filter((_, j) => j !== i))}>移除</button>}</legend><div className="form"><Field label="庫存品項"><select value={l.item_id} onChange={e => set(i, {item_id: e.target.value})}><option value="">請選擇</option>{d.Items.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="進貨數量"><input inputMode="decimal" value={l.qty} onChange={e => set(i, {qty: e.target.value})}/></Field><Field label="進貨單位"><input placeholder="例如箱" value={l.unit} onChange={e => set(i, {unit: e.target.value})}/></Field>
        <Field label={`每 1 ${l.unit || '單位'}等於多少${items[l.item_id]?.unit || '庫存單位'}`}><input inputMode="decimal" value={l.factor} onChange={e => set(i, {factor: e.target.value})}/></Field><Field label="單價"><input inputMode="decimal" value={l.unit_price} onChange={e => set(i, {unit_price: e.target.value})}/></Field><Field label="有效期限"><input type="date" value={l.expiry} onChange={e => set(i, {expiry: e.target.value})}/></Field></div></fieldset>)}
      <button onClick={() => setLs([...ls, blankLine()])}>加入品項</button><Err>{act.error}</Err><footer><strong>合計 {money(ls.reduce((s, l) => s + (l.qty * l.unit_price || 0), 0))}</strong><button className="main" disabled={act.busy} onClick={() => act.run(async () => { await call('addPurchase', {...h, lines: ls}); await load(); setH(null); })}>儲存進貨</button></footer></Sheet>}</>;
}
const MT = {purchase: '進貨', sale: '銷售扣除', waste: '報廢', count: '盤點調整', return: '取消退回'};
const Moves = ({d}) => { const n = opt(d, 'Items'); return <Table right={[3, 4]} head={['時間', '品項', '類型', '增減', '異動後', '單號', '原因', '經手人']} rows={d.StockMoves.map(m => [m.at, n[m.item_id], MT[m.type], m.qty, m.after, m.ref, m.reason, m.by])}/>; };

function Codes({d, load}) {
  const act = useAction(), [imgs, setImgs] = useState({}), base = location.origin + location.pathname + '?t=';
  const list = [...d.DiningTables.filter(t => t.code_active === 'Y').map(t => ({id: t.id, name: t.name + ' 桌', code: t.code})), {id: 'takeout', name: '外帶', code: d.Settings.find(s => s.id === 'takeout_code').value}];
  useEffect(() => { Promise.all(list.map(async t => [t.id, await QRCode.toDataURL(base + t.code, {width: 480, margin: 2})])).then(x => setImgs(Object.fromEntries(x))); }, [d]);
  return <section className="codes"><div className="row"><h2>QR Code</h2><button onClick={() => print()}>列印全部</button></div><Err>{act.error}</Err><div className="cards">{list.map(t => <article key={t.id} className="card qr"><h3>{t.name}</h3><img src={imgs[t.id]} alt={t.name + '的點餐 QR Code'}/><p>掃描點餐</p>
    <footer><a href={base + t.code} target="_blank" rel="noreferrer">開啟</a><a href={imgs[t.id]} download={t.name + '.png'}>下載</a><button disabled={act.busy} onClick={() => { if (confirm(`重新產生後，${t.name}的舊 QR Code 會失效。要繼續嗎？`)) act.run(async () => { await call('regenCode', {id: t.id}); await load(); }); }}>重新產生</button></footer></article>)}</div></section>;
}

const csvCell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
function download(name, rows) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], {type: 'text/csv'})); a.download = name + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
}
const sumRows = r => [['訂單數', r.orders], ['銷售總額', r.gross], ['折扣金額', r.discount], ['退款金額', r.refund], ['實收金額', r.net], ['平均客單價', r.avg], ['現金', r.cash], ['LINE Pay', r.linepay], ['內用', r.dine], ['外帶', r.takeout], ['食材成本', r.cost], ['毛利', r.net - r.cost]];
const Stats = ({r}) => <><div className="stats"><div className="hero"><span>實收金額</span><b>{money(r.net)}</b></div><div><span>訂單數</span><b>{r.orders}</b></div><div><span>平均客單價</span><b>{money(r.avg)}</b></div><div><span>毛利</span><b>{money(r.net - r.cost)}</b></div></div>
  <div className="cols"><Table right={[1]} head={['項目', '金額']} rows={sumRows(r).filter(x => !['訂單數', '平均客單價', '毛利'].includes(x[0])).map(x => [x[0], money(x[1])])}/><Table right={[1, 2]} head={['分類', '數量', '金額']} rows={r.categories.map(c => [c.name, c.qty, money(c.amount)])}/></div>
  <p className="hint">實收金額 = 銷售總額 − 折扣金額 − 退款金額。退款算在退款當天。毛利只有在製作組合與進價填好後才準確。</p></>;
const Prods = ({r}) => <><h2>商品銷售</h2><Table right={[2, 3]} head={['代號', '品名', '數量', '金額']} rows={r.products.map(p => [p.id, p.name, p.qty, money(p.amount)])}/><p className="hint">不含已全額退款的訂單，也未扣整單折扣。</p></>;
const Bars = ({rows}) => { const max = Math.max(1, ...rows.map(r => r[1])); return <div className="bars">{rows.map(([n, v]) => <div key={n}><span>{n}</span><i style={{width: Math.max(0, v) / max * 100 + '%'}}/><b>{money(v)}</b></div>)}</div>; };
function Day() {
  const [date, setDate] = useState(today()), [r, setR] = useState(null), [c, setC] = useState({opening: '', counted: '', note: ''}), act = useAction();
  const load = () => act.run(async () => { const x = await call('dayReport', {date}); setR(x); setC({opening: x.closing?.opening ?? '', counted: x.closing?.counted ?? '', note: x.closing?.note ?? ''}); });
  useEffect(() => { load(); }, [date]);
  return <><div className="row"><input type="date" aria-label="日期" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)}/><button onClick={load} disabled={act.busy}>重新整理</button>{r && <button onClick={() => download('日報表_' + r.date, [['營業日', r.date], ...sumRows(r), [], ['代號', '品名', '數量', '金額'], ...r.products.map(p => [p.id, p.name, p.qty, p.amount])])}>匯出 Excel 可開的 CSV</button>}</div>
    <Err>{act.error}</Err>{!r ? <p>讀取中…</p> : <><Stats r={r}/>{r.hours.length > 0 && <><h2>各時段實收</h2><Bars rows={r.hours.map(h => [h.hour + ' 時', h.amount])}/></>}<Prods r={r}/>
      <h2>現金盤點</h2><form className="card cash" onSubmit={e => { e.preventDefault(); act.run(async () => { await call('saveCash', {date: r.date, ...c}); setR(await call('dayReport', {date: r.date})); }); }}>
        <Field label="開店零用金"><input inputMode="numeric" required value={c.opening} onChange={e => setC({...c, opening: e.target.value})}/></Field><Field label="實點現金"><input inputMode="numeric" required value={c.counted} onChange={e => setC({...c, counted: e.target.value})}/></Field><Field label="備註"><input value={c.note} onChange={e => setC({...c, note: e.target.value})}/></Field><button className="main" disabled={act.busy}>儲存盤點</button>
        {r.closing && <p>應有現金 {money(r.closing.expected)}，差額 <b>{money(r.closing.diff)}</b>（{r.closing.by}，{r.closing.at}）</p>}</form></>}</>;
}
function Month() {
  const [month, setM] = useState(today().slice(0, 7)), [r, setR] = useState(null), act = useAction();
  useEffect(() => { act.run(async () => setR(await call('monthReport', {month}))); }, [month]);
  const diff = r && r.net - r.prev.net;
  return <><div className="row"><input type="month" aria-label="月份" value={month} onChange={e => /^\d{4}-\d{2}$/.test(e.target.value) && setM(e.target.value)}/>{r && <button onClick={() => download('月報表_' + r.month, [['月份', r.month], ...sumRows(r), [], ['日期', '訂單數', '實收', '現金', 'LINE Pay'], ...r.days.map(d => [d.date, d.orders, d.net, d.cash, d.linepay]), [], ['代號', '品名', '數量', '金額'], ...r.products.map(p => [p.id, p.name, p.qty, p.amount])])}>匯出 Excel 可開的 CSV</button>}</div>
    <Err>{act.error}</Err>{!r ? <p>讀取中…</p> : <><Stats r={r}/><p>上個月（{r.prev.month}）實收 {money(r.prev.net)}，本月{diff >= 0 ? '多' : '少'} {money(Math.abs(diff))}{r.prev.net > 0 && `（${Math.round(Math.abs(diff) / r.prev.net * 100)}%）`}。</p>
      <h2>每日銷售</h2><Table right={[1, 2, 3, 4]} head={['日期', '訂單數', '實收', '現金', 'LINE Pay']} rows={r.days.map(d => [d.date, d.orders, money(d.net), money(d.cash), money(d.linepay)])}/><Prods r={r}/></>}</>;
}
