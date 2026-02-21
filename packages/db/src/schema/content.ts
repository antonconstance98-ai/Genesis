import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { users } from "./users";
import { contentPillars } from "./creator-vision";

export const signatureSeries = pgTable("signature_series", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  cadence: text("cadence"),
  pillarId: uuid("pillar_id").references(() => contentPillars.id, {
    onDelete: "set null",
  }),
  mission: text("mission"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const signatureSeriesRelations = relations(
  signatureSeries,
  ({ one, many }) => ({
    user: one(users, {
      fields: [signatureSeries.userId],
      references: [users.id],
    }),
    pillar: one(contentPillars, {
      fields: [signatureSeries.pillarId],
      references: [contentPillars.id],
    }),
    contentPieces: many(contentPieces),
  })
);

export const contentPieces = pgTable("content_pieces", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title"),
  topic: text("topic"),
  status: text("status").default("idea"),
  mission: text("mission"),
  pillarId: uuid("pillar_id").references(() => contentPillars.id, {
    onDelete: "set null",
  }),
  platform: text("platform"),
  format: text("format"),
  style: text("style"),
  ladderPosition: integer("ladder_position"),
  parentContentId: uuid("parent_content_id"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  postedAt: timestamp("posted_at", { withTimezone: true }),
  externalIds: jsonb("external_ids"),
  seriesId: uuid("series_id").references(() => signatureSeries.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const contentPiecesRelations = relations(
  contentPieces,
  ({ one, many }) => ({
    user: one(users, {
      fields: [contentPieces.userId],
      references: [users.id],
    }),
    pillar: one(contentPillars, {
      fields: [contentPieces.pillarId],
      references: [contentPillars.id],
    }),
    parentContent: one(contentPieces, {
      fields: [contentPieces.parentContentId],
      references: [contentPieces.id],
      relationName: "contentHierarchy",
    }),
    childContent: many(contentPieces, {
      relationName: "contentHierarchy",
    }),
    series: one(signatureSeries, {
      fields: [contentPieces.seriesId],
      references: [signatureSeries.id],
    }),
    calendarSlots: many(calendarSlots),
  })
);

export const calendarSlots = pgTable("calendar_slots", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  timeSlot: text("time_slot"),
  platform: text("platform"),
  contentPieceId: uuid("content_piece_id").references(
    () => contentPieces.id,
    { onDelete: "set null" }
  ),
  isContentSeason: boolean("is_content_season").default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const calendarSlotsRelations = relations(calendarSlots, ({ one }) => ({
  user: one(users, {
    fields: [calendarSlots.userId],
    references: [users.id],
  }),
  contentPiece: one(contentPieces, {
    fields: [calendarSlots.contentPieceId],
    references: [contentPieces.id],
  }),
}));
