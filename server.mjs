import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';

const derive = promisify(scrypt);
const db = new DatabaseSync(process.env.SOL_DB || new URL('./sol.sqlite', import.meta.url).pathname);
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash BLOB NOT NULL,
 notes TEXT, version INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, uid INTEGER NOT NULL, expires INTEGER NOT NULL);`);
const page = readFileSync(new URL('./SOL_Knowledge_Graph.html', import.meta.url), 'utf8');
const digest = value => createHash('sha256').update(value).digest('hex');
const port = Number(process.env.PORT || 8765);
const fail = (status, message) => Object.assign(new Error(message), {status});
http.createServer(async (req, res) => {
  const json = (status, value) => {
    res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(value));
  };
  try {
    if (req.headers.host !== '127.0.0.1:'+port && req.headers.host !== 'localhost:'+port)
      throw fail(403,'Недопустимый адрес.');
    if (req.method === 'GET' && ['/', '/SOL_Knowledge_Graph.html'].includes(req.url)) {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      return res.end(page);
    }
    const token = digest(/(?:^|; *)sol_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1] || '');
    const user = db.prepare('SELECT users.* FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?').get(token, Date.now());
    if (req.method === 'GET' && req.url === '/api/me')
      return json(200, user ? {id:user.id, login:user.login, notes:JSON.parse(user.notes), version:user.version} : null);
    if(req.method !== 'POST' || req.headers.origin !== 'http://'+req.headers.host || req.headers['content-type'] !== 'application/json')
      throw fail(403,'Запрос отклонён.');
    const chunks=[]; let bytes=0;
    for await (const chunk of req) {
      bytes+=chunk.length;
      if(bytes>8*1024*1024)throw fail(413,'Превышен размер хранилища.');
      chunks.push(chunk);
    }
    let data;
    try { data=JSON.parse(Buffer.concat(chunks).toString()); } catch {throw fail(400,'Некорректные данные.');}
    if (req.url === '/api/register' || req.url === '/api/login') {
      const login=String(data.login||'').trim().toLowerCase(), password=data.password;
      if(!login || login.length>100 || typeof password!=='string' || password.length<8 || password.length>256)
        throw fail(400,'Укажите логин и пароль длиной от 8 до 256 символов.');
      let account=db.prepare('SELECT * FROM users WHERE login=?').get(login);
      const register=req.url==='/api/register';
      const salt=register ? randomBytes(16).toString('hex') : account?.salt || 'unknown';
      const hash=await derive(password,salt,64);
      if(register){
        const result=db.prepare('INSERT OR IGNORE INTO users(login,salt,hash) VALUES(?,?,?)').run(login,salt,hash);
        if(!result.changes)throw fail(409,'Логин занят.');
        account={id:result.lastInsertRowid};
      }else if(!account || !timingSafeEqual(hash,account.hash))throw fail(401,'Проверьте логин и пароль.');
      const secret=randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),token);
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(secret),account.id,Date.now()+604800000);
      res.setHeader('Set-Cookie','sol_session='+secret+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800');
      return json(200,{});
    }
    if(!user || user.id!==data.id)throw fail(401,'Сессия изменилась. Войдите снова.');
    if(req.url==='/api/logout'){
      db.prepare('DELETE FROM sessions WHERE token=?').run(token);
      res.setHeader('Set-Cookie','sol_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
      return json(200,{});
    }
    if(req.url==='/api/notes'){
      if(!Array.isArray(data.notes)||!data.notes.length||!data.notes.every(n=>n&&typeof n.title==='string'&&typeof n.body==='string'&&typeof n.project==='string'&&['number','string'].includes(typeof n.id)))
        throw fail(400,'Некорректный формат заметок.');
      const saved=db.prepare('UPDATE users SET notes=?,version=version+1 WHERE id=? AND version=?').run(JSON.stringify(data.notes),user.id,data.version);
      if(!saved.changes)throw fail(409,'Другая вкладка уже сохранила изменения. Скопируйте свой текст и обновите страницу.');
      return json(200,{version:data.version+1});
    }
    throw fail(404,'Адрес не найден.');
  } catch(e){json(e.status||500,{error:e.status?e.message:'Ошибка сервера.'});}
}).listen(port,'127.0.0.1',()=>console.log('SOL: http://127.0.0.1:'+port));
