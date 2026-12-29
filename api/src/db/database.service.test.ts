import assert from 'node:assert/strict';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { createPool } from './database.service.js';

/** Message du protocole PostgreSQL : type, longueur, contenu. */
function message(type: string, body: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeInt32BE(body.length + 4);
  return Buffer.concat([Buffer.from(type), length, body]);
}

const READY = Buffer.concat([message('R', Buffer.alloc(4)), message('Z', Buffer.from('I'))]);
const SHUTDOWN = message(
  'E',
  Buffer.from('SFATAL\0C57P01\0Mterminating connection due to administrator command\0\0'),
);

test('base arrêtée : connexions inactive et en cours d’usage perdues sans arrêter l’API, puis rouvertes', async () => {
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.once('data', () => socket.write(READY));
    socket.on('error', () => undefined);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const lost: string[] = [];
  const pool = createPool(`postgres://u:p@127.0.0.1:${(server.address() as AddressInfo).port}/b`, (m) => lost.push(m));

  const inUse = await pool.connect();
  (await pool.connect()).release();
  assert.equal(pool.idleCount, 1);

  // Un événement « error » non écouté ferait échouer ce test.
  for (const socket of sockets) socket.end(SHUTDOWN);
  await sleep(100);
  assert.ok(lost.some((m) => m.includes('administrator command')));
  assert.equal(pool.idleCount, 0);
  inUse.release();
  assert.equal(pool.totalCount, 0);

  (await pool.connect()).release();
  assert.equal(pool.idleCount, 1);

  for (const socket of sockets) socket.destroy();
  await pool.end();
  server.close();
});
