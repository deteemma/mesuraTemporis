import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { parseApkVersion } from '@app/shared';

/** Fichier qui porte le numéro, à côté de l'APK, hors de l'image. */
const APK_VERSION_FILE = 'version.txt';
/** Dernier APK publié, servi à `LATEST_APK_PATH` (ADR-0031). */
export const APK_FILE = 'mesuratemporis.apk';

/** Dernier APK publié, à télécharger : son chemin et sa taille ; null si aucun n'est déposé. */
export async function latestApkFile(apkDir: string | undefined): Promise<{ path: string; size: number } | null> {
  if (!apkDir) return null;
  const path = join(apkDir, APK_FILE);
  try {
    const file = await stat(path);
    return file.isFile() ? { path, size: file.size } : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/**
 * Numéro du Dernier APK publié (ADR-0031), lu à chaque demande : un nouvel APK
 * déposé se voit sans redémarrer l'API. Null sans dossier ou sans fichier :
 * aucun APK publié.
 */
export async function readLatestApkVersion(apkDir: string | undefined): Promise<string | null> {
  if (!apkDir) return null;
  try {
    return parseApkVersion(await readFile(join(apkDir, APK_VERSION_FILE), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}
