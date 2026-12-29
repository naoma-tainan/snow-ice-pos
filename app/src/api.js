// 前端唯一存取後端的地方。日後搬到 SQL Server 時，只需要替換這個檔案。
import {useCallback, useEffect, useRef, useState} from 'react';
const KEY = 'pos_session';
export const getSession = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const setSession = s => (s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY));
export const newReq = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

export async function call(action, args = {}, {anon = false} = {}) {
  if (!window.POS_API_URL) throw new Error('尚未設定後端網址，請先修改 config.js');
  let r;
  try {
    // text/plain 可避免瀏覽器先送出 Apps Script 不支援的預檢請求
    r = await fetch(window.POS_API_URL, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
      body: JSON.stringify({action, args, token: anon ? '' : getSession()?.token || ''})}).then(x => x.json());
  } catch { throw new Error('連線失敗，請確認網路後再試一次'); }
  if (r.auth) { setSession(null); window.dispatchEvent(new Event('pos-logout')); }
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

/** 定時更新；分頁在背景時暫停 */
export function usePoll(fn, ms) {
  const [error, setError] = useState(''), ref = useRef(fn);
  ref.current = fn;
  const run = useCallback(async () => { try { await ref.current(); setError(''); } catch (e) { setError(e.message); } }, []);
  useEffect(() => {
    let timer, live = true;
    const loop = async () => { if (!document.hidden) await run(); if (live) timer = setTimeout(loop, ms); };
    loop();
    const wake = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', wake);
    return () => { live = false; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); };
  }, [ms, run]);
  return [run, error];
}
