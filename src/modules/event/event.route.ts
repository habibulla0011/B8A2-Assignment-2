import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEvents,
  updateEvent,
} from "./event.controller";
import { createEventSchema, updateEventSchema } from "./event.validation";

const router = Router();

router.post(
  "/",
  authenticate,
  authorize("organizer"),
  validateBody(createEventSchema),
  createEvent
);
router.get("/", getEvents);
router.get("/:id", getEventById);
router.patch("/:id", authenticate, validateBody(updateEventSchema), updateEvent);
router.delete("/:id", authenticate, deleteEvent);

export default router;
