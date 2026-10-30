import { Router, type Request, type Response, type NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { z } from "zod";
import { archiveConversation, deleteConversation, getConversation, HistoryError, listConversations } from "../lib/conversation-store";

export const historyRouter = Router();
export function requireGuideUser(req: Request, res: Response, next: NextFunction) {
  if (!getAuth(req).userId) { res.status(401).json({ error: "Sign in to use private Guide conversations." }); return; }
  res.setHeader("Cache-Control", "private, no-store");
  next();
}
const uuid = z.string().uuid();
const query = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), cursor: z.string().max(300).optional(), beforeSequence: z.coerce.number().int().positive().optional() });
function respondError(req: Request, res: Response, error: unknown) {
  if (error instanceof HistoryError) res.status(error.status).json({ error: error.message });
  else if (error instanceof z.ZodError) res.status(400).json({ error: "Invalid conversation request." });
  else { req.log.error({ err: error }, "Conversation storage request failed"); res.status(503).json({ error: "Conversation storage is unavailable. Please try again." }); }
}
historyRouter.use("/ai/conversations", requireGuideUser);
historyRouter.get("/ai/conversations", async (req, res) => {
  try { const q = query.parse(req.query); res.json(await listConversations(getAuth(req).userId!, q.limit, q.cursor)); }
  catch (error) { respondError(req, res, error); }
});
historyRouter.get("/ai/conversations/:id", async (req, res) => {
  try { const q = query.parse({ limit: 100, ...req.query }); res.json(await getConversation(getAuth(req).userId!, uuid.parse(req.params.id), q.limit, q.beforeSequence)); }
  catch (error) { respondError(req, res, error); }
});
historyRouter.patch("/ai/conversations/:id", async (req, res) => {
  try { const { status } = z.object({ status: z.enum(["ACTIVE", "ARCHIVED"]) }).strict().parse(req.body); res.json(await archiveConversation(getAuth(req).userId!, uuid.parse(req.params.id), status)); }
  catch (error) { respondError(req, res, error); }
});
historyRouter.delete("/ai/conversations/:id", async (req, res) => {
  try { await deleteConversation(getAuth(req).userId!, uuid.parse(req.params.id)); res.status(204).end(); }
  catch (error) { respondError(req, res, error); }
});
