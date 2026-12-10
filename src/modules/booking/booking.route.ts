import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import { cancelBooking, createBooking, getUserBookings } from "./booking.controller";
import { createBookingSchema } from "./booking.validation";

const router = Router();

router.post("/", authenticate, validateBody(createBookingSchema), createBooking);
router.get("/", authenticate, getUserBookings);
router.patch("/:id/cancel", authenticate, cancelBooking);

export default router;
