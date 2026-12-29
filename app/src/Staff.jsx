import {Suspense, lazy, useEffect, useRef, useState} from 'react';
import {call, getSession, newReq, setSession, usePoll} from './api.js';
import {Err, Field, Lines, MAKE, METHOD, Sheet, TYPE, hm, money, pad3, useAction} from './ui.jsx';
import {Cart, Menu, Picker, cartTotal, toLines} from './Menu.jsx';
const Admin = lazy(() => import('./Admin.jsx'));

export default function Staff() {
  const [s, setS] = useState(getSession);
  useEffect(() => { document.title = '點餐管理'; const f = () => setS(null); addEventListener('pos-logout', f); return () => removeEventListener('pos-logout', f); }, []);
  return s ? <Shell user={s.user} onOut={() => { call('logout', {session: s.token}).catch(() => {}); setSession(null); setS(null); }}/> : <Login onIn={x => { setSession(x); setS(x); }}/>;
}
function Login({onIn}) {
  const [account, setA] = useState(''), [password, setP] = useState(''), act = useAction();
  return <main className="center"><form className="card login" onSubmit={e => { e.preventDefault(); act.run(async () => onIn(await call('login', {account, password}, {anon: true}))); }}>
    <h1>員工登入</h1><Field label="帳號"><input autoComplete="username" value={account} onChange={e => setA(e.target.value)} required/></Field>
    <Field label="密碼"><input type="password" autoComplete="current-password" value={password} onChange={e => setP(e.target.value)} required/></Field>
    <Err>{act.error}</Err><button className="main" disabled={act.busy}>{act.busy ? '登入中…' : '登入'}</button></form></main>;
}
const TABS = [['order', '點餐'], ['pay', '結帳'], ['kitchen', '出單'], ['tables', '餐桌'], ['admin', '後台']];
function Shell({user, onOut}) {
  const [tab, setTab] = useState(location.hash.split('/')[2] || 'order'), [board, setBoard] = useState(null), ver = useRef('');
  const [refresh, error] = usePoll(async () => { const b = await call('board', {ver: ver.current}); if (!b.same) { ver.current = b.ver; setBoard(b); } }, 5000);
  const [ticket, setTicket] = useState(null), [pw, setPw] = useState(false);
  const go = t => { setTab(t); history.replaceState(null, '', '#/staff/' + t); };
  useEffect(() => { if (ticket) { print(); setTicket(null); } }, [ticket]);
  const pending = board?.orders.filter(o => o.status === 'pending').length, p = {board, refresh, user};
  return <><div className="staff">
    <header className="bar"><nav>{TABS.filter(t => t[0] !== 'admin' || user.role === 'manager').map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{n}
      {k === 'pay' && pending > 0 && <b className="badge">{pending}</b>}{k === 'kitchen' && board?.queue.length > 0 && <b className="badge">{board.queue.length}</b>}</button>)}</nav>
      <span className="who"><button onClick={() => setPw(true)}>{user.name}</button><button onClick={onOut}>登出</button></span></header>
    <Err>{error}</Err>
    {!board ? <p className="center">讀取中…</p> : tab === 'pay' ? <Pay {...p}/> : tab === 'kitchen' ? <Kitchen {...p} onPrint={setTicket}/> : tab === 'tables' ? <Tables {...p}/>
      : tab === 'admin' && user.role === 'manager' ? <Suspense fallback={<p className="center">讀取中…</p>}><Admin user={user}/></Suspense> : <Counter {...p} done={() => go('pay')}/>}
    {pw && <Password onClose={() => setPw(false)}/>}
  </div>{ticket && <div className="ticket"><h1>{pad3(ticket.pickup_no)}</h1><h2>{TYPE[ticket.type]} {ticket.table}</h2><p>{ticket.paid_at}</p><Lines lines={ticket.lines}/>{ticket.note && <p>備註：{ticket.note}</p>}</div>}</>;
}
function Password({onClose}) {
  const [old, setOld] = useState(''), [password, setP] = useState(''), act = useAction();
  return <Sheet title="修改密碼" onClose={onClose}><form onSubmit={e => { e.preventDefault(); act.run(async () => { await call('changePassword', {old, password}); onClose(); }); }}>
    <Field label="目前的密碼"><input type="password" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} required/></Field>
    <Field label="新密碼（至少 8 個字）"><input type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setP(e.target.value)} required/></Field>
    <Err>{act.error}</Err><footer><button className="main" disabled={act.busy}>儲存</button></footer></form></Sheet>;
}

function Counter({board, refresh, done}) {
  const [menu, setMenu] = useState(null), [type, setType] = useState('dine'), [table, setTable] = useState(''), [cart, setC] = useState([]), [pick, setPick] = useState(null);
  const [customer, setCustomer] = useState(''), [phone, setPhone] = useState(''), [note, setNote] = useState(''), [taxId, setTax] = useState(''), [edit, setEdit] = useState(false);
  const act = useAction(), req = useRef('');
  const setCart = c => { req.current = ''; setC(c); };
  const load = async () => setMenu(await call('menu'));
  useEffect(() => { act.run(load); }, []);
  const submit = () => act.run(async () => {
    req.current = req.current || newReq();
    await call('createOrder', {req: req.current, type, table_id: type === 'dine' ? table : '', lines: toLines(cart), customer, phone, note, tax_id: taxId});
    setCart([]); await refresh(); done();
  });
  if (!menu) return <div className="center">{act.error ? <Err>{act.error}</Err> : <p>菜單載入中…</p>}</div>;
  return <div className="split">
    <div><div className="row"><button aria-pressed={edit} onClick={() => setEdit(!edit)}>{edit ? '完成售完設定' : '設定售完'}</button>{edit && <span>點一下餐點，切換售完或恢復販售。</span>}</div>
      <Menu menu={edit ? {...menu, products: menu.products.map(p => ({...p, soldout: false, service: 'both', tags: p.soldout ? '已售完' : ''}))} : menu} type={edit ? '' : type}
        onPick={p => (edit ? act.run(async () => { await call('setSoldout', {id: p.id, soldout: p.tags !== '已售完'}); await load(); }) : setPick(p))}/></div>
    <aside className="card side"><h2>目前訂單</h2>
      <div className="seg">{Object.entries(TYPE).map(([k, n]) => <button key={k} aria-pressed={type === k} onClick={() => setType(k)}>{n}</button>)}</div>
      {type === 'dine' && <Field label="桌號"><select value={table} onChange={e => setTable(e.target.value)}><option value="">不指定</option>{board.tables.filter(t => t.status !== 'disabled').map(t => <option key={t.id} value={t.id}>{t.name}{t.status === 'occupied' ? '（用餐中）' : ''}</option>)}</select></Field>}
      {cart.length ? <Cart cart={cart} setCart={setCart}/> : <p className="empty">點選餐點加入訂單。</p>}
      <details><summary>顧客資料與備註</summary><Field label="稱呼"><input value={customer} onChange={e => setCustomer(e.target.value)}/></Field><Field label="電話"><input inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)}/></Field>
        <Field label="統一編號"><input inputMode="numeric" maxLength={8} value={taxId} onChange={e => setTax(e.target.value)}/></Field><Field label="整單備註"><input value={note} onChange={e => setNote(e.target.value)}/></Field></details>
      <Err>{act.error}</Err><footer><strong>{money(cartTotal(cart))}</strong><button className="main" disabled={!cart.length || act.busy} onClick={submit}>{act.busy ? '處理中…' : '建立並結帳'}</button></footer></aside>
    {pick && <Picker product={pick} menu={menu} onClose={() => setPick(null)} onAdd={l => { setCart([...cart, l]); setPick(null); }}/>}
  </div>;
}

const Head = ({o}) => <header><b className="no">{pad3(o.pickup_no)}</b><span>{TYPE[o.type]}{o.table && ' ' + o.table}{o.customer && '，' + o.customer}</span><time>{hm(o.paid_at || o.created_at)}</time></header>;
function Pay({board, refresh, user}) {
  const [sel, setSel] = useState(null), [ref, setRef] = useState(null), [flash, setFlash] = useState('');
  const list = board.orders.filter(o => o.status === 'pending'), rest = board.orders.filter(o => o.status !== 'pending').slice().reverse();
  const act = useAction();
  return <div className="pad"><h2>等待付款</h2>{flash && <p className="tip" role="status">{flash}</p>}<Err>{act.error}</Err>
    {!list.length && <p className="empty">目前沒有等待付款的訂單。</p>}
    <div className="cards">{list.map(o => <article className="card" key={o.id}><Head o={o}/><Lines lines={o.lines}/>{o.note && <p className="note">{o.note}</p>}
      <footer><button disabled={act.busy} onClick={() => act.run(async () => { await call('cancel', {id: o.id}); await refresh(); })}>取消訂單</button><button className="main" onClick={() => setSel(o)}>收款 {money(o.total)}</button></footer></article>)}</div>
    <h2>今日已處理</h2><div className="scroll"><table><thead><tr><th>號碼</th><th>時間</th><th>類型</th><th>付款</th><th className="r">金額</th><th>狀態</th><th/></tr></thead><tbody>
      {rest.map(o => <tr key={o.id}><td>{pad3(o.pickup_no)}</td><td>{hm(o.paid_at || o.created_at)}</td><td>{TYPE[o.type]} {o.table}</td><td>{METHOD[o.pay?.method] || '未付款'}</td><td className="r">{money(o.total)}{o.pay?.refunded > 0 && <em>退 {money(o.pay.refunded)}</em>}</td>
        <td>{o.status === 'cancelled' ? '已取消' : MAKE[o.make_status]}</td><td>{user.role === 'manager' && o.status !== 'cancelled' && <button onClick={() => setRef(o)}>退款</button>}</td></tr>)}</tbody></table></div>
    {sel && <PaySheet o={sel} onClose={() => setSel(null)} onDone={async m => { setSel(null); setFlash(m); await refresh(); }}/>}
    {ref && <Refund o={ref} onClose={() => setRef(null)} onDone={async () => { setRef(null); await refresh(); }}/>}
  </div>;
}
function PaySheet({o, onClose, onDone}) {
  const [method, setM] = useState('cash'), [received, setR] = useState(''), [discount, setD] = useState(''), [txn, setT] = useState(''), act = useAction();
  const due = o.total - Number(discount || 0), got = received === '' ? due : Number(received);
  return <Sheet title={`${pad3(o.pickup_no)} 收款`} onClose={onClose}><form onSubmit={e => { e.preventDefault(); act.run(async () => {
    const r = await call('pay', {id: o.id, method, received: got, discount: Number(discount || 0), linepay_txn: txn});
    onDone(`${pad3(o.pickup_no)} 已收款${method === 'cash' ? `，找零 ${money(r.change)}` : ''}。`); }); }}>
    <div className="due"><span>應收</span><b>{money(due)}</b></div>
    <div className="seg">{Object.entries(METHOD).map(([k, n]) => <button type="button" key={k} aria-pressed={method === k} onClick={() => setM(k)}>{n}</button>)}</div>
    {method === 'cash' ? <><Field label="實收現金"><input inputMode="numeric" value={received} placeholder={String(due)} onChange={e => setR(e.target.value.replace(/\D/g, ''))}/></Field>
      <div className="seg quick">{[due, ...[100, 500, 1000].map(n => Math.ceil(due / n) * n)].filter((n, i, a) => n > 0 && a.indexOf(n) === i).map(n => <button type="button" key={n} onClick={() => setR(String(n))}>{money(n)}</button>)}</div>
      <div className="due small"><span>找零</span><b>{got >= due ? money(got - due) : '金額不足'}</b></div></>
      : <><p className="tip">請先在 LINE Pay 商家畫面確認已收到 {money(due)}，再按下確認。</p><Field label="交易編號（可不填）"><input value={txn} onChange={e => setT(e.target.value)}/></Field></>}
    <Field label="整單折扣金額"><input inputMode="numeric" value={discount} placeholder="0" onChange={e => setD(e.target.value.replace(/\D/g, ''))}/></Field>
    <Err>{act.error}</Err><footer><button className="main" disabled={act.busy || due < 0 || (method === 'cash' && got < due)}>{act.busy ? '處理中…' : '確認收款'}</button></footer></form></Sheet>;
}
function Refund({o, onClose, onDone}) {
  const left = o.pay.paid - o.pay.refunded, [amount, setA] = useState(String(left)), [reason, setR] = useState(''), act = useAction();
  return <Sheet title={`${pad3(o.pickup_no)} 退款`} onClose={onClose}><form onSubmit={e => { e.preventDefault(); act.run(async () => { await call('refund', {id: o.id, amount, reason}); await onDone(); }); }}>
    <p>可退 {money(left)}。全額退款會取消這張訂單。{o.pay.method === 'linepay' && 'LINE Pay 的款項要另外在商家後台退回。'}</p>
    <Field label="退款金額"><input inputMode="numeric" value={amount} onChange={e => setA(e.target.value.replace(/\D/g, ''))}/></Field><Field label="原因"><input value={reason} onChange={e => setR(e.target.value)} required/></Field>
    <Err>{act.error}</Err><footer><button className="main danger" disabled={act.busy}>確認退款</button></footer></form></Sheet>;
}

function Kitchen({board, refresh, onPrint}) {
  const act = useAction(), [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  const get = id => board.orders.find(o => o.id === id), ready = board.orders.filter(o => o.status === 'active' && o.make_status === 'ready');
  const mins = o => Math.max(0, Math.floor((now - Date.parse(o.queue_at.replace(' ', 'T') + '+08:00')) / 60000));
  const make = (o, status) => act.run(async () => { await call('setMake', {id: o.id, status}); await refresh(); });
  return <div className="pad"><Err>{act.error}</Err><h2>製作順序</h2>{!board.queue.length && <p className="empty">目前沒有待製作的訂單。</p>}
    <div className="cards">{board.queue.map((id, i) => { const o = get(id), m = mins(o); return <article key={id} className={`card k ${o.make_status} ${m >= 15 ? 'late' : ''}`}>
      <Head o={o}/><p className="wait">第 {i + 1} 張，已等 {m} 分鐘{o.priority > 0 && <mark className="hot">優先</mark>}</p><Lines lines={o.lines}/>{o.note && <p className="note">{o.note}</p>}
      <footer><button disabled={act.busy} onClick={() => act.run(async () => { await call('setPriority', {id, priority: !o.priority}); await refresh(); })}>{o.priority ? '取消優先' : '優先'}</button>
        <button onClick={() => { onPrint(o); call('markPrinted', {id}).catch(() => {}); }}>{o.printed_at ? '再列印' : '列印'}</button>
        {o.make_status === 'waiting' ? <button className="main" disabled={act.busy} onClick={() => make(o, 'making')}>開始製作</button> : <button className="main done" disabled={act.busy} onClick={() => make(o, 'ready')}>完成</button>}</footer></article>; })}</div>
    <h2>等待取餐</h2>{!ready.length && <p className="empty">目前沒有等待取餐的訂單。</p>}
    <div className="cards">{ready.map(o => <article key={o.id} className="card"><Head o={o}/><Lines lines={o.lines}/><footer><button disabled={act.busy} onClick={() => make(o, 'making')}>退回製作</button><button className="main" disabled={act.busy} onClick={() => make(o, 'served')}>{o.type === 'dine' ? '已送達' : '已取餐'}</button></footer></article>)}</div>
  </div>;
}

const TS = {empty: '空桌', occupied: '用餐中', cleaning: '待清理', disabled: '停用'};
function Tables({board, refresh}) {
  const act = useAction();
  return <div className="pad"><Err>{act.error}</Err><div className="cards tables">{board.tables.map(t => { const os = board.orders.filter(o => o.table_id === t.id && ['pending', 'active'].includes(o.status)); return <article key={t.id} className={'card t ' + t.status}>
    <header><b className="no">{t.name}</b><span>{t.area} {t.seats} 人</span></header><p>{TS[t.status]}{t.seated_at && `，${hm(t.seated_at)} 入座`}</p>
    {os.map(o => <p key={o.id}>{pad3(o.pickup_no)}：{o.status === 'pending' ? '待付款' : MAKE[o.make_status]} {money(o.total)}</p>)}
    <Field label="改變狀態"><select value={t.status} disabled={act.busy} onChange={e => act.run(async () => { await call('setTable', {id: t.id, status: e.target.value}); await refresh(); })}>{Object.entries(TS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field></article>; })}</div></div>;
}
