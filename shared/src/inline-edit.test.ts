// Instant envoyé par une Édition à la volée (ADR-0012, ADR-0013), le même pour
// le web et le mobile. Heures murales de Zurich indiquées en commentaire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inlineEditInstant } from './inline-edit.js';

test('l’heure saisie est placée sur la Journée de la valeur éditée', () => {
  // 2026-01-05, 09:00 → 10:00 (UTC+1) ; fin éditée à 11:30.
  const entry = { startedAt: '2026-01-05T08:00:00.000Z', endedAt: '2026-01-05T09:00:00.000Z' };
  assert.equal(inlineEditInstant(entry, 'endedAt', { hours: 11, minutes: 30 }), '2026-01-05T10:30:00.000Z');
});

test('autour de minuit, le début et la fin gardent chacun leur Journée', () => {
  // 2026-01-05 23:50 → 2026-01-06 00:05.
  const entry = { startedAt: '2026-01-05T22:50:00.000Z', endedAt: '2026-01-05T23:05:00.000Z' };
  // Fin éditée à 00:10 : le 6 janvier.
  assert.equal(inlineEditInstant(entry, 'endedAt', { hours: 0, minutes: 10 }), '2026-01-05T23:10:00.000Z');
  // Fin éditée à 23:55 : le 6 janvier aussi, donc après le début : le serveur ne coupe pas.
  assert.equal(inlineEditInstant(entry, 'endedAt', { hours: 23, minutes: 55 }), '2026-01-06T22:55:00.000Z');
  // Début édité à 23:40 : le 5 janvier.
  assert.equal(inlineEditInstant(entry, 'startedAt', { hours: 23, minutes: 40 }), '2026-01-05T22:40:00.000Z');
});

test('en heure d’été, l’heure saisie est lue en UTC+2', () => {
  // 2026-07-05, 10:00 → 11:00 ; début édité à 09:00.
  const entry = { startedAt: '2026-07-05T08:00:00.000Z', endedAt: '2026-07-05T09:00:00.000Z' };
  assert.equal(inlineEditInstant(entry, 'startedAt', { hours: 9, minutes: 0 }), '2026-07-05T07:00:00.000Z');
});
