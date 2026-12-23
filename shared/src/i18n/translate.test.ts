import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickLanguage, translate } from './translate.js';

test('un texte est donné dans la langue demandée', () => {
  assert.equal(translate('fr', 'NAV_MES_PROJETS'), 'Mes projets');
  assert.equal(translate('de', 'NAV_MES_PROJETS'), 'Meine Projekte');
});

test('chaque {nom} est remplacé par son paramètre', () => {
  assert.equal(translate('it', 'VERSION_INSTALLEE', { numero: '1.2.0' }), 'versione 1.2.0');
  assert.equal(translate('fr', 'VERSION_INSTALLEE', { numero: 'local' }), 'version local');
});

test('les messages des codes d’erreur sont traduits comme les autres textes', () => {
  assert.equal(translate('en', 'ACTIVITE_INTROUVABLE'), 'Activity not found');
});

test('une clé inconnue est rendue telle quelle', () => {
  assert.equal(translate('en', 'CLE_INCONNUE'), 'CLE_INCONNUE');
});

test('la langue du téléphone est retenue si elle est proposée, sans tenir compte du pays', () => {
  assert.equal(pickLanguage('de-CH'), 'de');
  assert.equal(pickLanguage('IT'), 'it');
  assert.equal(pickLanguage('en_GB'), 'en');
});

test('une langue non proposée, absente ou vide donne le français', () => {
  assert.equal(pickLanguage('es-ES'), 'fr');
  assert.equal(pickLanguage(undefined), 'fr');
  assert.equal(pickLanguage(''), 'fr');
});
