import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Kysely, PostgresDialect, sql, type Transaction } from 'kysely';
import pg from 'pg';
import { AppConfig } from '../config/app-config.js';
import type { Database } from './schema.js';

export type Tx = Transaction<Database>;

/**
 * Connexions à la base. PostgreSQL peut les couper à tout moment (redémarrage,
 * mise à jour) : elles sont signalées par un événement `error` qui, sans écouteur,
 * arrête l'API. Ici, la perte est journalisée ; la connexion est abandonnée et la
 * requête suivante en ouvre une nouvelle.
 */
export function createPool(connectionString: string, onConnectionLost: (message: string) => void): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 10 });
  // Sur chaque connexion, et pas seulement sur le pool : lui n'écoute que les inactives.
  pool.on('connect', (client) => client.on('error', (error) => onConnectionLost(error.message)));
  // Même perte, relayée par le pool et déjà journalisée ci-dessus.
  pool.on('error', () => undefined);
  return pool;
}

/** Ce que la base sait de l'Utilisateur courant (ADR-0017). */
export interface DbActor {
  id: string;
  isAdmin: boolean;
}

/**
 * Transaction sans Utilisateur (démarrage de l'API) : la RLS ne lui laisse
 * rien voir ; seules les fonctions prévues pour cela lui répondent.
 */
export const NO_USER: DbActor = { id: '', isAdmin: false };

/**
 * Accès à la base avec le compte applicatif, soumis à la RLS (ADR-0003).
 * Toute requête métier passe par `asUser` : l'Utilisateur courant et
 * l'indicateur Administrateur sont transmis à PostgreSQL pour la durée de la
 * transaction, et les politiques RLS filtrent.
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly db: Kysely<Database>;

  constructor(config: AppConfig) {
    this.db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool: createPool(config.databaseUrl, (message) => this.logger.warn(`Connexion à la base perdue : ${message}`)),
      }),
    });
  }

  asUser<T>(actor: DbActor, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (tx) => {
      await sql`SELECT set_config('app.user_id', ${actor.id}, true),
                       set_config('app.is_admin', ${actor.isAdmin ? 'true' : 'false'}, true)`.execute(tx);
      return work(tx);
    });
  }

  async ping(): Promise<void> {
    await sql`SELECT 1`.execute(this.db);
  }

  async onModuleDestroy(): Promise<void> {
    await this.db.destroy();
  }
}
