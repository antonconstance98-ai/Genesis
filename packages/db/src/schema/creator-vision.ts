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

export const creatorVisions = pgTable("creator_visions", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  coreMessage: text("core_message"),
  avatar: jsonb("avatar"),
  uniqueness: jsonb("uniqueness"),
  monetizationStage: text("monetization_stage"),
  brandVoice: text("brand_voice"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const creatorVisionsRelations = relations(
  creatorVisions,
  ({ one, many }) => ({
    user: one(users, {
      fields: [creatorVisions.userId],
      references: [users.id],
    }),
    contentPillars: many(contentPillars),
    visionReviews: many(visionReviews),
  })
);

export const contentPillars = pgTable("content_pillars", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  visionId: uuid("vision_id")
    .notNull()
    .references(() => creatorVisions.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  keywords: jsonb("keywords").$type<string[]>(),
  color: text("color"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const contentPillarsRelations = relations(
  contentPillars,
  ({ one, many }) => ({
    user: one(users, {
      fields: [contentPillars.userId],
      references: [users.id],
    }),
    vision: one(creatorVisions, {
      fields: [contentPillars.visionId],
      references: [creatorVisions.id],
    }),
    pillarConnectionsA: many(pillarConnections, {
      relationName: "pillarA",
    }),
    pillarConnectionsB: many(pillarConnections, {
      relationName: "pillarB",
    }),
  })
);

export const pillarConnections = pgTable("pillar_connections", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  pillarAId: uuid("pillar_a_id")
    .notNull()
    .references(() => contentPillars.id, { onDelete: "cascade" }),
  pillarBId: uuid("pillar_b_id")
    .notNull()
    .references(() => contentPillars.id, { onDelete: "cascade" }),
  connectionDescription: text("connection_description"),
});

export const pillarConnectionsRelations = relations(
  pillarConnections,
  ({ one }) => ({
    pillarA: one(contentPillars, {
      fields: [pillarConnections.pillarAId],
      references: [contentPillars.id],
      relationName: "pillarA",
    }),
    pillarB: one(contentPillars, {
      fields: [pillarConnections.pillarBId],
      references: [contentPillars.id],
      relationName: "pillarB",
    }),
  })
);

export const visionReviews = pgTable("vision_reviews", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  visionId: uuid("vision_id")
    .notNull()
    .references(() => creatorVisions.id, { onDelete: "cascade" }),
  responses: jsonb("responses"),
  aiAnalysis: text("ai_analysis"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const visionReviewsRelations = relations(visionReviews, ({ one }) => ({
  user: one(users, {
    fields: [visionReviews.userId],
    references: [users.id],
  }),
  vision: one(creatorVisions, {
    fields: [visionReviews.visionId],
    references: [creatorVisions.id],
  }),
}));
