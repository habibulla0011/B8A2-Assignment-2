import { PoolClient } from "pg";
import { pool } from "../../config/db";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

const eventColumns = `id, title, description, category, date, location, total_seats, available_seats, price, organizer_id, created_at, updated_at`;

export async function insertEvent(input: {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
  organizer_id: number;
}): Promise<EventRow> {
  const result = await pool.query<EventRow>(
    `INSERT INTO events
      (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${eventColumns}`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price,
      input.organizer_id,
    ]
  );

  return result.rows[0];
}

export async function findEvents(search?: string): Promise<EventRow[]> {
  if (search) {
    const result = await pool.query<EventRow>(
      `SELECT ${eventColumns}
       FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [`%${search}%`]
    );
    return result.rows;
  }

  const result = await pool.query<EventRow>(
    `SELECT ${eventColumns}
     FROM events
     ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function findEventById(id: number): Promise<EventRow | null> {
  const result = await pool.query<EventRow>(
    `SELECT ${eventColumns}
     FROM events
     WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findOrganizerById(id: number): Promise<{
  id: number;
  name: string;
  email: string;
} | null> {
  const result = await pool.query<{ id: number; name: string; email: string }>(
    `SELECT id, name, email
     FROM users
     WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function countConfirmedTickets(
  eventId: number,
  client: PoolClient | typeof pool = pool
): Promise<number> {
  const result = await client.query<{ sold: string }>(
    `SELECT COALESCE(SUM(tickets_booked), 0)::text AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return Number(result.rows[0]?.sold ?? 0);
}

export async function lockEventById(
  id: number,
  client: PoolClient
): Promise<EventRow | null> {
  const result = await client.query<EventRow>(
    `SELECT ${eventColumns}
     FROM events
     WHERE id = $1
     FOR UPDATE`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function updateEventById(
  id: number,
  fields: Record<string, string | number>,
  availableSeats: number | undefined,
  client: PoolClient
): Promise<EventRow> {
  const entries = Object.entries(fields);
  const values: Array<string | number> = [];
  const sets: string[] = [];

  entries.forEach(([column, value], index) => {
    sets.push(`${column} = $${index + 1}`);
    values.push(value);
  });

  if (availableSeats !== undefined) {
    values.push(availableSeats);
    sets.push(`available_seats = $${values.length}`);
  }

  values.push(id);
  const idPlaceholder = `$${values.length}`;

  const result = await client.query<EventRow>(
    `UPDATE events
     SET ${sets.join(", ")}, updated_at = NOW()
     WHERE id = ${idPlaceholder}
     RETURNING ${eventColumns}`,
    values
  );

  return result.rows[0];
}

export async function hasConfirmedBookings(
  eventId: number,
  client: PoolClient
): Promise<boolean> {
  const result = await client.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed'
     ) AS exists`,
    [eventId]
  );
  return Boolean(result.rows[0]?.exists);
}

export async function deleteEventById(
  id: number,
  client: PoolClient
): Promise<void> {
  await client.query(`DELETE FROM events WHERE id = $1`, [id]);
}
