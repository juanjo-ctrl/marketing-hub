const { google } = require("googleapis");

const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

const SHEETS = {
  clientes:  "Clientes",
  tareas:    "Tareas",
  usuarios:  "Usuarios",
  archivadas:"TareasArchivadas",
};

function getAuth() {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY);
  return new google.auth.GoogleAuth({
    credentials,
    scopes: SCOPES,
  });
}

async function getSheetsClient() {
  const auth = await getAuth();
  return google.sheets({ version: "v4", auth });
}

async function readSheet(sheets, sheetName) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
  });
  const rows = res.data.values || [];
  if (rows.length < 2) return [];
  const [headers, ...data] = rows;
  return data.map(row =>
    Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ""]))
  );
}

async function appendRow(sheets, sheetName, rowObj, headers) {
  const values = [headers.map(h => rowObj[h] ?? "")];
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
    valueInputOption: "RAW",
    requestBody: { values },
  });
}

async function writeAllRows(sheets, sheetName, headers, rows) {
  const values = [
    headers,
    ...rows.map(r => headers.map(h => r[h] ?? "")),
  ];
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
    valueInputOption: "RAW",
    requestBody: { values },
  });
}

const TASK_HEADERS = [
  "id", "userId", "title", "notes", "url",
  "status", "scheduleType", "scheduleValue",
  "completed", "completedAt", "archived",
];

const USUARIO_HEADERS = ["id", "name", "email", "role", "password"];

const CLIENTE_HEADERS = [
  "id", "nombre", "sector", "tipo", "descripcion", "notas", "driveUrl",
];

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const { resource, action } = req.query;

  try {
    const sheets = await getSheetsClient();

    if (resource === "tasks") {

      if (req.method === "GET" && action === "list") {
        const all = await readSheet(sheets, SHEETS.tareas);
        const { userId } = req.query;
        const filtered = userId ? all.filter(t => t.userId === userId) : all;
        const parsed = filtered.map(t => ({
          ...t,
          completed: t.completed === "true" || t.completed === true,
          archived:  t.archived  === "true" || t.archived  === true,
        }));
        return res.status(200).json(parsed);
      }

      if (req.method === "POST" && action === "create") {
        const task = req.body;
        if (!task.id)          task.id = `t${Date.now()}`;
        if (!task.status)      task.status = "red";
        if (!task.completed)   task.completed = false;
        if (!task.archived)    task.archived  = false;
        if (!task.completedAt) task.completedAt = "";
        await appendRow(sheets, SHEETS.tareas, task, TASK_HEADERS);
        return res.status(201).json({ ok: true, task });
      }

      if (req.method === "PUT" && action === "update") {
        const updated = req.body;
        const all = await readSheet(sheets, SHEETS.tareas);
        const newRows = all.map(t => t.id === updated.id ? { ...t, ...updated } : t);
        await writeAllRows(sheets, SHEETS.tareas, TASK_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }

      if (req.method === "DELETE" && action === "delete") {
        const { id } = req.query;
        const all = await readSheet(sheets, SHEETS.tareas);
        const newRows = all.filter(t => t.id !== id);
        await writeAllRows(sheets, SHEETS.tareas, TASK_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }

      if (req.method === "PUT" && action === "archive") {
        const { id } = req.query;
        const all = await readSheet(sheets, SHEETS.tareas);
        const task = all.find(t => t.id === id);
        if (!task) return res.status(404).json({ error: "Tarea no encontrada" });
        const newRows = all.map(t =>
          t.id === id ? { ...t, archived: true } : t
        );
        await writeAllRows(sheets, SHEETS.tareas, TASK_HEADERS, newRows);
        try {
          await appendRow(sheets, SHEETS.archivadas, { ...task, archived: true }, TASK_HEADERS);
        } catch (_) {}
        return res.status(200).json({ ok: true });
      }

      if (req.method === "PUT" && action === "restore") {
        const { id } = req.query;
        const all = await readSheet(sheets, SHEETS.tareas);
        const newRows = all.map(t =>
          t.id === id ? { ...t, archived: false, completed: false, status: "red", completedAt: "" } : t
        );
        await writeAllRows(sheets, SHEETS.tareas, TASK_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }
    }

    if (resource === "users") {

      if (req.method === "GET" && action === "list") {
        const users = await readSheet(sheets, SHEETS.usuarios);
        const safe = users.map(({ password, ...u }) => u);
        return res.status(200).json(safe);
      }

      if (req.method === "POST" && action === "create") {
        const user = req.body;
        if (!user.id)   user.id = `u${Date.now()}`;
        if (!user.role) user.role = "member";
        await appendRow(sheets, SHEETS.usuarios, user, USUARIO_HEADERS);
        return res.status(201).json({ ok: true });
      }

      if (req.method === "PUT" && action === "update") {
        const updated = req.body;
        const all = await readSheet(sheets, SHEETS.usuarios);
        const newRows = all.map(u => u.id === updated.id ? { ...u, ...updated } : u);
        await writeAllRows(sheets, SHEETS.usuarios, USUARIO_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }

      if (req.method === "DELETE" && action === "delete") {
        const { id } = req.query;
        const all = await readSheet(sheets, SHEETS.usuarios);
        const newRows = all.filter(u => u.id !== id);
        await writeAllRows(sheets, SHEETS.usuarios, USUARIO_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }

      if (req.method === "POST" && action === "login") {
        const { email, password } = req.body;
        const all = await readSheet(sheets, SHEETS.usuarios);
        const user = all.find(u => u.email === email && u.password === password);
        if (!user) return res.status(401).json({ error: "Credenciales incorrectas" });
        const { password: _, ...safe } = user;
        return res.status(200).json(safe);
      }
    }

    if (resource === "clients") {

      if (req.method === "GET" && action === "list") {
        const clients = await readSheet(sheets, SHEETS.clientes);
        return res.status(200).json(clients);
      }

      if (req.method === "POST" && action === "create") {
        const client = req.body;
        if (!client.id) client.id = `c${Date.now()}`;
        await appendRow(sheets, SHEETS.clientes, client, CLIENTE_HEADERS);
        return res.status(201).json({ ok: true });
      }

      if (req.method === "PUT" && action === "update") {
        const updated = req.body;
        const all = await readSheet(sheets, SHEETS.clientes);
        const newRows = all.map(c => c.id === updated.id ? { ...c, ...updated } : c);
        await writeAllRows(sheets, SHEETS.clientes, CLIENTE_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }

      if (req.method === "DELETE" && action === "delete") {
        const { id } = req.query;
        const all = await readSheet(sheets, SHEETS.clientes);
        const newRows = all.filter(c => c.id !== id);
        await writeAllRows(sheets, SHEETS.clientes, CLIENTE_HEADERS, newRows);
        return res.status(200).json({ ok: true });
      }
    }

    return res.status(400).json({ error: "Recurso o acción no reconocidos" });

  } catch (err) {
    console.error("[TaskHub API Error]", err);
    return res.status(500).json({ error: err.message });
  }
};
