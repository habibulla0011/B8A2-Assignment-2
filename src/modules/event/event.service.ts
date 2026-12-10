import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { toIso, toMoney } from "../../utils/format";
import { AuthUser } from "../auth/auth.types";
import {
  countConfirmedTickets,
  deleteEventById,
  EventRow,
  findEventById,
  findEvents,
  findOrganizerById,
  hasConfirmedBookings,
  insertEvent,
  lockEventById,
  updateEventById,
} from "./event.repository";
import { CreateEventInput, UpdateEventInput } from "./event.validation";

function mapEvent(event: EventRow) {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    date: toIso(event.date),
    location: event.location,
    total_seats: event.total_seats,
    available_seats: event.available_seats,
    price: toMoney(event.price),
    organizer_id: event.organizer_id,
    created_at: toIso(event.created_at),
    updated_at: toIso(event.updated_at),
  };
}

export async function createEvent(input: CreateEventInput, user: AuthUser) {
  const event = await insertEvent({
    ...input,
    organizer_id: user.id,
  });
  return mapEvent(event);
}

export async function getEvents(search?: string) {
  const events = await findEvents(search);
  return events.map(mapEvent);
}

export async function getEventById(id: number) {
  const event = await findEventById(id);
  if (!event) {
    throw new AppError(404, "Event not found");
  }

  const organizer = await findOrganizerById(event.organizer_id);

  return {
    ...mapEvent(event),
    organizer: organizer
      ? {
          id: organizer.id,
          name: organizer.name,
          email: organizer.email,
        }
      : null,
  };
}

export async function updateEvent(
  id: number,
  input: UpdateEventInput,
  user: AuthUser
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const event = await lockEventById(id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError(403, "You can only update your own events");
    }

    const fields: Record<string, string | number> = {};

    if (input.title !== undefined) fields.title = input.title;
    if (input.description !== undefined) fields.description = input.description;
    if (input.category !== undefined) fields.category = input.category;
    if (input.date !== undefined) fields.date = input.date;
    if (input.location !== undefined) fields.location = input.location;
    if (input.total_seats !== undefined) fields.total_seats = input.total_seats;
    if (input.price !== undefined) fields.price = input.price;

    let availableSeats: number | undefined;

    if (input.total_seats !== undefined) {
      const sold = await countConfirmedTickets(id, client);
      availableSeats = input.total_seats - sold;

      if (availableSeats < 0) {
        throw new AppError(400, "Total seats cannot be lower than tickets already sold");
      }
    }

    const updated = await updateEventById(id, fields, availableSeats, client);
    await client.query("COMMIT");
    return mapEvent(updated);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteEvent(id: number, user: AuthUser) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const event = await lockEventById(id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError(403, "You can only delete your own events");
    }

    const confirmed = await hasConfirmedBookings(id, client);
    if (confirmed) {
      throw new AppError(400, "Event cannot be deleted because it has confirmed bookings");
    }

    await deleteEventById(id, client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
