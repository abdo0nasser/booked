import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

async function countApplied(pool: Pool): Promise<number> {
  const table = await pool.query(
    `select to_regclass('drizzle.__drizzle_migrations') as name`,
  );
  if (!table.rows[0].name) return 0; // first run

  const res = await pool.query(
    'select count(*)::int as count from drizzle.__drizzle_migrations',
  );
  return res.rows[0].count;
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DB_URL });
  const start = Date.now();

  try {
    const before = await countApplied(pool);
    await migrate(drizzle({ client: pool }), {
      migrationsFolder: 'src/database/migrations',
    });
    const applied = (await countApplied(pool)) - before;

    console.log(
      applied
        ? `Applied ${applied} migration(s) in ${Date.now() - start}ms`
        : 'No pending migrations',
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  if (err.cause) console.error('Cause:', err.cause); // the Postgres error
  process.exit(1);
});
