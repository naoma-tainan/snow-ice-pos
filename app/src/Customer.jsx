import {useEffect, useRef, useState} from 'react';
import {call, newReq, usePoll} from './api.js';
import {Err, Field, Lines, Sheet, TYPE, money, pad3, useAction} from './ui.jsx';
import {Cart, Menu, Picker, cartTotal, toLines} from './Menu.jsx';

const code = new URLSearchParams(location.search).get('t') || '';
const SAVED = 'pos_order_' + code;

export default function Customer() {
  const [menu, setMenu] = useState(null), [pick, setPick] = useState(null), [cart, setCart] = useState([]), [open, setOpen] = useState(false);
  const [name, setName] = useState(''), [note, setNote] = useState(''), [req, setReq] = useState(() => localStorage.getItem(SAVED) || '');
  const act = useAction(), pending = useRef('');
  const load = () => act.run(async () => setMenu(await call('menu', {code}, {anon: true})));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (menu) document.title = menu.shop.name + ' 點餐'; }, [menu]);
  if (req) return <Status req={req} menu={menu} again={() => { localStorage.removeItem(SAVED); setReq(''); load(); }}/>;
  if (!menu) return <main className="center">{act.error ? <><Err>{act.error}</Err><button className="main" onClick={load}>再試一次</button></> : <p>菜單載入中…</p>}</main>;
  const {place, shop} = menu, change = c => { pending.current = ''; setCart(c); if (!c.length) setOpen(false); };
  const submit = () => act.run(async () => {
    pending.current = pending.current || newReq();       // 重試時沿用同一個編號，後端不會重複建立訂單
    await call('createOrder', {req: pending.current, code, lines: toLines(cart), customer: name, note}, {anon: true});
    localStorage.setItem(SAVED, pending.current); setReq(pending.current); pending.current = ''; setCart([]); setOpen(false); scrollTo(0, 0);
  });
  return <main className="customer">
    <header className="top"><h1>{shop.name}</h1>{place && <span className="place">{place.type === 'dine' ? place.name + ' 桌' : '外帶'}</span>}</header>
    {!place && <p className="tip">目前只能瀏覽菜單。要點餐，請掃描桌上或櫃台的 QR Code。</p>}
    {shop.paused && <p className="tip">目前暫停線上接單，請洽櫃台。</p>}
    <Menu menu={menu} type={place?.type} readOnly={!place || shop.paused} onPick={setPick}/>
    {shop.notice && <p className="notice">{shop.notice}</p>}
    {cart.length > 0 && <button className="cartbar" onClick={() => setOpen(true)}><span>{cart.reduce((s, l) => s + l.qty, 0)} 份</span><b>查看餐點</b><span>{money(cartTotal(cart))}</span></button>}
    {pick && <Picker product={pick} menu={menu} onClose={() => setPick(null)} onAdd={l => { change([...cart, l]); setPick(null); }}/>}
    {open && <Sheet title="確認餐點" onClose={() => setOpen(false)}>
      <Cart cart={cart} setCart={change}/>
      {place.type === 'takeout' && <Field label="怎麼稱呼你（可不填）"><input value={name} maxLength={20} onChange={e => setName(e.target.value)}/></Field>}
      <Field label="整單備註"><input value={note} maxLength={100} onChange={e => setNote(e.target.value)}/></Field>
      <Err>{act.error}</Err>
      <footer><strong>合計 {money(cartTotal(cart))}</strong><button className="main" disabled={act.busy} onClick={submit}>{act.busy ? '送出中…' : '送出訂單'}</button></footer>
    </Sheet>}
  </main>;
}

function Status({req, menu, again}) {
  const [o, setO] = useState(null), [, error] = usePoll(async () => setO(await call('orderStatus', {req}, {anon: true})), 12000);
  if (!o) return <main className="center"><p>訂單讀取中…</p><Err>{error}</Err>{error && <button onClick={again}>回到菜單</button>}</main>;
  const [title, text] = o.status === 'cancelled' ? ['訂單已取消', '如有疑問請洽櫃台。'] : o.status === 'pending' ? ['請到櫃台結帳', '結帳後就會開始製作。']
    : o.make_status === 'waiting' ? ['已收到付款', o.ahead > 0 ? `前面還有 ${o.ahead} 張訂單。` : '下一張就是你的餐點。'] : o.make_status === 'making' ? ['製作中', '餐點馬上就好。']
    : o.make_status === 'ready' ? ['餐點完成', o.type === 'takeout' ? '請到櫃台取餐。' : '馬上為你送餐，或請到櫃台取餐。'] : ['餐點已送達', '請慢用。'];
  const link = menu?.shop.linepay_url;
  return <main className="status">
    <p>取餐號碼</p><div className="bignum">{pad3(o.pickup_no)}</div>
    <h1 aria-live="polite">{title}</h1><p>{text}</p>
    {o.status === 'pending' && link && <div className="linepay"><a className="main" href={link} target="_blank" rel="noopener noreferrer">用 LINE Pay 付款 {money(o.total)}</a><p>付款後請把完成畫面給櫃台確認。</p></div>}
    <div className="card"><p>{TYPE[o.type]}{o.table && '，' + o.table + ' 桌'}</p><Lines lines={o.lines}/><p className="sum"><span>合計</span><b>{money(o.total)}</b></p></div>
    <Err>{error}</Err><button onClick={again}>再點一單</button>
  </main>;
}
