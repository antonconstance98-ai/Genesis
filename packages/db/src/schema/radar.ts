import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { users } from "./users";

export const trackedCreators = pgTable("tracked_creators", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  platform: text("platform").notNull(),
  pillarAlignment: jsonb("pillar_alignment"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const trackedCreatorsRelations = relations(
  trackedCreators,
  ({ one }) => ({
    user: one(users, {
      fields: [trackedCreators.userId],
      references: [users.id],
    }),
  })
);
