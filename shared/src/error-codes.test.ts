import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ERROR_CODES, errorBody, isErrorCode, readRefusal } from './error-codes.js';

test('le catalogue des Codes d’erreur est celui de la spécification #11, plus les refus de format du #24, de décision du #32 de Fournisseur de connexion du #35 et de mot de passe temporaire (ADR-0032)', () => {
  assert.deepEqual([...ERROR_CODES].sort(), [
    'ACCES_REFUSE',
    'ACTIVITE_INTROUVABLE',
    'ACTIVITE_NOM_DUPLIQUE',
    'AUCUN_ADMINISTRATEUR_CONNECTABLE',
    'AUCUN_CHRONO_ACTIF',
    'DEMANDE_ACCES_DEJA_REFUSEE',
    'DEMANDE_ACCES_INTROUVABLE',
    'DEMANDE_ACCES_NON_REFUSEE',
    'EMAIL_EXISTANT',
    'EMAIL_INVALIDE',
    'EMAIL_REQUIS',
    'ERREUR_INTERNE',
    'FOURNISSEUR_INTROUVABLE',
    'FOURNISSEUR_NON_CONFIGURE',
    'IMPUTATION_CHAMPS_REQUIS',
    'IMPUTATION_FIN_AVANT_DEBUT',
    'IMPUTATION_INTROUVABLE',
    'LOGIN_EXISTANT',
    'LOGIN_INVALIDE',
    'LOGIN_REQUIS',
    'MOT_DE_PASSE_TEMPORAIRE_INVALIDE',
    'NOM_INVALIDE',
    'NOM_REQUIS',
    'PLAGE_DATES_REQUISE',
    'PROJET_INTROUVABLE',
    'UTILISATEUR_ACTION_SUR_SOI_INTERDITE',
    'UTILISATEUR_INTROUVABLE',
  ]);
});

test('un code du catalogue est reconnu', () => {
  assert.equal(isErrorCode('PROJET_INTROUVABLE'), true);
});

test('un code retiré de la source n’est plus reconnu', () => {
  assert.equal(isErrorCode('PROJET_NON_AFFECTE'), false);
  assert.equal(isErrorCode('JETON_INVALIDE'), false);
  assert.equal(isErrorCode('UTILISATEUR_COMPTE_INITIAL_PROTEGE'), false);
});

test('une valeur qui n’est pas un texte n’est pas un code', () => {
  assert.equal(isErrorCode(undefined), false);
  assert.equal(isErrorCode(404), false);
});

test('un refus porte son Code d’erreur et le message français de repli', () => {
  assert.deepEqual(errorBody('PROJET_INTROUVABLE'), { code: 'PROJET_INTROUVABLE', message: 'Projet introuvable' });
});

test('un refus de l’API se lit en Code d’erreur et message français ; un corps illisible garde le statut seul', () => {
  assert.deepEqual(readRefusal(400, { code: 'IMPUTATION_FIN_AVANT_DEBUT', message: 'Fin avant début' }), {
    code: 'IMPUTATION_FIN_AVANT_DEBUT',
    message: 'Fin avant début',
  });
  assert.deepEqual(readRefusal(400, { code: 'INCONNU', message: 'Autre' }), { code: null, message: 'Autre' });
  assert.deepEqual(readRefusal(502, null), { code: null, message: 'Erreur 502' });
  assert.deepEqual(readRefusal(500, 'texte'), { code: null, message: 'Erreur 500' });
});
