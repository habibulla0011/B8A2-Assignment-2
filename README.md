# EventHive API

This is my backend project for events and ticket booking.

An organizer can create an event and manage it. Other users can see events, book seats, check their own bookings, and cancel a booking.

## Live link

Live URL: https://b8a2.vercel.app

## Tools used

- Node.js
- TypeScript
- Express
- PostgreSQL
- bcrypt
- jsonwebtoken
- Zod

## How to run

1. Open this folder in the terminal.
2. Install packages:

```bash
npm install
```

3. Copy `.env.example` and name the copy `.env`.
4. Put your database URL and secret values in `.env`.
5. Create a PostgreSQL database.
6. Start the server:

```bash
npm run dev
```

When the server starts, it also creates the tables if they are not there yet.

You can also create the tables yourself:

```bash
npm run db:init
```

Or run `schema.sql` in your database tool.

## Other commands

Build the project:

```bash
npm run build
```

Run the built files:

```bash
npm start
```

Run tests:

```bash
npm test
```

## Environment values

```env
PORT=5000
DATABASE_URL=postgresql://postgres:password@localhost:5432/eventhive
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

## Login token

If a route needs login, send the token in the `Authorization` header.

Both of these work:

```http
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

The token stores the user id and role.

```json
{
  "id": 1,
  "role": "organizer"
}
```

## User roles

An attendee can sign up, log in, see events, book tickets, see their own bookings, and cancel their own booking.

An organizer can do the same things, but cannot book their own event. An organizer can also create, update, and delete their own events.

## Response shape

A successful response looks like this:

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

A validation error looks like this:

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

If a rule fails, the response still has `success: false` and a short message. For example:

```json
{
  "success": false,
  "message": "Insufficient available seats for this event"
}
```

## API routes

All routes start with `/api/v1`.

### Sign up

`POST /api/v1/auth/signup`

Anyone can use this. If `role` is not sent, the user becomes an attendee.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

On success the status is `201`:

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

If the data is wrong, the status is `400`. If the email is already used, the status is `409`.

### Log in

`POST /api/v1/auth/login`

Anyone can use this.

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

On success the status is `200`:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

If the data is wrong, the status is `400`. If the email or password is wrong, the status is `401`.

### Create an event

`POST /api/v1/events`

Only an organizer can do this. A token is required.

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

The organizer id comes from the token. Available seats start as the same number as total seats.

On success the status is `201` and the message is `Event created successfully`.

Possible errors: `400`, `401`, `403`.

### Get all events

`GET /api/v1/events`

Anyone can use this. You can add `search` to look in the title or description. The newest events come first.

Example: `/api/v1/events?search=TypeScript`

On success the status is `200` and the message is `Events retrieved successfully`. If nothing matches, `data` is an empty list.

### Get one event

`GET /api/v1/events/:id`

Anyone can use this. The response also includes the organizer id, name, and email.

On success the status is `200` and the message is `Event retrieved successfully`.

If the id is wrong, the status is `400`. If the event is not found, the status is `404`.

### Update an event

`PATCH /api/v1/events/:id`

Only the organizer who created the event can update it. A token is required.

You can change `title`, `description`, `category`, `date`, `location`, `total_seats`, or `price`. Send at least one of these.

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

If total seats change, available seats become the new total minus the tickets already sold. If that number would go below zero, the status is `400`.

On success the status is `200` and the message is `Event updated successfully`.

Possible errors: `400`, `401`, `403`, `404`.

### Delete an event

`DELETE /api/v1/events/:id`

Only the organizer who created the event can delete it. A token is required.

If the event still has confirmed bookings, delete is blocked and the status is `400`. Cancelled bookings are removed with the event.

On success the status is `200`:

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

Possible errors: `400`, `401`, `403`, `404`.

### Book tickets

`POST /api/v1/bookings`

Any logged-in user can book, except an organizer booking their own event.

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

The event must exist, the date must not have passed, and enough seats must be free. Total price is the ticket count times the event price.

On success the status is `201` and the message is `Tickets booked successfully`.

Possible errors: `400`, `401`, `403`, `404`.

### Get my bookings

`GET /api/v1/bookings`

A token is required. This returns only the logged-in user's bookings, newest first.

On success the status is `200` and the message is `Bookings retrieved successfully`. If the user has no bookings, `data` is an empty list.

If the token is missing or wrong, the status is `401`.

### Cancel a booking

`PATCH /api/v1/bookings/:id/cancel`

A token is required. Only the owner of the booking can cancel it.

If the booking is not found, the status is `404`. If it belongs to someone else, the status is `403`. If it is already cancelled, the status is `409`. A booking cannot be cancelled after the event date has passed.

When a booking is cancelled, those seats go back to the event.

On success the status is `200` and the message is `Booking cancelled successfully`.

Possible errors: `400`, `401`, `403`, `404`, `409`.

## Status codes

- `200` means the request worked
- `201` means something new was created
- `400` means the input is wrong, or a booking rule failed
- `401` means login is missing, or the token or password is wrong
- `403` means this user is not allowed to do that
- `404` means the event or booking was not found
- `409` means the email is already used, or the booking is already cancelled
- `500` means something went wrong on the server

## Deploy

This API can be hosted on Render, Railway, or Vercel. The database can be on Neon, Supabase, or Aiven.

On the host, set `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `PORT`.

Build command: `npm install && npm run build`

Start command: `npm start`
