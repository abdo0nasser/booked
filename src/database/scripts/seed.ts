import { faker } from '@faker-js/faker';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { DateTime } from 'luxon';
import { Pool } from 'pg';
import { findConflictingWorkingHours } from '../../modules/staff-availability/working-hours/working-hours-overlap.js';
import { deriveTimeOffInterval } from '../../modules/staff-availability/time-off/time-off-interval.js';
import { hashPassword } from '../../utils/hashing.js';
import { relations } from '../schema/relations.js';
import {
  authIdentities,
  businesses,
  services,
  staffMembers,
  staffServices,
  timeOff,
  users,
  workingHours,
} from '../schema/index.js';

const databaseUrl = process.env.DB_URL;
if (!databaseUrl) {
  throw new Error('DB_URL is required to seed the database');
}
if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to run the development seed in production');
}

const seedPassword = process.env.SEED_PASSWORD ?? 'SeedPassword123';
const pool = new Pool({ connectionString: databaseUrl });
const db = drizzle({ client: pool, relations });

async function upsertUser(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  data: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
  },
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

type SeedTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type WorkingHoursSession = Pick<
  typeof workingHours.$inferInsert,
  'weekday' | 'startMinute' | 'durationMinutes'
>;
type SeededWorkingHours = typeof workingHours.$inferSelect;

function nextWeekdayDate(weekday: number, timeZone: string): string {
  const today = DateTime.now().setZone(timeZone).startOf('day');
  const daysAhead = (weekday - (today.weekday % 7) + 7) % 7 || 7;
  const date = today.plus({ days: daysAhead }).toISODate();

  if (!date) {
    throw new Error('Could not compute the seed time-off date');
  }

  return date;
}

async function upsertWorkingHours(
  tx: SeedTransaction,
  staffId: number,
  sessions: WorkingHoursSession[],
): Promise<{ sessions: SeededWorkingHours[]; inserted: number }> {
  const existing = await tx
    .select()
    .from(workingHours)
    .where(eq(workingHours.staffId, staffId));
  const seeded: SeededWorkingHours[] = [];
  let inserted = 0;

  for (const session of sessions) {
    const match = existing.find(
      (candidate) =>
        candidate.weekday === session.weekday &&
        candidate.startMinute === session.startMinute &&
        candidate.durationMinutes === session.durationMinutes,
    );

    if (match) {
      seeded.push(match);
      continue;
    }

    const conflict = findConflictingWorkingHours(existing, session);
    if (conflict) {
      console.warn(
        `Skipping working-hours session for staff ${staffId}: ` +
          `overlaps weekday ${conflict.weekday} at minute ${conflict.startMinute}`,
      );
      continue;
    }

    const [created] = await tx
      .insert(workingHours)
      .values({ staffId, ...session })
      .returning();

    seeded.push(created);
    existing.push(created);
    inserted++;
  }

  return { sessions: seeded, inserted };
}

async function upsertTimeOff(
  tx: SeedTransaction,
  staffId: number,
  session: SeededWorkingHours,
  date: string,
  reason: 'sick' | 'vacation' | 'personal',
  timeZone: string,
): Promise<boolean> {
  const { startsAt, endsAt } = deriveTimeOffInterval(date, session, timeZone);

  const [existing] = await tx
    .select({ id: timeOff.id })
    .from(timeOff)
    .where(and(eq(timeOff.staffId, staffId), eq(timeOff.startsAt, startsAt)))
    .limit(1);

  if (existing) {
    return false;
  }

  await tx.insert(timeOff).values({
    staffId,
    workingHoursId: session.id,
    reason,
    startsAt,
    endsAt,
  });

  return true;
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
            isActive: true,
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
    const businessStaff = new Map<number, number[]>();
    for (const [businessIndex, business] of seededBusinesses.entries()) {
      const memberIds: number[] = [];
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
            set: {
              displayName: `${user.firstName} ${user.lastName}`,
              isActive: true,
            },
          });
        const [member] = await tx.query.staffMembers.findMany({
          where: { businessId: business.id, userId: user.id },
          limit: 1,
        });
        if (member) memberIds.push(member.id);
        staffCount++;
      }
      businessStaff.set(business.id, memberIds);
    }

    let serviceCount = 0;
    let assignmentCount = 0;
    const serviceFixtures = [
      { name: 'Seeded Consultation', durationInMinutes: 30, price: 2500 },
      { name: 'Seeded Standard Service', durationInMinutes: 60, price: 5000 },
      { name: 'Seeded Premium Service', durationInMinutes: 90, price: 8500 },
    ];

    for (const business of seededBusinesses) {
      const memberIds = businessStaff.get(business.id) ?? [];
      for (const fixture of serviceFixtures) {
        const [existing] = await tx
          .select()
          .from(services)
          .where(
            and(
              eq(services.businessId, business.id),
              eq(services.name, fixture.name),
            ),
          )
          .limit(1);

        const service = existing
          ? (
              await tx
                .update(services)
                .set({
                  description: `${fixture.name} for local development`,
                  durationInMinutes: fixture.durationInMinutes,
                  price: fixture.price,
                  isActive: true,
                })
                .where(eq(services.id, existing.id))
                .returning()
            )[0]
          : (
              await tx
                .insert(services)
                .values({
                  businessId: business.id,
                  name: fixture.name,
                  description: `${fixture.name} for local development`,
                  durationInMinutes: fixture.durationInMinutes,
                  price: fixture.price,
                })
                .returning()
            )[0];

        serviceCount++;
        for (const staffId of memberIds) {
          await tx
            .insert(staffServices)
            .values({ businessId: business.id, staffId, serviceId: service.id })
            .onConflictDoNothing();
          assignmentCount++;
        }
      }
    }

    let workingHoursCount = 0;
    let timeOffCount = 0;
    const weekdaySessions: WorkingHoursSession[] = [1, 2, 3, 4, 5].map(
      (weekday) => ({
        weekday,
        startMinute: 9 * 60,
        durationMinutes: 8 * 60,
      }),
    );
    const timeOffReasons = ['vacation', 'sick', 'personal'] as const;

    for (const business of seededBusinesses) {
      const memberIds = businessStaff.get(business.id) ?? [];

      for (const [memberIndex, staffId] of memberIds.entries()) {
        const { sessions, inserted } = await upsertWorkingHours(
          tx,
          staffId,
          weekdaySessions,
        );
        workingHoursCount += inserted;

        const monday = sessions.find((session) => session.weekday === 1);
        if (!monday) continue;

        const created = await upsertTimeOff(
          tx,
          staffId,
          monday,
          nextWeekdayDate(1, business.timezone),
          timeOffReasons[(staffId + memberIndex) % timeOffReasons.length],
          business.timezone,
        );
        if (created) timeOffCount++;
      }
    }

    console.log('Seed complete (local-development).');
    console.log(`Owner login: seed-owner@example.test / ${seedPassword}`);
    console.log(
      `Businesses: ${seededBusinesses.length}; staff memberships: ${staffCount}`,
    );
    console.log(
      `Services: ${serviceCount}; staff-service assignments: ${assignmentCount}`,
    );
    console.log(
      `Working hours: ${workingHoursCount} new sessions; time off: ${timeOffCount} new records`,
    );
    console.log(
      'Staff logins: seed-staff-1@example.test through seed-staff-4@example.test',
    );
  });
}

try {
  await seed();
} finally {
  await pool.end();
}
