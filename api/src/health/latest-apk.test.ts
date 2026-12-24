import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { latestApkFile, readLatestApkVersion } from './latest-apk.js';

test('Dernier APK publié : numéro lu dans version.txt, à chaque demande', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'apk-'));
  try {
    assert.equal(await readLatestApkVersion(dir), null);
    await writeFile(join(dir, 'version.txt'), '1.2.0\n');
    assert.equal(await readLatestApkVersion(dir), '1.2.0');
    await writeFile(join(dir, 'version.txt'), '1.3.0');
    assert.equal(await readLatestApkVersion(dir), '1.3.0');
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('aucun dossier apk/ : aucun APK publié', async () => {
  assert.equal(await readLatestApkVersion(undefined), null);
  assert.equal(await readLatestApkVersion(join(tmpdir(), 'dossier-absent-apk')), null);
  assert.equal(await latestApkFile(undefined), null);
  assert.equal(await latestApkFile(join(tmpdir(), 'dossier-absent-apk')), null);
});

test('APK à télécharger : mesuratemporis.apk du dossier, dès qu’il est déposé', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'apk-'));
  try {
    assert.equal(await latestApkFile(dir), null);
    await writeFile(join(dir, 'mesuratemporis.apk'), 'PK');
    assert.deepEqual(await latestApkFile(dir), { path: join(dir, 'mesuratemporis.apk'), size: 2 });
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('version.txt illisible (ici un dossier) : aucun APK publié, sans faire échouer /api/config', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'apk-'));
  try {
    await mkdir(join(dir, 'version.txt'));
    assert.equal(await readLatestApkVersion(dir), null);
  } finally {
    await rm(dir, { recursive: true });
  }
});
