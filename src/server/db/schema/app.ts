import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

import { user } from "./auth";

export const sourceTypeEnum = pgEnum("source_type", ["pdf", "url", "youtube", "text"]);
export const sourceStatusEnum = pgEnum("source_status", ["processing", "ready", "failed"]);
export const messageRoleEnum = pgEnum("message_role", ["system", "user", "assistant"]);
export const feedbackRatingEnum = pgEnum("feedback_rating", ["up", "down"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** A Space groups sources the user can chat with. `version` bumps on every source change. */
export const spaces = pgTable(
  "spaces",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull().default("#B4530A"),
    language: text("language").notNull().default("en"),
    version: integer("version").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("spaces_user_id_idx").on(t.userId)],
);

export const sources = pgTable(
  "sources",
  {
    id: text("id").primaryKey(),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: sourceTypeEnum("type").notNull(),
    title: text("title").notNull(),
    url: text("url"),
    pages: integer("pages"),
    chunkCount: integer("chunk_count").notNull().default(0),
    status: sourceStatusEnum("status").notNull().default("processing"),
    error: text("error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sources_space_id_idx").on(t.spaceId)],
);

export const chats = pgTable(
  "chats",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Null means the chat is not scoped to a single Space. */
    spaceId: text("space_id").references(() => spaces.id, { onDelete: "set null" }),
    title: text("title").notNull().default("New chat"),
    isPublic: boolean("is_public").notNull().default(false),
    shareSlug: text("share_slug"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("chats_user_updated_idx").on(t.userId, t.updatedAt),
    uniqueIndex("chats_share_slug_idx").on(t.shareSlug),
  ],
);

/** Messages are stored in AI SDK UIMessage form (`parts` + `metadata`) so they reload losslessly. */
export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    chatId: text("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    parts: jsonb("parts").$type<unknown[]>().notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("messages_chat_created_idx").on(t.chatId, t.createdAt)],
);

export const feedback = pgTable(
  "feedback",
  {
    id: text("id").primaryKey(),
    messageId: text("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: feedbackRatingEnum("rating").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("feedback_message_user_idx").on(t.messageId, t.userId)],
);

export type Space = typeof spaces.$inferSelect;
export type Source = typeof sources.$inferSelect;
export type Chat = typeof chats.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
