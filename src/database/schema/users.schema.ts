import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    firstName: varchar('first_name', { length: 32 }).notNull(),
    lastName: varchar('last_name', { length: 32 }).notNull(),
    username: varchar('username', { length: 32 }).notNull().unique(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    emailVerifiedAt: timestamp('email_verified_at'),
    avatarUrl: varchar('avatar_url', { length: 255 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Database-level lowercase unique checking
    check('users_email_lchk', sql`${table.email} = lower(${table.email})`),
  ],
);

export const authIdentities = pgTable(
  'auth_identities',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider', { enum: ['password', 'google'] }).notNull(),
    // google: the `sub` claim. password: the user's id.
    providerUserId: text('provider_user_id').notNull(),
    // Only set when provider = 'password'.
    passwordHash: text('password_hash'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    lastLoginAt: timestamp('last_login_at'),
  },
  (t) => [
    unique('auth_identities_provider_subject_uq').on(
      t.provider,
      t.providerUserId,
    ),
    unique('auth_identities_user_provider_uq').on(t.userId, t.provider),
    check(
      'auth_identities_password_hash_chk',
      sql`(${t.provider} = 'password') = (${t.passwordHash} IS NOT NULL)`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type AuthIdentity = typeof authIdentities.$inferSelect;
export type NewAuthIdentity = typeof authIdentities.$inferInsert;
