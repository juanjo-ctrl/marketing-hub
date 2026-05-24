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
        await sheets.spreadsheets.values.append({
          spreadsheetId: SHEET_ID,
          range: sheet,
          valueInputOption: 'RAW',
          requestBody: { values: [data] },
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'update') {
        const r = await sheets.spreadsheets.values.get({
          spreadsheetId: SHEET_ID,
          range: sheet,
        });
        const rows = r.data.values || [];
        for (let i = 1; i < rows.length; i++) {
          if (rows[i][0] == id) {
            await sheets.spreadsheets.values.update({
              spreadsheetId: SHEET_ID,
              range: `${sheet}!A${i + 1}`,
              valueInputOption: 'RAW',
              requestBody: { values: [data] },
            });
            return res.status(200).json({ ok: true });
          }
        }
        return res.status(200).json({ ok: true });
      }

      if (action === 'delete') {
        const r = await sheets.spreadsheets.values.get({
          spreadsheetId: SHEET_ID,
          range: sheet,
        });
        const rows = r.data.values || [];
        for (let i = 1; i < rows.length; i++) {
          if (rows[i][0] == id) {
            const sheetMeta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
            const sheetObj = sheetMeta.data.sheets.find(s => s.properties.title === sheet);
            await sheets.spreadsheets.batchUpdate({
              spreadsheetId: SHEET_ID,
              requestBody: {
                requests: [{
                  deleteDimension: {
                    range: {
                      sheetId: sheetObj.properties.sheetId,
                      dimension: 'ROWS',
                      startIndex: i,
                      endIndex: i + 1,
                    }
                  }
                }]
              }
            });
            return res.status(200).json({ ok: true });
          }
        }
        return res.status(200).json({ ok: true });
      }
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
