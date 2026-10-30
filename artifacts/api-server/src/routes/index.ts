import { Router, type IRouter } from "express";
import healthRouter from "./health";
import aiMealAssistantRouter from "./ai-meal-assistant";
import { historyRouter } from "./ai-conversations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(historyRouter);
router.use(aiMealAssistantRouter);

export default router;
