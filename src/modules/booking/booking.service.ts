import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { toIso, toMoney } from "../../utils/format";
import { AuthUser } from "../auth/auth.types";
import { findBookingsByAttendee, BookingRow } from "./booking.repository";
import { CreateBookingInput } from "./booking.validation";

function mapBooking(booking: BookingRow) {
  return {
    id: booking.id,
    event_id: booking.event_id,
    attendee_id: booking.attendee_id,
    tickets_booked: booking.tickets_booked,
    total_price: toMoney(booking.total_price),
    status: booking.status,
    created_at: toIso(booking.created_at),
    updated_at: toIso(booking.updated_at),
  };
}

export async function createBooking(input: CreateBookingInput, user: AuthUser) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query<{
      id: number;
      date: Date;
      available_seats: number;
      price: string;
      organizer_id: number;
    }>(
      `SELECT id, date, available_seats, price, organizer_id
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [input.event_id]
    );

    const event = eventResult.rows[0];
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (event.organizer_id === user.id) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }

    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    const totalPrice =
      (Math.round(Number(event.price) * 100) * input.tickets_booked) / 100;

    const seatUpdate = await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2 AND available_seats >= $1`,
      [input.tickets_booked, event.id]
    );

    if (seatUpdate.rowCount !== 1) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    const bookingResult = await client.query<BookingRow>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`,
      [event.id, user.id, input.tickets_booked, totalPrice]
    );

    await client.query("COMMIT");
    return mapBooking(bookingResult.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getUserBookings(user: AuthUser) {
  const bookings = await findBookingsByAttendee(user.id);

  return bookings.map((booking) => ({
    id: booking.id,
    event: {
      id: booking.event_id,
      title: booking.event_title,
      date: toIso(booking.event_date),
      location: booking.event_location,
    },
    tickets_booked: booking.tickets_booked,
    total_price: toMoney(booking.total_price),
    status: booking.status,
    created_at: toIso(booking.created_at),
  }));
}

export async function cancelBooking(id: number, user: AuthUser) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const bookingResult = await client.query<BookingRow>(
      `SELECT id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    const booking = bookingResult.rows[0];
    if (!booking) {
      throw new AppError(404, "Booking not found");
    }

    if (booking.attendee_id !== user.id) {
      throw new AppError(403, "You can only cancel your own bookings");
    }

    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    const eventResult = await client.query<{
      id: number;
      date: Date;
      total_seats: number;
      available_seats: number;
    }>(
      `SELECT id, date, total_seats, available_seats
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [booking.event_id]
    );

    const event = eventResult.rows[0];
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Booking cannot be cancelled after the event has started");
    }

    const updatedResult = await client.query<BookingRow>(
      `UPDATE bookings
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND status = 'confirmed'
       RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`,
      [booking.id]
    );

    if (updatedResult.rowCount !== 1) {
      throw new AppError(409, "Booking is already cancelled");
    }

    await client.query(
      `UPDATE events
       SET available_seats = LEAST(total_seats, available_seats + $1), updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id]
    );

    await client.query("COMMIT");
    return mapBooking(updatedResult.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
