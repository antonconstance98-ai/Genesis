import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { users } from "./users";

export const reservoirItems = pgTable("reservoir_items", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: text("category"),
  sourceUrl: text("source_url"),
  note: text("note"),
  tags: jsonb("tags").$type<string[]>(),
  timesReferenced: integer("times_referenced").default(0),
  vectorId: text("vector_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const reservoirItemsRelations = relations(
  reservoirItems,
  ({ one }) => ({
    user: one(users, {
      fields: [reservoirItems.userId],
      references: [users.id],
    }),
  })
);
