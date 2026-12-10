import { z } from "zod";

export const createBookingSchema = z.object({
  event_id: z
    .number()
    .int("Event id must be an integer")
    .gt(0, "Event id must be greater than 0"),
  tickets_booked: z
    .number()
    .int("Tickets booked must be an integer")
    .min(1, "Must be at least 1"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
