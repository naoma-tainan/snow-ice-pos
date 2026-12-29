import {useState} from 'react';
import {Err, Field, Qty, Sheet, money} from './ui.jsx';

export const lineTotal = l => (l.price + l.options.reduce((s, o) => s + o.price, 0)) * l.qty;

export function Menu({menu, type, onPick, readOnly}) {
  const cats = menu.categories.filter(c => menu.products.some(p => p.category_id === c.id));
  const [cur, setCur] = useState('');
  const go = id => { setCur(id); document.getElementById('cat-' + id)?.scrollIntoView({behavior: 'smooth', block: 'start'}); };
  return <div className="menu">
    <nav className="cats" aria-label="餐點分類">{cats.map(c => <button key={c.id} className={(cur || cats[0].id) === c.id ? 'on' : ''} onClick={() => go(c.id)}>{c.name}</button>)}</nav>
    {cats.map(c => <section key={c.id} id={'cat-' + c.id}>
      <h2><i>✶</i>{c.name}{c.note && <small>{c.note}</small>}</h2>
      <div className="grid">{menu.products.filter(p => p.category_id === c.id).map(p => {
        const wrong = type && p.service !== 'both' && p.service !== type, off = p.soldout || wrong;
        return <button key={p.id} className="item" disabled={off || readOnly} onClick={() => onPick(p)}>
          {p.image && <img src={p.image} alt="" loading="lazy"/>}
          <span className="item-t"><strong>{p.name}</strong>
            <span className="desc">{p.contents}</span>
            <span className="tags">{p.tags && <mark className="hot">{p.tags}</mark>}{p.season && <mark>{p.season}</mark>}{p.service === 'dine' && <mark className="dine">僅限內用</mark>}</span>
            {p.allergens && <span className="desc">過敏原：{p.allergens}</span>}</span>
          <span className="price">{p.soldout ? '已售完' : wrong ? '不供應' : <>{p.price < p.list_price && <s>{money(p.list_price)}</s>}{money(p.price)}</>}</span>
        </button>;
      })}</div></section>)}
  </div>;
}

export function Picker({product, menu, onAdd, onClose}) {
  const groups = menu.groups.filter(g => product.groups.includes(g.id) && g.options.length);
  const [sel, setSel] = useState([]), [qty, setQty] = useState(1), [note, setNote] = useState(''), [err, setErr] = useState('');
  const options = groups.flatMap(g => g.options.filter(o => sel.includes(o.id)));
  const line = {product_id: product.id, name: product.name, price: product.price, options, qty, note};
  const toggle = (g, o) => {
    const mine = g.options.filter(x => sel.includes(x.id)).map(x => x.id);
    if (sel.includes(o.id)) return setSel(sel.filter(x => x !== o.id));
    if (g.max === 1) return setSel([...sel.filter(x => !mine.includes(x)), o.id]);
    if (g.max > 0 && mine.length >= g.max) return setErr(`${g.name}最多選 ${g.max} 項`);
    setErr(''); setSel([...sel, o.id]);
  };
  const add = () => {
    const miss = groups.find(g => g.required && !g.options.some(o => sel.includes(o.id)));
    if (miss) return setErr('請選擇' + miss.name);
    onAdd(line);
  };
  return <Sheet title={product.name} onClose={onClose}>
    <p className="desc">{product.contents}</p>
    {groups.map(g => <fieldset key={g.id}><legend>{g.name}<small>{g.required ? '必選' : '可不選'}{g.max > 0 && `，最多 ${g.max} 項`}</small></legend>
      <div className="opts">{g.options.map(o => <button type="button" key={o.id} aria-pressed={sel.includes(o.id)} onClick={() => toggle(g, o)}>{o.name}<span>＋{money(o.price)}</span></button>)}</div></fieldset>)}
    <Field label="備註"><input value={note} maxLength={60} placeholder="例如不要花生" onChange={e => setNote(e.target.value)}/></Field>
    <Err>{err}</Err>
    <footer><Qty value={qty} onChange={setQty}/><button className="main" onClick={add}>加入 {money(lineTotal(line))}</button></footer>
  </Sheet>;
}

export const Cart = ({cart, setCart}) => <ul className="cart">{cart.map((l, i) => <li key={i}>
  <div><b>{l.name}</b>{l.options.length > 0 && <em>＋{l.options.map(o => o.name).join('、')}</em>}{l.note && <em className="note">{l.note}</em>}</div>
  <Qty min={0} value={l.qty} onChange={q => setCart(q ? cart.map((x, j) => (j === i ? {...x, qty: q} : x)) : cart.filter((_, j) => j !== i))}/>
  <span className="price">{money(lineTotal(l))}</span></li>)}</ul>;
export const toLines = cart => cart.map(l => ({product_id: l.product_id, qty: l.qty, note: l.note, options: l.options.map(o => o.id)}));
export const cartTotal = cart => cart.reduce((s, l) => s + lineTotal(l), 0);
