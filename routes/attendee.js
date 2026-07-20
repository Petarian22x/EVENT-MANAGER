//attendee.js

const express = require("express");
const crypto = require("crypto");
const router = express.Router();

//grabs one event plus how many tickets are still left
function getEventWithAvailability(eventId, callback) {
    const query = `
        SELECT events.*,
               events.full_price_tickets - IFNULL(SUM(bookings.full_tickets), 0) AS full_remaining,
               events.concession_tickets - IFNULL(SUM(bookings.concession_tickets), 0) AS concession_remaining
        FROM events
        LEFT JOIN bookings ON bookings.event_id = events.event_id
        WHERE events.event_id = ? AND events.status = 'published'
        GROUP BY events.event_id`;
    global.db.get(query, [eventId], callback);
}

//home page, published events with the soonest first
router.get("/", (req, res, next) => {
    const settingsQuery = "SELECT * FROM site_settings WHERE setting_id = 1";
    global.db.get(settingsQuery, function (err, settings) {
        if (err) {
            next(err);
            return;
        }

        const eventsQuery = "SELECT * FROM events WHERE status = 'published' ORDER BY event_date ASC";
        global.db.all(eventsQuery, function (err, events) {
            if (err) {
                next(err);
            } else {
                res.render("attendee-home.ejs", { settings: settings, events: events });
            }
        });
    });
});

//one event with its details and the booking form
router.get("/event/:id", (req, res, next) => {
    getEventWithAvailability(req.params.id, function (err, event) {
        if (err) {
            next(err);
        } else if (!event) {
            res.status(404).send("Event not found");
        } else {
            res.render("attendee-event.ejs", {
                event: event,
                errors: [],
                cancelled: req.query.cancelled === "1"
            });
        }
    });
});

//take a booking, as long as enough tickets are left
router.post("/event/:id/book", (req, res, next) => {
    getEventWithAvailability(req.params.id, function (err, event) {
        if (err) {
            next(err);
            return;
        }
        if (!event) {
            res.status(404).send("Event not found");
            return;
        }

        const errors = [];
        const fullTickets = parseInt(req.body.full_tickets);
        const concessionTickets = parseInt(req.body.concession_tickets);
        if (!req.body.attendee_name || req.body.attendee_name.trim() === "") {
            errors.push("Please enter your name");
        }
        if (isNaN(fullTickets) || fullTickets < 0 || isNaN(concessionTickets) || concessionTickets < 0) {
            errors.push("Ticket quantities must be whole numbers of 0 or more");
        } else {
            if (fullTickets + concessionTickets === 0) {
                errors.push("Please select at least one ticket");
            }
            if (fullTickets > event.full_remaining) {
                errors.push("Only " + event.full_remaining + " full price ticket(s) left");
            }
            if (concessionTickets > event.concession_remaining) {
                errors.push("Only " + event.concession_remaining + " concession ticket(s) left");
            }
        }

        if (errors.length > 0) {
            res.render("attendee-event.ejs", { event: event, errors: errors, cancelled: false });
            return;
        }

        const bookingReference = crypto.randomBytes(4).toString("hex").toUpperCase();

        const query = `
            INSERT INTO bookings (booking_reference, event_id, attendee_name, full_tickets, concession_tickets)
            VALUES (?, ?, ?, ?, ?)`;
        const queryParameters = [bookingReference, req.params.id, req.body.attendee_name.trim(), fullTickets, concessionTickets];
        global.db.run(query, queryParameters, function (err) {
            if (err) {
                next(err);
            } else {
                res.redirect("/attendee/booking/" + bookingReference + "?new=1");
            }
        });
    });
});

//the "find my booking" box just forwards to the booking page
router.get("/find-booking", (req, res) => {
    const reference = (req.query.reference || "").trim().toUpperCase();
    res.redirect("/attendee/booking/" + reference);
});

//look up a booking by its reference code
router.get("/booking/:reference", (req, res, next) => {
    const query = `
        SELECT bookings.*, events.title, events.event_date,
               events.full_price, events.concession_price
        FROM bookings
        JOIN events ON events.event_id = bookings.event_id
        WHERE bookings.booking_reference = ?`;
    global.db.get(query, [req.params.reference], function (err, booking) {
        if (err) {
            next(err);
        } else if (!booking) {
            res.status(404).send("Booking not found - please check your reference code");
        } else {
            res.render("attendee-booking.ejs", {
                booking: booking,
                justBooked: req.query.new === "1"
            });
        }
    });
});

//cancel a booking, which frees its tickets up again
router.post("/booking/:reference/cancel", (req, res, next) => {
    const findQuery = "SELECT * FROM bookings WHERE booking_reference = ?";
    global.db.get(findQuery, [req.params.reference], function (err, booking) {
        if (err) {
            next(err);
            return;
        }
        if (!booking) {
            res.status(404).send("Booking not found");
            return;
        }

        const deleteQuery = "DELETE FROM bookings WHERE booking_reference = ?";
        global.db.run(deleteQuery, [req.params.reference], function (err) {
            if (err) {
                next(err);
            } else {
                res.redirect("/attendee/event/" + booking.event_id + "?cancelled=1");
            }
        });
    });
});

module.exports = router;
