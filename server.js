const http = require('http');
const fs = require('fs');
const path = require('path');
const { analyze, validate } = require('./score');

const DB = path.join(__dirname, 'history.json');
const PAGE = path.join(__dirname, 'public', 'index.html');
const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return []; } };
const send = (res, code, data, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
};

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') return send(res, 200, fs.readFileSync(PAGE), 'text/html');
  if (req.method === 'GET' && req.url === '/api/history') return send(res, 200, load());
  if (req.method === 'POST' && req.url === '/api/analyze') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 10000) req.destroy(); });
    req.on('end', () => {
      try {
        const input = JSON.parse(body);
        const result = analyze(validate(input));
        if (input.save === true) {
          const history = [...load(), { date: new Date().toISOString(), score: result.score }].slice(-10);
          fs.writeFileSync(DB, JSON.stringify(history));
        }
        send(res, 200, result);
      } catch (e) { send(res, 400, { error: e.message }); }
    });
    return;
  }
  send(res, 404, { error: 'Not found' });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`CreditCoach running at http://localhost:${PORT}`));
