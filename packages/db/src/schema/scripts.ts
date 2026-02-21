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
import { contentPieces } from "./content";

export const scripts = pgTable("scripts", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  contentPieceId: uuid("content_piece_id").references(
    () => contentPieces.id,
    { onDelete: "set null" }
  ),
  hook: text("hook"),
  hookType: text("hook_type"),
  problem: text("problem"),
  promise: text("promise"),
  credibility: text("credibility"),
  deliveryPoints: jsonb("delivery_points"),
  cta: text("cta"),
  ctaType: text("cta_type"),
  caption: text("caption"),
  shotList: jsonb("shot_list"),
  notes: text("notes"),
  version: integer("version").default(1),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const scriptsRelations = relations(scripts, ({ one }) => ({
  user: one(users, {
    fields: [scripts.userId],
    references: [users.id],
  }),
  contentPiece: one(contentPieces, {
    fields: [scripts.contentPieceId],
    references: [contentPieces.id],
  }),
}));
