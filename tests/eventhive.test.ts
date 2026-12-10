import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { AddressInfo } from "node:net";
import { Server } from "node:http";
import app from "../src/app";
import { pool } from "../src/config/db";
import { initDb } from "../src/config/initDb";

const stamp = Date.now();
const password = "securePassword123";

let server: Server;
let base = "";

async function request(
  path: string,
  options: RequestInit = {}
): Promise<{ status: number; body: any }> {
  const response = await fetch(`${base}${path}`, options);
  const body = await response.json();
  return { status: response.status, body };
}

function json(method: string, body?: unknown, token?: string): RequestInit {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = token;
  return {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

async function signup(input: Record<string, unknown>) {
  return request("/api/v1/auth/signup", json("POST", input));
}

async function login(email: string, userPassword: string) {
  return request(
    "/api/v1/auth/login",
    json("POST", { email, password: userPassword })
  );
}

describe("EventHive API", () => {
  const organizerEmail = `audit.organizer.${stamp}@eventhive.com`;
  const otherOrganizerEmail = `audit.other.${stamp}@eventhive.com`;
  const attendeeEmail = `audit.attendee.${stamp}@eventhive.com`;
  const secondAttendeeEmail = `audit.second.${stamp}@eventhive.com`;

  let organizerToken = "";
  let otherOrganizerToken = "";
  let attendeeToken = "";
  let secondAttendeeToken = "";
  let organizerId = 0;
  let attendeeId = 0;
  let eventId = 0;
  let bookingId = 0;
  let concurrentEventId = 0;

  before(async () => {
    await initDb();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    base = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await pool.query(
      `DELETE FROM bookings
       WHERE attendee_id IN (SELECT id FROM users WHERE email LIKE $1)`,
      [`audit.%.${stamp}@eventhive.com`]
    );
    await pool.query(
      `DELETE FROM events
       WHERE organizer_id IN (SELECT id FROM users WHERE email LIKE $1)`,
      [`audit.%.${stamp}@eventhive.com`]
    );
    await pool.query(`DELETE FROM users WHERE email LIKE $1`, [
      `audit.%.${stamp}@eventhive.com`,
    ]);
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await pool.end();
  });

  it("registers a user", async () => {
    const organizer = await signup({
      name: "Audit Organizer",
      email: organizerEmail,
      password,
      role: "organizer",
    });
    assert.equal(organizer.status, 201);
    assert.equal(organizer.body.success, true);
    assert.equal(organizer.body.message, "User registered successfully");
    assert.equal(organizer.body.data.email, organizerEmail);
    assert.equal(organizer.body.data.role, "organizer");
    assert.equal(organizer.body.data.password, undefined);
    organizerId = organizer.body.data.id;

    const other = await signup({
      name: "Audit Other Organizer",
      email: otherOrganizerEmail,
      password,
      role: "organizer",
    });
    assert.equal(other.status, 201);

    const attendee = await signup({
      name: "Audit Attendee",
      email: attendeeEmail,
      password,
    });
    assert.equal(attendee.status, 201);
    assert.equal(attendee.body.data.role, "attendee");
    attendeeId = attendee.body.data.id;

    const second = await signup({
      name: "Audit Second Attendee",
      email: secondAttendeeEmail,
      password,
      role: "attendee",
    });
    assert.equal(second.status, 201);
  });

  it("rejects a duplicate email", async () => {
    const duplicate = await signup({
      name: "Audit Organizer",
      email: organizerEmail,
      password,
      role: "organizer",
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.success, false);
  });

  it("logs in successfully", async () => {
    const organizer = await login(organizerEmail, password);
    assert.equal(organizer.status, 200);
    assert.equal(organizer.body.message, "Login successful");
    assert.equal(typeof organizer.body.data.token, "string");
    assert.equal(organizer.body.data.user.password, undefined);
    organizerToken = organizer.body.data.token;

    otherOrganizerToken = (await login(otherOrganizerEmail, password)).body.data.token;
    attendeeToken = (await login(attendeeEmail, password)).body.data.token;
    secondAttendeeToken = (await login(secondAttendeeEmail, password)).body.data.token;
  });

  it("rejects an invalid password", async () => {
    const failed = await login(organizerEmail, "wrong-password");
    assert.equal(failed.status, 401);
    assert.equal(failed.body.message, "Invalid email or password");
  });

  it("rejects unauthorized access", async () => {
    const missing = await request(
      "/api/v1/events",
      json("POST", {
        title: "Unauthorized Event",
        description: "Should not be created",
        category: "tech",
        date: "2026-12-20T10:00:00.000Z",
        location: "Dhaka",
        total_seats: 10,
        price: 100,
      })
    );
    assert.equal(missing.status, 401);
  });

  it("rejects an incorrect role", async () => {
    const denied = await request(
      "/api/v1/events",
      json(
        "POST",
        {
          title: "Attendee Event",
          description: "Attendees cannot create events",
          category: "tech",
          date: "2026-12-20T10:00:00.000Z",
          location: "Dhaka",
          total_seats: 10,
          price: 100,
        },
        `Bearer ${attendeeToken}`
      )
    );
    assert.equal(denied.status, 403);
  });

  it("creates an event", async () => {
    const created = await request(
      "/api/v1/events",
      json(
        "POST",
        {
          title: "Audit TypeScript Event",
          description: "Deep dive into enterprise TS patterns and modular design.",
          category: "tech",
          date: "2026-12-20T10:00:00.000Z",
          location: "Dhaka Tech Hub",
          total_seats: 6,
          price: 1500,
        },
        organizerToken
      )
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.message, "Event created successfully");
    assert.equal(created.body.data.available_seats, 6);
    assert.equal(created.body.data.price, "1500.00");
    assert.equal(created.body.data.organizer_id, organizerId);
    eventId = created.body.data.id;
  });

  it("searches events", async () => {
    const found = await request("/api/v1/events?search=audit%20typescript");
    assert.equal(found.status, 200);
    assert.equal(
      found.body.data.some((item: { id: number }) => item.id === eventId),
      true
    );

    const empty = await request("/api/v1/events?search=no-audit-match-xyz");
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.body.data, []);
  });

  it("blocks event updates by a non-owner", async () => {
    const denied = await request(
      `/api/v1/events/${eventId}`,
      json("PATCH", { title: "Hijacked" }, `Bearer ${otherOrganizerToken}`)
    );
    assert.equal(denied.status, 403);
  });

  it("updates an owned event", async () => {
    const updated = await request(
      `/api/v1/events/${eventId}`,
      json("PATCH", { title: "Audit Updated Event", total_seats: 8 }, `Bearer ${organizerToken}`)
    );
    assert.equal(updated.status, 200);
    assert.equal(updated.body.message, "Event updated successfully");
    assert.equal(updated.body.data.title, "Audit Updated Event");
    assert.equal(updated.body.data.total_seats, 8);
    assert.equal(updated.body.data.available_seats, 8);
  });

  it("books tickets successfully", async () => {
    const booked = await request(
      "/api/v1/bookings",
      json("POST", { event_id: eventId, tickets_booked: 2 }, `Bearer ${attendeeToken}`)
    );
    assert.equal(booked.status, 201);
    assert.equal(booked.body.message, "Tickets booked successfully");
    assert.equal(booked.body.data.attendee_id, attendeeId);
    assert.equal(booked.body.data.total_price, "3000.00");
    assert.equal(booked.body.data.status, "confirmed");
    bookingId = booked.body.data.id;

    const event = await request(`/api/v1/events/${eventId}`);
    assert.equal(event.body.data.available_seats, 6);
  });

  it("rejects a booking when seats are insufficient", async () => {
    const denied = await request(
      "/api/v1/bookings",
      json("POST", { event_id: eventId, tickets_booked: 20 }, `Bearer ${secondAttendeeToken}`)
    );
    assert.equal(denied.status, 400);
    assert.equal(denied.body.message, "Insufficient available seats for this event");
  });

  it("prevents overbooking under concurrent requests", async () => {
    const created = await request(
      "/api/v1/events",
      json(
        "POST",
        {
          title: "Audit Concurrent Event",
          description: "Two bookings race for the last seats.",
          category: "workshop",
          date: "2026-12-21T10:00:00.000Z",
          location: "Online",
          total_seats: 2,
          price: 100,
        },
        `Bearer ${organizerToken}`
      )
    );
    assert.equal(created.status, 201);
    concurrentEventId = created.body.data.id;

    const [first, second] = await Promise.all([
      request(
        "/api/v1/bookings",
        json("POST", { event_id: concurrentEventId, tickets_booked: 2 }, `Bearer ${attendeeToken}`)
      ),
      request(
        "/api/v1/bookings",
        json(
          "POST",
          { event_id: concurrentEventId, tickets_booked: 2 },
          `Bearer ${secondAttendeeToken}`
        )
      ),
    ]);

    const statuses = [first.status, second.status].sort();
    assert.deepEqual(statuses, [201, 400]);

    const event = await request(`/api/v1/events/${concurrentEventId}`);
    assert.equal(event.body.data.available_seats, 0);
  });

  it("returns the user's booking history", async () => {
    const history = await request("/api/v1/bookings", {
      headers: { Authorization: `Bearer ${attendeeToken}` },
    });
    assert.equal(history.status, 200);
    assert.equal(history.body.message, "Bookings retrieved successfully");
    assert.equal(
      history.body.data.some((item: { id: number }) => item.id === bookingId),
      true
    );
    assert.equal(history.body.data[0].event.title !== undefined, true);
  });

  it("blocks deletion while confirmed bookings exist", async () => {
    const denied = await request(`/api/v1/events/${eventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${organizerToken}` },
    });
    assert.equal(denied.status, 400);
  });

  it("cancels a booking and restores seats", async () => {
    const cancelled = await request(`/api/v1/bookings/${bookingId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: attendeeToken },
    });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.message, "Booking cancelled successfully");
    assert.equal(cancelled.body.data.status, "cancelled");

    const event = await request(`/api/v1/events/${eventId}`);
    assert.equal(event.body.data.available_seats, 8);
  });

  it("rejects a second cancellation", async () => {
    const again = await request(`/api/v1/bookings/${bookingId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${attendeeToken}` },
    });
    assert.equal(again.status, 409);
  });

  it("deletes an owned event after cancellation", async () => {
    const deleted = await request(`/api/v1/events/${eventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${organizerToken}` },
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.message, "Event deleted successfully");
    assert.equal(deleted.body.data, null);

    const missing = await request(`/api/v1/events/${eventId}`);
    assert.equal(missing.status, 404);
  });

  it("blocks deletion by another organizer", async () => {
    const denied = await request(`/api/v1/events/${concurrentEventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${otherOrganizerToken}` },
    });
    assert.equal(denied.status, 403);
  });
});
