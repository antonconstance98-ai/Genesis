import {
  boolean,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { users } from "./users";

export const researchItems = pgTable("research_items", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  sourceUrl: text("source_url"),
  sourceType: text("source_type"),
  title: text("title"),
  summary: text("summary"),
  pillarIds: jsonb("pillar_ids").$type<string[]>(),
  score: real("score"),
  angles: jsonb("angles"),
  vectorId: text("vector_id"),
  archived: boolean("archived").default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const researchItemsRelations = relations(researchItems, ({ one }) => ({
  user: one(users, {
    fields: [researchItems.userId],
    references: [users.id],
  }),
}));
