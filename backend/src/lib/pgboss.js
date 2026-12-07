import PgBoss from "pg-boss";
import { logger } from "./logger.js";

let bossInstance = null;
let startPromise = null;
const queuePromises = new Map();

export function getBoss() {
  if (!bossInstance) {
    bossInstance = new PgBoss({
      connectionString: process.env.DATABASE_URL,
      application_name: "mytix_jobs",
      max: 10
    });

    bossInstance.on("error", (error) => {
      logger.error("pg-boss encountered error", { error: error.message });
    });
  }
  return bossInstance;
}

export async function ensureBossStarted() {
  const boss = getBoss();
  if (!startPromise) {
    startPromise = boss.start();
  }
  await startPromise;
  return boss;
}

/**
 * Ensures a pg-boss v10 queue partition exists before sending or consuming jobs.
 */
export async function ensureQueue(name) {
  if (!queuePromises.has(name)) {
    const promise = (async () => {
      const boss = await ensureBossStarted();
      await boss.createQueue(name);
    })().catch((err) => {
      queuePromises.delete(name);
      throw err;
    });
    queuePromises.set(name, promise);
  }
  return queuePromises.get(name);
}

export const pgboss = {
  async send(name, data, options) {
    const boss = await ensureBossStarted();
    await ensureQueue(name);
    return boss.send(name, data, options);
  }
};
