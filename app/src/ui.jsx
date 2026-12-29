import {useEffect, useRef, useState} from 'react';
export const money = n => '$' + Number(n || 0).toLocaleString('zh-TW');
export const TYPE = {dine: '內用', takeout: '外帶'};
export const METHOD = {cash: '現金', linepay: 'LINE Pay'};
export const MAKE = {waiting: '待製作', making: '製作中', ready: '可取餐', served: '已送達'};
export const pad3 = n => String(n).padStart(3, '0');
export const hm = s => String(s || '').slice(11, 16);

export function Sheet({title, onClose, children, wide}) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} className={wide ? 'sheet wide' : 'sheet'} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === ref.current) onClose(); }}>
    <div className="sheet-in"><header><h2>{title}</h2><button className="x" aria-label="關閉" onClick={onClose}>✕</button></header>{children}</div>
  </dialog>;
}
/** 執行動作時停用按鈕並顯示錯誤，避免重複送出 */
export function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const run = async fn => {
    if (busy) return;
    setBusy(true); setError('');
    try { return await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return {busy, error, run, setError};
}
export const Err = ({children}) => (children ? <p className="err" role="alert">{children}</p> : null);
export const Field = ({label, children}) => <label className="field"><span>{label}</span>{children}</label>;
export function Qty({value, onChange, min = 1}) {
  return <span className="qty"><button type="button" aria-label="減少" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
    <b>{value}</b><button type="button" aria-label="增加" disabled={value >= 20} onClick={() => onChange(value + 1)}>＋</button></span>;
}
export const Lines = ({lines}) => <ul className="lines">{lines.map(l => <li key={l.id}>
  <b>{l.name}</b><span>×{l.qty}</span>{l.options.length > 0 && <em>＋{l.options.join('、')}</em>}{l.note && <em className="note">{l.note}</em>}</li>)}</ul>;
