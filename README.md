# Event Manager
### CM2040 Databases, Networks and the Web (Midterm Coursework)

## Setup

Run these commands from the project directory:

```
npm install
npm run build-db        (on Windows: npm run build-db-win)
npm run start
```

Then open http://localhost:3000 in your browser.

## Pages

* Main Home Page: http://localhost:3000/
* Organiser Home Page: http://localhost:3000/organiser
* Attendee Home Page: http://localhost:3000/attendee

## Extension: authentication and a full booking lifecycle

1. **Organiser authentication.** The organiser pages sit behind a
   session-based login, and passwords are stored in the database as
   SHA-256 hashes. Use the default account:
   * Username: `organiser`
   * Password: `password123`
2. **Booking references and cancellation.** Every booking gets a unique
   reference code, shown on a confirmation page. Attendees can look a
   booking up with the "Find my booking" box on the Attendee Home Page
   and cancel it, which releases the tickets.
3. **Bookings dashboard with CSV export.** Each published event on the
   Organiser Home Page has a **Bookings** button that lists every booking
   with its reference, ticket totals and revenue. There is also an
   **Export CSV** download.

## Additional libraries

* `express-session`: keeps the organiser logged in between requests using
  server-side sessions. Added for the authentication extension.
* `body-parser`: parses POST form data into `req.body`, as used in the
  course template.
