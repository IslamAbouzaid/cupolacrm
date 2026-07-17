const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'samsung_crm_secret_2024_islam_cupola';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'crm.db');

// ── Middleware ─────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500 }));

// ── Database setup ─────────────────────────────────────────────
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Agent',
  title TEXT,
  is_active INTEGER DEFAULT 1,
  joining_date TEXT DEFAULT (date('now')),
  last_login TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  requires_bp INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS statuses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  status_type TEXT DEFAULT 'Open',
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id TEXT UNIQUE NOT NULL,
  customer_name TEXT,
  mobile TEXT NOT NULL,
  email TEXT,
  bp_number TEXT,
  temp_order TEXT,
  channel_id INTEGER REFERENCES channels(id),
  assigned_agent_id INTEGER REFERENCES users(id),
  created_by_id INTEGER REFERENCES users(id),
  status_id INTEGER REFERENCES statuses(id),
  call_date TEXT DEFAULT (datetime('now')),
  follow_up_date TEXT,
  is_connected INTEGER DEFAULT 0,
  is_converted INTEGER DEFAULT 0,
  converted_order_id TEXT,
  sales_amount REAL DEFAULT 0,
  outcome TEXT,
  notes TEXT,
  is_duplicate_override INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  modified_at TEXT,
  modified_by_id INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS call_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER REFERENCES tickets(id),
  agent_id INTEGER REFERENCES users(id),
  attempt_date TEXT DEFAULT (datetime('now')),
  is_connected INTEGER DEFAULT 0,
  outcome TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action_type TEXT,
  object_name TEXT,
  detail TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS login_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  login_time TEXT DEFAULT (datetime('now')),
  logout_time TEXT
);

CREATE INDEX IF NOT EXISTS idx_tickets_mobile ON tickets(mobile);
CREATE INDEX IF NOT EXISTS idx_tickets_agent ON tickets(assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_tickets_date ON tickets(call_date);
CREATE INDEX IF NOT EXISTS idx_tickets_channel ON tickets(channel_id);
`);

// ── Seed data ──────────────────────────────────────────────────
function seedData() {
  const adminExists = db.prepare('SELECT id FROM users WHERE username=?').get('AMIND');
  if (!adminExists) {
    const hash = bcrypt.hashSync('Hannah@2026', 12);
    db.prepare(`INSERT INTO users (full_name, username, password_hash, role, title)
                VALUES (?, ?, ?, ?, ?)`).run(
      'Islam Abouzaid', 'AMIND', hash, 'Admin', 'System Administrator'
    );
    console.log('✓ Admin user created: AMIND / Hannah@2026');
  }

  const chCount = db.prepare('SELECT COUNT(*) as c FROM channels').get();
  if (chCount.c === 0) {
    const ins = db.prepare('INSERT INTO channels (name, requires_bp, sort_order) VALUES (?,?,?)');
    ins.run('Temp', 0, 1);
    ins.run('CRM', 1, 2);
    ins.run('Chat to Call', 0, 3);
    ins.run('Others', 0, 4);
  }

  const stCount = db.prepare('SELECT COUNT(*) as c FROM statuses').get();
  if (stCount.c === 0) {
    const ins = db.prepare('INSERT INTO statuses (name, status_type, sort_order) VALUES (?,?,?)');
    [['New','Open',1],['In Progress','Open',2],['Follow Up','Pending',3],
     ['Converted','Closed',4],['Not Interested','Closed',5],
     ['No Answer','Open',6],['Wrong Number','Closed',7],
     ['Callback Requested','Pending',8]].forEach(r => ins.run(...r));
  }
}
seedData();

// ── Auth middleware ────────────────────────────────────────────
function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'Admin') return res.status(403).json({ error: 'Admin only' });
  next();
}
function adminOrTL(req, res, next) {
  if (!['Admin','TeamLeader'].includes(req.user.role)) return res.status(403).json({ error: 'Access denied' });
  next();
}

function logAudit(userId, action, object, detail) {
  try {
    db.prepare('INSERT INTO audit_log (user_id,action_type,object_name,detail) VALUES (?,?,?,?)')
      .run(userId, action, object, detail);
  } catch {}
}

// ── Auth routes ────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

  const user = db.prepare('SELECT * FROM users WHERE username=? AND is_active=1').get(username.trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  db.prepare('UPDATE users SET last_login=datetime("now") WHERE id=?').run(user.id);
  const loginRec = db.prepare('INSERT INTO login_history (user_id) VALUES (?)').run(user.id);
  logAudit(user.id, 'LOGIN', 'auth', `User: ${user.username}`);

  const token = jwt.sign(
    { id: user.id, username: user.username, full_name: user.full_name, role: user.role },
    JWT_SECRET, { expiresIn: '12h' }
  );
  res.json({ token, user: { id: user.id, username: user.username, full_name: user.full_name, role: user.role, login_history_id: loginRec.lastInsertRowid } });
});

app.post('/api/auth/logout', auth, (req, res) => {
  const { login_history_id } = req.body;
  if (login_history_id) {
    db.prepare('UPDATE login_history SET logout_time=datetime("now") WHERE id=?').run(login_history_id);
  }
  logAudit(req.user.id, 'LOGOUT', 'auth', `User: ${req.user.username}`);
  res.json({ ok: true });
});

// ── User routes ────────────────────────────────────────────────
app.get('/api/users', auth, adminOrTL, (req, res) => {
  const users = db.prepare(`SELECT id,full_name,username,role,title,is_active,joining_date,last_login,created_at FROM users ORDER BY full_name`).all();
  res.json(users);
});

app.post('/api/users', auth, adminOnly, (req, res) => {
  const { full_name, username, password, role, title } = req.body;
  if (!full_name || !username || !password) return res.status(400).json({ error: 'Name, username and password required' });
  if (!['Admin','TeamLeader','Agent'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

  const exists = db.prepare('SELECT id FROM users WHERE username=?').get(username.trim());
  if (exists) return res.status(409).json({ error: 'Username already exists' });

  const hash = bcrypt.hashSync(password, 12);
  const r = db.prepare(`INSERT INTO users (full_name,username,password_hash,role,title) VALUES (?,?,?,?,?)`)
    .run(full_name, username.trim(), hash, role, title || '');
  logAudit(req.user.id, 'CREATE_USER', 'users', `Created: ${username}`);
  res.json({ id: r.lastInsertRowid, message: 'User created' });
});

app.put('/api/users/:id', auth, adminOnly, (req, res) => {
  const { full_name, username, role, title, is_active, password } = req.body;
  const userId = parseInt(req.params.id);

  const existing = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  // Check username uniqueness
  const dup = db.prepare('SELECT id FROM users WHERE username=? AND id!=?').get(username?.trim(), userId);
  if (dup) return res.status(409).json({ error: 'Username already taken' });

  if (password) {
    const hash = bcrypt.hashSync(password, 12);
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, userId);
  }

  db.prepare(`UPDATE users SET full_name=?,username=?,role=?,title=?,is_active=? WHERE id=?`)
    .run(full_name, username?.trim(), role, title || '', is_active ? 1 : 0, userId);

  logAudit(req.user.id, 'UPDATE_USER', 'users', `Updated: ${username}`);
  res.json({ message: 'User updated' });
});

app.delete('/api/users/:id', auth, adminOnly, (req, res) => {
  const userId = parseInt(req.params.id);
  if (userId === req.user.id) return res.status(400).json({ error: 'Cannot delete your own account' });
  const user = db.prepare('SELECT username FROM users WHERE id=?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  db.prepare('UPDATE users SET is_active=0 WHERE id=?').run(userId);
  logAudit(req.user.id, 'DEACTIVATE_USER', 'users', `Deactivated: ${user.username}`);
  res.json({ message: 'User deactivated' });
});

// ── Channel & Status routes ────────────────────────────────────
app.get('/api/channels', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM channels WHERE is_active=1 ORDER BY sort_order').all());
});
app.get('/api/statuses', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM statuses ORDER BY sort_order').all());
});

// ── Ticket routes ──────────────────────────────────────────────
function generateTicketId() {
  const max = db.prepare('SELECT MAX(id) as m FROM tickets').get()?.m || 0;
  const d = new Date();
  return `TKT${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(max+1).padStart(5,'0')}`;
}

function checkDuplicate(mobile, email, tempOrder, excludeId = null, windowDays = 3) {
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - windowDays);
  const cutoffStr = cutoff.toISOString();
  const matches = [];
  const ex = excludeId ? ' AND id!=?' : '';
  const exArgs = excludeId ? [excludeId] : [];

  if (mobile) {
    const c = db.prepare(`SELECT COUNT(*) as n FROM tickets WHERE mobile=? AND call_date>=?${ex}`).get(mobile, cutoffStr, ...exArgs);
    if (c.n > 0) matches.push(`Mobile ${mobile} (${c.n} record)`);
  }
  if (email) {
    const c = db.prepare(`SELECT COUNT(*) as n FROM tickets WHERE email=? AND call_date>=?${ex}`).get(email, cutoffStr, ...exArgs);
    if (c.n > 0) matches.push(`Email ${email} (${c.n} record)`);
  }
  if (tempOrder) {
    const c = db.prepare(`SELECT COUNT(*) as n FROM tickets WHERE temp_order=? AND call_date>=?${ex}`).get(tempOrder, cutoffStr, ...exArgs);
    if (c.n > 0) matches.push(`Temp Order ${tempOrder} (${c.n} record)`);
  }
  return matches;
}

app.get('/api/tickets', auth, (req, res) => {
  const { agent, channel, status, from, to, search, page = 1, limit = 50 } = req.query;
  let where = [];
  let args = [];

  // Agents only see their own
  if (req.user.role === 'Agent') {
    where.push('t.assigned_agent_id=?'); args.push(req.user.id);
  } else if (agent) {
    where.push('t.assigned_agent_id=?'); args.push(agent);
  }
  if (channel) { where.push('t.channel_id=?'); args.push(channel); }
  if (status) { where.push('t.status_id=?'); args.push(status); }
  if (from) { where.push('t.call_date>=?'); args.push(from); }
  if (to) { where.push("t.call_date<=?"); args.push(to + ' 23:59:59'); }
  if (search) {
    where.push('(t.mobile LIKE ? OR t.customer_name LIKE ? OR t.ticket_id LIKE ? OR t.email LIKE ? OR t.bp_number LIKE ?)');
    const s = `%${search}%`; args.push(s,s,s,s,s);
  }

  const whereStr = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const offset = (parseInt(page)-1) * parseInt(limit);

  const total = db.prepare(`SELECT COUNT(*) as n FROM tickets t ${whereStr}`).get(...args)?.n || 0;
  const rows = db.prepare(`
    SELECT t.*, u.full_name as agent_name, c.name as channel_name, s.name as status_name,
           cb.full_name as created_by_name
    FROM tickets t
    LEFT JOIN users u ON t.assigned_agent_id=u.id
    LEFT JOIN channels c ON t.channel_id=c.id
    LEFT JOIN statuses s ON t.status_id=s.id
    LEFT JOIN users cb ON t.created_by_id=cb.id
    ${whereStr}
    ORDER BY t.call_date DESC LIMIT ? OFFSET ?`).all(...args, parseInt(limit), offset);

  res.json({ tickets: rows, total, page: parseInt(page), pages: Math.ceil(total/parseInt(limit)) });
});

app.get('/api/tickets/:id', auth, (req, res) => {
  const t = db.prepare(`SELECT t.*, u.full_name as agent_name, c.name as channel_name, s.name as status_name
    FROM tickets t LEFT JOIN users u ON t.assigned_agent_id=u.id
    LEFT JOIN channels c ON t.channel_id=c.id LEFT JOIN statuses s ON t.status_id=s.id
    WHERE t.id=?`).get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Ticket not found' });
  if (req.user.role === 'Agent' && t.assigned_agent_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });
  const attempts = db.prepare(`SELECT ca.*, u.full_name as agent_name FROM call_attempts ca LEFT JOIN users u ON ca.agent_id=u.id WHERE ca.ticket_id=? ORDER BY ca.attempt_date DESC`).all(t.id);
  res.json({ ...t, attempts });
});

app.post('/api/tickets/check-duplicate', auth, (req, res) => {
  const { mobile, email, temp_order, exclude_id } = req.body;
  const matches = checkDuplicate(mobile, email, temp_order, exclude_id);
  res.json({ is_duplicate: matches.length > 0, matches });
});

app.post('/api/tickets', auth, (req, res) => {
  const { customer_name, mobile, email, bp_number, temp_order, channel_id, assigned_agent_id,
          status_id, call_date, follow_up_date, is_connected, is_converted,
          converted_order_id, sales_amount, outcome, notes, override_duplicate } = req.body;

  if (!mobile) return res.status(400).json({ error: 'Mobile is required' });
  if (!channel_id) return res.status(400).json({ error: 'Channel is required' });

  // Check BP required for CRM
  const ch = db.prepare('SELECT * FROM channels WHERE id=?').get(channel_id);
  if (ch?.requires_bp && !bp_number) return res.status(400).json({ error: 'BP Number required for CRM channel' });

  // Duplicate check
  const dupes = checkDuplicate(mobile, email, temp_order);
  if (dupes.length > 0 && !override_duplicate) {
    if (req.user.role === 'Agent') {
      logAudit(req.user.id, 'DUPLICATE_BLOCKED', 'tickets', `Mobile:${mobile}`);
      return res.status(409).json({ error: 'Duplicate detected', matches: dupes, can_override: false });
    }
    return res.status(409).json({ error: 'Duplicate detected', matches: dupes, can_override: true });
  }

  const ticketId = generateTicketId();
  const agentId = assigned_agent_id || req.user.id;
  const statusId = status_id || db.prepare("SELECT id FROM statuses WHERE name='New'").get()?.id;

  const r = db.prepare(`INSERT INTO tickets (ticket_id,customer_name,mobile,email,bp_number,temp_order,
    channel_id,assigned_agent_id,created_by_id,status_id,call_date,follow_up_date,
    is_connected,is_converted,converted_order_id,sales_amount,outcome,notes,is_duplicate_override)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    ticketId, customer_name||'', mobile, email||'', bp_number||'', temp_order||'',
    channel_id, agentId, req.user.id, statusId,
    call_date || new Date().toISOString(),
    follow_up_date||null, is_connected?1:0, is_converted?1:0,
    converted_order_id||'', sales_amount||0, outcome||'', notes||'',
    override_duplicate?1:0
  );

  if (override_duplicate) logAudit(req.user.id, 'DUPLICATE_OVERRIDE', 'tickets', `TID:${ticketId} Mobile:${mobile}`);
  logAudit(req.user.id, 'CREATE_TICKET', 'tickets', `TicketID:${ticketId}`);
  res.json({ id: r.lastInsertRowid, ticket_id: ticketId, message: 'Ticket created' });
});

app.put('/api/tickets/:id', auth, (req, res) => {
  const ticket = db.prepare('SELECT * FROM tickets WHERE id=?').get(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'Agent' && ticket.assigned_agent_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });

  const { customer_name, mobile, email, bp_number, temp_order, channel_id, assigned_agent_id,
          status_id, follow_up_date, is_connected, is_converted, converted_order_id,
          sales_amount, outcome, notes } = req.body;

  db.prepare(`UPDATE tickets SET customer_name=?,mobile=?,email=?,bp_number=?,temp_order=?,
    channel_id=?,assigned_agent_id=?,status_id=?,follow_up_date=?,is_connected=?,
    is_converted=?,converted_order_id=?,sales_amount=?,outcome=?,notes=?,
    modified_at=datetime('now'),modified_by_id=? WHERE id=?`).run(
    customer_name, mobile, email||'', bp_number||'', temp_order||'',
    channel_id, assigned_agent_id||ticket.assigned_agent_id, status_id,
    follow_up_date||null, is_connected?1:0, is_converted?1:0,
    converted_order_id||'', sales_amount||0, outcome||'', notes||'',
    req.user.id, parseInt(req.params.id)
  );
  logAudit(req.user.id, 'UPDATE_TICKET', 'tickets', `TicketID:${ticket.ticket_id}`);
  res.json({ message: 'Ticket updated' });
});

app.post('/api/tickets/:id/attempts', auth, (req, res) => {
  const { is_connected, outcome, notes } = req.body;
  db.prepare('INSERT INTO call_attempts (ticket_id,agent_id,is_connected,outcome,notes) VALUES (?,?,?,?,?)')
    .run(parseInt(req.params.id), req.user.id, is_connected?1:0, outcome||'', notes||'');
  res.json({ message: 'Attempt logged' });
});

// ── Dashboard / KPI routes ─────────────────────────────────────
app.get('/api/dashboard/kpis', auth, (req, res) => {
  const { from, to, agent_id } = req.query;
  let where = [];
  let args = [];

  if (req.user.role === 'Agent') { where.push('assigned_agent_id=?'); args.push(req.user.id); }
  else if (agent_id) { where.push('assigned_agent_id=?'); args.push(agent_id); }
  if (from) { where.push('call_date>=?'); args.push(from); }
  if (to) { where.push('call_date<=?'); args.push(to + ' 23:59:59'); }

  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const kpis = db.prepare(`SELECT
    COUNT(*) as total,
    SUM(is_connected) as connected,
    SUM(CASE WHEN is_connected=0 THEN 1 ELSE 0 END) as not_connected,
    SUM(is_converted) as converted,
    ROUND(CAST(SUM(is_converted) AS REAL)/MAX(COUNT(*),1)*100,1) as conv_rate,
    COALESCE(SUM(CASE WHEN is_converted=1 THEN sales_amount ELSE 0 END),0) as total_sales
    FROM tickets ${w}`).get(...args);

  const followUp = db.prepare(`SELECT COUNT(*) as n FROM tickets WHERE date(follow_up_date)=date('now')${req.user.role==='Agent'?' AND assigned_agent_id='+req.user.id:''}`).get()?.n || 0;
  const dupeAttempts = db.prepare(`SELECT COUNT(*) as n FROM audit_log WHERE action_type='DUPLICATE_BLOCKED' AND date(created_at)=date('now')`).get()?.n || 0;

  res.json({ ...kpis, follow_up_due: followUp, duplicate_attempts_today: dupeAttempts });
});

app.get('/api/dashboard/agent-performance', auth, adminOrTL, (req, res) => {
  const { from, to } = req.query;
  let where = ['u.role="Agent"', 'u.is_active=1'];
  let args = [];
  if (from) { where.push('(t.call_date>=? OR t.call_date IS NULL)'); args.push(from); }
  if (to) { where.push('(t.call_date<=? OR t.call_date IS NULL)'); args.push(to+' 23:59:59'); }

  const rows = db.prepare(`SELECT u.id, u.full_name,
    COUNT(t.id) as total, SUM(t.is_connected) as connected,
    SUM(t.is_converted) as converted,
    ROUND(CAST(SUM(t.is_converted) AS REAL)/MAX(COUNT(t.id),1)*100,1) as conv_rate,
    COALESCE(SUM(CASE WHEN t.is_converted=1 THEN t.sales_amount ELSE 0 END),0) as sales
    FROM users u LEFT JOIN tickets t ON t.assigned_agent_id=u.id
    WHERE ${where.join(' AND ')}
    GROUP BY u.id ORDER BY sales DESC`).all(...args);
  res.json(rows);
});

app.get('/api/dashboard/channel-performance', auth, adminOrTL, (req, res) => {
  const { from, to } = req.query;
  let where = []; let args = [];
  if (from) { where.push('t.call_date>=?'); args.push(from); }
  if (to) { where.push('t.call_date<=?'); args.push(to+' 23:59:59'); }
  const w = where.length ? 'AND '+where.join(' AND ') : '';
  const rows = db.prepare(`SELECT c.name, COUNT(t.id) as total,
    SUM(t.is_converted) as converted,
    COALESCE(SUM(CASE WHEN t.is_converted=1 THEN t.sales_amount ELSE 0 END),0) as revenue
    FROM channels c LEFT JOIN tickets t ON t.channel_id=c.id ${w}
    GROUP BY c.id ORDER BY c.sort_order`).all(...args);
  res.json(rows);
});

app.get('/api/dashboard/follow-ups', auth, (req, res) => {
  const agentFilter = req.user.role==='Agent' ? `AND t.assigned_agent_id=${req.user.id}` : '';
  const rows = db.prepare(`SELECT t.*, u.full_name as agent_name, s.name as status_name
    FROM tickets t LEFT JOIN users u ON t.assigned_agent_id=u.id
    LEFT JOIN statuses s ON t.status_id=s.id
    WHERE date(t.follow_up_date)=date('now') ${agentFilter}
    ORDER BY t.follow_up_date`).all();
  res.json(rows);
});

// ── Reports ────────────────────────────────────────────────────
app.get('/api/reports/daily-summary', auth, adminOrTL, (req, res) => {
  const { from, to } = req.query;
  let where = []; let args = [];
  if (from) { where.push('t.call_date>=?'); args.push(from); }
  if (to) { where.push('t.call_date<=?'); args.push(to+' 23:59:59'); }
  const w = where.length ? 'WHERE '+where.join(' AND ') : '';
  const rows = db.prepare(`SELECT date(t.call_date) as day, u.full_name as agent,
    c.name as channel, COUNT(t.id) as total, SUM(t.is_connected) as connected,
    SUM(t.is_converted) as converted,
    COALESCE(SUM(CASE WHEN t.is_converted=1 THEN t.sales_amount ELSE 0 END),0) as revenue
    FROM tickets t LEFT JOIN users u ON t.assigned_agent_id=u.id
    LEFT JOIN channels c ON t.channel_id=c.id ${w}
    GROUP BY date(t.call_date), u.id ORDER BY day DESC, revenue DESC`).all(...args);
  res.json(rows);
});

app.get('/api/reports/audit-log', auth, adminOnly, (req, res) => {
  const rows = db.prepare(`SELECT a.*, u.full_name, u.username, u.role FROM audit_log a
    LEFT JOIN users u ON a.user_id=u.id ORDER BY a.created_at DESC LIMIT 500`).all();
  res.json(rows);
});

// ── Serve frontend ─────────────────────────────────────────────
const frontendPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(frontendPath)) {
  app.use(express.static(frontendPath));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(frontendPath, 'index.html'));
    }
  });
}

app.listen(PORT, () => console.log(`Samsung CRM running on port ${PORT}`));
module.exports = app;
