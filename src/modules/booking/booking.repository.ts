import { pool } from "../../config/db";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

export interface BookingWithEventRow extends BookingRow {
  event_title: string;
  event_date: Date;
  event_location: string;
}

export async function findBookingsByAttendee(
  attendeeId: number
): Promise<BookingWithEventRow[]> {
  const result = await pool.query<BookingWithEventRow>(
    `SELECT
       b.id,
       b.event_id,
       b.attendee_id,
       b.tickets_booked,
       b.total_price,
       b.status,
       b.created_at,
       b.updated_at,
       e.title AS event_title,
       e.date AS event_date,
       e.location AS event_location
     FROM bookings b
     INNER JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [attendeeId]
  );

  return result.rows;
}
