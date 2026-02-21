import {
  date,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { users } from "./users";
import { contentPieces } from "./content";

export const analyticsSnapshots = pgTable("analytics_snapshots", {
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
  platform: text("platform"),
  views: integer("views"),
  likes: integer("likes"),
  comments: integer("comments"),
  shares: integer("shares"),
  saves: integer("saves"),
  retention: jsonb("retention"),
  performanceScore: real("performance_score"),
  snapshotDate: date("snapshot_date"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const analyticsSnapshotsRelations = relations(
  analyticsSnapshots,
  ({ one }) => ({
    user: one(users, {
      fields: [analyticsSnapshots.userId],
      references: [users.id],
    }),
    contentPiece: one(contentPieces, {
      fields: [analyticsSnapshots.contentPieceId],
      references: [contentPieces.id],
    }),
  })
);

export const weeklyBriefs = pgTable("weekly_briefs", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content"),
  metrics: jsonb("metrics"),
  recommendations: jsonb("recommendations"),
  weekStart: date("week_start"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const weeklyBriefsRelations = relations(weeklyBriefs, ({ one }) => ({
  user: one(users, {
    fields: [weeklyBriefs.userId],
    references: [users.id],
  }),
}));

export const videoCycles = pgTable("video_cycles", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  cycleNumber: integer("cycle_number"),
  videoCount: integer("video_count"),
  analysis: text("analysis"),
  patterns: jsonb("patterns"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const videoCyclesRelations = relations(videoCycles, ({ one }) => ({
  user: one(users, {
    fields: [videoCycles.userId],
    references: [users.id],
  }),
}));
