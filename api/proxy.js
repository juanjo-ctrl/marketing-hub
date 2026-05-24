const https = require('https');

const APPS_SCRIPT = 'https://script.google.com/macros/s/AKfycbyvXWHdX-CbXFK3eul3mOyqeAVb9rrtI1Sh4retcFomAWwqP04Vke-l46PyBBcOp8zf/exec';
function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'node' } }, (res) => {
      let data = '';
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return httpsGet(res.headers.location).then(resolve).catch(reject);
      }
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

function httpsPost(url, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
        'User-Agent': 'node',
      },
    };
    const req = https.request(url, options, (res) => {
      let result = '';
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return httpsPost(res.headers.location, body).then(resolve).catch(reject);
      }
      res.on('data', chunk => result += chunk);
      res.on('end', () => resolve(result));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const { sheet } = req.query;
      const text = await httpsGet(`${APPS_SCRIPT}?sheet=${sheet}`);
      const data = JSON.parse(text);
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const text = await httpsPost(APPS_SCRIPT, req.body);
      const data = JSON.parse(text);
      return res.status(200).json(data);
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
