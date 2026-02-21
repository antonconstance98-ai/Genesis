import {
  boolean,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { users } from "./users";

export const burnoutSignals = pgTable("burnout_signals", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  signalType: text("signal_type").notNull(),
  severity: text("severity"),
  message: text("message"),
  acknowledged: boolean("acknowledged").default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const burnoutSignalsRelations = relations(
  burnoutSignals,
  ({ one }) => ({
    user: one(users, {
      fields: [burnoutSignals.userId],
      references: [users.id],
    }),
  })
);
