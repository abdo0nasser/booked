import { faker } from '@faker-js/faker';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { hashPassword } from '../utils/hashing.js';
import { relations } from './schema/relations.js';
import { authIdentities, businesses, staffMembers, users } from './schema/index.js';

const databaseUrl = process.env.DB_URL;
if (!databaseUrl) {
  throw new Error('DB_URL is required to seed the database');
}
if (process.env.ENVIRONMENT === 'production') {
  throw new Error('Refusing to run the development seed in production');
}

const seedPassword = process.env.SEED_PASSWORD ?? 'SeedPassword123';
const pool = new Pool({ connectionString: databaseUrl });
const db = drizzle({ client: pool, relations });

async function upsertUser(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  data: { firstName: string; lastName: string; username: string; email: string },
  passwordHash: string,
) {
  const [user] = await tx
    .insert(users)
    .values(data)
    .onConflictDoUpdate({
      target: users.email,
      set: {
        firstName: data.firstName,
        lastName: data.lastName,
        username: data.username,
      },
    })
    .returning();

  await tx
    .insert(authIdentities)
    .values({
      userId: user.id,
      provider: 'password',
      providerUserId: String(user.id),
      passwordHash,
    })
    .onConflictDoUpdate({
      target: [authIdentities.userId, authIdentities.provider],
      set: { providerUserId: String(user.id), passwordHash },
    });

  return user;
}

async function seed() {
  faker.seed(20261121);
  const passwordHash = await hashPassword(seedPassword);

  await db.transaction(async (tx) => {
    const owner = await upsertUser(
      tx,
      {
        firstName: 'Seed',
        lastName: 'Owner',
        username: 'seed_owner',
        email: 'seed-owner@example.test',
      },
      passwordHash,
    );

    const staffUsers = [];
    for (let index = 1; index <= 4; index++) {
      staffUsers.push(
        await upsertUser(
          tx,
          {
            firstName: faker.person.firstName(),
            lastName: faker.person.lastName(),
            username: `seed_staff_${index}`,
            email: `seed-staff-${index}@example.test`,
          },
          passwordHash,
        ),
      );
    }

    const seededBusinesses = [];
    for (let index = 1; index <= 3; index++) {
      const [business] = await tx
        .insert(businesses)
        .values({
          name: `Seed Business ${index}`,
          handle: `seed-business-${index}`,
          address: faker.location.streetAddress(),
          email: `seed-business-${index}@example.test`,
          phone: '+12025550123',
          description: 'Local development seed data',
          cancellationNoticeInMinutes: 60,
          ownerId: owner.id,
        })
        .onConflictDoUpdate({
          target: businesses.handle,
          set: {
            name: `Seed Business ${index}`,
            address: faker.location.streetAddress(),
            email: `seed-business-${index}@example.test`,
            phone: '+12025550123',
            description: 'Local development seed data',
            cancellationNoticeInMinutes: 60,
            ownerId: owner.id,
          },
        })
        .returning();

      seededBusinesses.push(business);
    }

    let staffCount = 0;
    for (const [businessIndex, business] of seededBusinesses.entries()) {
      for (const [staffIndex, user] of staffUsers.entries()) {
        // Distribute staff across businesses while giving each business members.
        if (staffIndex % seededBusinesses.length !== businessIndex) continue;

        await tx
          .insert(staffMembers)
          .values({
            businessId: business.id,
            userId: user.id,
            displayName: `${user.firstName} ${user.lastName}`,
          })
          .onConflictDoUpdate({
            target: [staffMembers.businessId, staffMembers.userId],
            set: { displayName: `${user.firstName} ${user.lastName}` },
          });
        staffCount++;
      }
    }

    console.log('Seed complete (local-development).');
    console.log(`Owner login: seed-owner@example.test / ${seedPassword}`);
    console.log(`Businesses: ${seededBusinesses.length}; staff memberships: ${staffCount}`);
    console.log('Staff logins: seed-staff-1@example.test through seed-staff-4@example.test');
  });
}

try {
  await seed();
} finally {
  await pool.end();
}
