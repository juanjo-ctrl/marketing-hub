const { google } = require('googleapis');

const SHEET_ID = process.env.GOOGLE_SPREADSHEET_ID;

async function getAuth() {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_CLIENT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      private_key_id: process.env.GOOGLE_PRIVATE_KEY_ID,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return auth;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const auth = await getAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    if (req.method === 'GET') {
      const { sheet } = req.query;
      const r = await sheets.spreadsheets.values.get({
        spreadsheetId: SHEET_ID,
        range: sheet,
      });
      return res.status(200).json({ values: r.data.values || [] });
    }

    if (req.method === 'POST') {
      const { action, sheet, data, id } = req.body;

      if (action === 'append') {
        await sheets.spreadsheets.values.append(
