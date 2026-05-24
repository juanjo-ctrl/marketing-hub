const API = '/api/sheets';

export async function getSheet(sheet) {
  const res = await fetch(`${API}?sheet=${sheet}`);
  const data = await res.json();
  return data.values || [];
}

export async function appendRow(sheet, data) {
  await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'append', sheet, data }),
  });
}

export async function updateRow(sheet, id, data) {
  await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'update', sheet, id, data }),
  });
}

export async function deleteRow(sheet, id) {
  await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'delete', sheet, id }),
  });
}

export function clientToRow(c) {
  return [c.id, c.name, c.sector, c.status, c.since, c.clientType, c
