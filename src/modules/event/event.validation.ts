import { z } from "zod";

const dateField = z
  .string()
  .min(1, "Date is required")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Valid date is required");

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),
  category: z.string().trim().min(1, "Category is required"),
  date: dateField,
  location: z.string().trim().min(1, "Location is required"),
  total_seats: z
    .number()
    .int("Total seats must be an integer")
    .gt(0, "Total seats must be greater than 0"),
  price: z.number().min(0, "Price must be 0 or greater"),
});

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").optional(),
    description: z.string().trim().min(1, "Description is required").optional(),
    category: z.string().trim().min(1, "Category is required").optional(),
    date: dateField.optional(),
    location: z.string().trim().min(1, "Location is required").optional(),
    total_seats: z
      .number()
      .int("Total seats must be an integer")
      .gt(0, "Total seats must be greater than 0")
      .optional(),
    price: z.number().min(0, "Price must be 0 or greater").optional(),
  })
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    { message: "At least one field is required" }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
