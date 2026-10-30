import { sql } from "drizzle-orm";
import { pgTable, pgEnum, uuid, text, integer, timestamp, jsonb, unique, uniqueIndex, index, foreignKey, check } from "drizzle-orm/pg-core";

export const conversationStatus = pgEnum("ai_conversation_status", ["ACTIVE", "ARCHIVED", "DELETED"]);
export const messageRole = pgEnum("ai_message_role", ["USER", "ASSISTANT"]);
export const responseStatus = pgEnum("ai_response_status", ["PENDING", "COMPLETED", "FAILED"]);

export const aiConversations = pgTable("ai_conversations", {
  id: uuid("conversation_id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull(),
  title: text("conversation_title").notNull(),
  status: conversationStatus("status").default("ACTIVE").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  unique("ai_conversations_owner_key").on(t.id, t.userId),
  index("ai_conversations_owner_activity").on(t.userId, t.updatedAt, t.id),
]);

export const aiConversationMessages = pgTable("ai_conversation_messages", {
  id: uuid("message_id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id").notNull(),
  userId: text("user_id").notNull(),
  role: messageRole("message_role").notNull(),
  content: text("message_content").notNull(),
  sequence: integer("message_sequence").notNull(),
  status: responseStatus("response_status").default("PENDING").notNull(),
  clientRequestId: uuid("client_request_id"),
  replyToMessageId: uuid("reply_to_message_id"),
  modelName: text("model_name"),
  error: text("error_code"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  foreignKey({ columns: [t.conversationId, t.userId], foreignColumns: [aiConversations.id, aiConversations.userId] }).onDelete("cascade"),
  uniqueIndex("ai_messages_sequence").on(t.conversationId, t.sequence),
  uniqueIndex("ai_messages_request").on(t.userId, t.clientRequestId),
  uniqueIndex("ai_messages_reply").on(t.replyToMessageId),
  index("ai_messages_owner_conversation").on(t.userId, t.conversationId, t.sequence),
  check("ai_messages_positive_sequence", sql`${t.sequence} > 0`),
]);

export const aiConversationSummaries = pgTable("ai_conversation_summaries", {
  id: uuid("summary_id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id").notNull(),
  userId: text("user_id").notNull(),
  summaryText: text("summary_text").notNull(),
  lastMessageId: uuid("last_message_id").notNull().references(() => aiConversationMessages.id, { onDelete: "cascade" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  foreignKey({ columns: [t.conversationId, t.userId], foreignColumns: [aiConversations.id, aiConversations.userId] }).onDelete("cascade"),
  uniqueIndex("ai_summary_conversation").on(t.conversationId),
  index("ai_summary_owner").on(t.userId),
]);
