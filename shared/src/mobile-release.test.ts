import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMobileVersion, parseApkVersion } from './mobile-release.js';

test('numéro du Dernier APK publié : X.Y.Z, sans le « v » (ADR-0031)', () => {
  assert.equal(parseApkVersion('1.2.0\n'), '1.2.0');
  assert.equal(parseApkVersion('  12.0.3  '), '12.0.3');
});

test('fichier vide ou numéro illisible : aucun APK publié', () => {
  assert.equal(parseApkVersion(''), null);
  assert.equal(parseApkVersion('v1.2.0'), null);
  assert.equal(parseApkVersion('local'), null);
  assert.equal(parseApkVersion('1.2'), null);
});

test('nouvelle version annoncée si le Dernier APK publié a un numéro plus élevé', () => {
  assert.equal(newMobileVersion({ installed: '1.1.0', latest: '1.2.0', online: true }), '1.2.0');
  assert.equal(newMobileVersion({ installed: '1.1.9', latest: '1.10.0', online: true }), '1.10.0');
  assert.equal(newMobileVersion({ installed: '1.9.0', latest: '2.0.0', online: true }), '2.0.0');
  assert.equal(newMobileVersion({ installed: '1.2.0', latest: '1.2.1', online: true }), '1.2.1');
});

test('même numéro, ou APK publié plus ancien : rien à annoncer', () => {
  assert.equal(newMobileVersion({ installed: '1.2.0', latest: '1.2.0', online: true }), null);
  assert.equal(newMobileVersion({ installed: '1.10.0', latest: '1.9.0', online: true }), null);
});

test('pas de comparaison sans réseau, en « version local », ni sans APK publié (ADR-0031)', () => {
  assert.equal(newMobileVersion({ installed: '1.1.0', latest: '1.2.0', online: false }), null);
  assert.equal(newMobileVersion({ installed: '1.1.0', latest: '1.2.0', online: null }), null);
  assert.equal(newMobileVersion({ installed: 'local', latest: '1.2.0', online: true }), null);
  assert.equal(newMobileVersion({ installed: '1.1.0', latest: null, online: true }), null);
});

test('serveur antérieur, sans le numéro du Dernier APK publié : rien à annoncer, sans erreur', () => {
  assert.equal(newMobileVersion({ installed: '1.1.0', latest: undefined, online: true }), null);
});
