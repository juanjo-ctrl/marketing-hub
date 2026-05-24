const fetch = require('node-fetch');

const APPS_SCRIPT = 'https://script.google.com/macros/s/AKfycbyROVUbwA6qFKGWai3RJZSBxuhE7CfgYPon0uRhDIkIcCZqiMXX0OZT1aSf43BKT1LVzQ/exec';

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const { sheet } = req.query;
      const r = await fetch(`${APPS_SCRIPT}?sheet=${sheet}`);
      const data = await r.json();
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const r = await fetch(APPS_SCRIPT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body),
      });
      const data = await r.json();
      return res.status(200).json(data);
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
