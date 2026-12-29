// 本機試用：node test/server.js，然後開啟終端機印出的網址
const http = require('http'), fs = require('fs'), path = require('path'), load = require('./mock');
const gs = load({}), root = path.join(__dirname, '../docs'), port = process.env.PORT || 8787;
const mime = {html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css'};
http.createServer((q, s) => {
  if (q.method === 'POST') { let b = ''; q.on('data', c => { b += c; }); q.on('end', () => { s.setHeader('Content-Type', 'application/json'); s.end(gs.ctx.doPost({postData: {contents: b}}).t); }); return; }
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/config.js') { s.setHeader('Content-Type', mime.js); return s.end("window.POS_API_URL='/api'"); }
  const f = path.join(root, p === '/' ? 'index.html' : p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader('Content-Type', mime[f.split('.').pop()] || 'application/octet-stream'); s.end(fs.readFileSync(f));
}).listen(port, '127.0.0.1', () => {
  const code = gs.sheets['餐桌'].d[2][4], take = gs.sheets['設定'].d.find(r => r[0] === 'takeout_code')[1];
  console.log(JSON.stringify({table: `http://127.0.0.1:${port}/?t=${code}`, takeout: `http://127.0.0.1:${port}/?t=${take}`, staff: `http://127.0.0.1:${port}/#/staff`, account: 'admin', password: gs.password}));
});
