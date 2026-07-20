//organiser.js

const express = require("express");
const crypto = require("crypto");
const router = express.Router();

//anyone not logged in gets sent to the login page
function requireLogin(req, res, next) {
    if (req.session && req.session.loggedIn) {
        next();
    } else {
        res.redirect("/organiser/login");
    }
}

//show the login form
router.get("/login", (req, res) => {
    res.render("organiser-login.ejs", { error: null });
});

//check the username and password against the users table
router.post("/login", (req, res, next) => {
    const passwordHash = crypto.createHash("sha256").update(req.body.password || "").digest("hex");

    const query = "SELECT * FROM users WHERE username = ? AND password_hash = ?";
    global.db.get(query, [req.body.username, passwordHash],
        function (err, user) {
            if (err) {
                next(err);
            } else if (user) {
                req.session.loggedIn = true;
                req.session.username = user.username;
                res.redirect("/organiser");
            } else {
                res.render("organiser-login.ejs", { error: "Incorrect username or password" });
            }
        }
    );
});

//log out and head back to the front page
router.get("/logout", (req, res) => {
    req.session.destroy();
    res.redirect("/");
});

router.use(requireLogin);

//home page, split into published and draft events
router.get("/", (req, res, next) => {
    const settingsQuery = "SELECT * FROM site_settings WHERE setting_id = 1";
    global.db.get(settingsQuery, function (err, settings) {
        if (err) {
            next(err);
            return;
        }

        const eventsQuery = `
            SELECT events.*,
                   IFNULL(SUM(bookings.full_tickets), 0) AS booked_full,
                   IFNULL(SUM(bookings.concession_tickets), 0) AS booked_concession
            FROM events
            LEFT JOIN bookings ON bookings.event_id = events.event_id
            GROUP BY events.event_id
            ORDER BY events.created_at DESC`;
        global.db.all(eventsQuery, function (err, events) {
            if (err) {
                next(err);
            } else {
                const publishedEvents = events.filter(function (e) { return e.status === "published"; });
                const draftEvents = events.filter(function (e) { return e.status === "draft"; });
                res.render("organiser-home.ejs", {
                    settings: settings,
                    publishedEvents: publishedEvents,
                    draftEvents: draftEvents
                });
            }
        });
    });
});

//make a blank draft and jump straight into editing it
router.post("/create-event", (req, res, next) => {
    const query = `
        INSERT INTO events (title, description, status, created_at)
        VALUES ('New event', '', 'draft', datetime('now'))`;
    global.db.run(query, function (err) {
        if (err) {
            next(err);
        } else {
            res.redirect("/organiser/edit-event/" + this.lastID);
        }
    });
});

//edit form for one event
router.get("/edit-event/:id", (req, res, next) => {
    const query = "SELECT * FROM events WHERE event_id = ?";
    global.db.get(query, [req.params.id], function (err, event) {
        if (err) {
            next(err);
        } else if (!event) {
            res.status(404).send("Event not found");
        } else {
            res.render("edit-event.ejs", { event: event, errors: [] });
        }
    });
});

//save the edit form, but only if the values check out
router.post("/edit-event/:id", (req, res, next) => {
    const errors = [];
    if (!req.body.title || req.body.title.trim() === "") {
        errors.push("The event title is required");
    }
    if (!req.body.event_date) {
        errors.push("The event date is required");
    }
    const fullTickets = parseInt(req.body.full_price_tickets);
    const fullPrice = parseFloat(req.body.full_price);
    const concessionTickets = parseInt(req.body.concession_tickets);
    const concessionPrice = parseFloat(req.body.concession_price);
    if (isNaN(fullTickets) || fullTickets < 0 || isNaN(concessionTickets) || concessionTickets < 0) {
        errors.push("Ticket numbers must be whole numbers of 0 or more");
    }
    if (isNaN(fullPrice) || fullPrice < 0 || isNaN(concessionPrice) || concessionPrice < 0) {
        errors.push("Ticket prices must be numbers of 0 or more");
    }

    if (errors.length > 0) {
        const event = {
            event_id: req.params.id,
            title: req.body.title,
            description: req.body.description,
            event_date: req.body.event_date,
            created_at: req.body.created_at,
            full_price_tickets: req.body.full_price_tickets,
            full_price: req.body.full_price,
            concession_tickets: req.body.concession_tickets,
            concession_price: req.body.concession_price
        };
        res.render("edit-event.ejs", { event: event, errors: errors });
        return;
    }

    const query = `
        UPDATE events
        SET title = ?, description = ?, event_date = ?,
            full_price_tickets = ?, full_price = ?,
            concession_tickets = ?, concession_price = ?,
            last_modified = datetime('now')
        WHERE event_id = ?`;
    const queryParameters = [
        req.body.title.trim(),
        req.body.description,
        req.body.event_date,
        fullTickets,
        fullPrice,
        concessionTickets,
        concessionPrice,
        req.params.id
    ];
    global.db.run(query, queryParameters, function (err) {
        if (err) {
            next(err);
        } else {
            res.redirect("/organiser");
        }
    });
});

//flip a draft to published and stamp the date
router.post("/publish-event/:id", (req, res, next) => {
    const query = `
        UPDATE events
        SET status = 'published', published_at = datetime('now')
        WHERE event_id = ? AND status = 'draft'`;
    global.db.run(query, [req.params.id], function (err) {
        if (err) {
            next(err);
        } else {
            res.redirect("/organiser");
        }
    });
});

//delete an event, its bookings go with it
router.post("/delete-event/:id", (req, res, next) => {
    const query = "DELETE FROM events WHERE event_id = ?";
    global.db.run(query, [req.params.id], function (err) {
        if (err) {
            next(err);
        } else {
            res.redirect("/organiser");
        }
    });
});

//form for the site name and description
router.get("/settings", (req, res, next) => {
    const query = "SELECT * FROM site_settings WHERE setting_id = 1";
    global.db.get(query, function (err, settings) {
        if (err) {
            next(err);
        } else {
            res.render("site-settings.ejs", { settings: settings, errors: [] });
        }
    });
});

//save the settings once both fields are filled in
router.post("/settings", (req, res, next) => {
    const errors = [];
    if (!req.body.site_name || req.body.site_name.trim() === "") {
        errors.push("The site name is required");
    }
    if (!req.body.site_description || req.body.site_description.trim() === "") {
        errors.push("The site description is required");
    }
    if (errors.length > 0) {
        const settings = { site_name: req.body.site_name, site_description: req.body.site_description };
        res.render("site-settings.ejs", { settings: settings, errors: errors });
        return;
    }

    const query = "UPDATE site_settings SET site_name = ?, site_description = ? WHERE setting_id = 1";
    global.db.run(query, [req.body.site_name.trim(), req.body.site_description.trim()],
        function (err) {
            if (err) {
                next(err);
            } else {
                res.redirect("/organiser");
            }
        }
    );
});

//every booking for one event, newest first
router.get("/event-bookings/:id", (req, res, next) => {
    const eventQuery = "SELECT * FROM events WHERE event_id = ?";
    global.db.get(eventQuery, [req.params.id], function (err, event) {
        if (err) {
            next(err);
            return;
        }
        if (!event) {
            res.status(404).send("Event not found");
            return;
        }

        const bookingsQuery = "SELECT * FROM bookings WHERE event_id = ? ORDER BY booked_at DESC";
        global.db.all(bookingsQuery, [req.params.id], function (err, bookings) {
            if (err) {
                next(err);
            } else {
                res.render("event-bookings.ejs", { event: event, bookings: bookings });
            }
        });
    });
});

//same bookings again, but as a csv you can open in excel
router.get("/event-bookings/:id/csv", (req, res, next) => {
    const eventQuery = "SELECT * FROM events WHERE event_id = ?";
    global.db.get(eventQuery, [req.params.id], function (err, event) {
        if (err) {
            next(err);
            return;
        }
        if (!event) {
            res.status(404).send("Event not found");
            return;
        }

        const bookingsQuery = "SELECT * FROM bookings WHERE event_id = ? ORDER BY booked_at";
        global.db.all(bookingsQuery, [req.params.id], function (err, bookings) {
            if (err) {
                next(err);
                return;
            }

            let csv = "booking_reference,attendee_name,full_tickets,concession_tickets,booked_at\n";
            bookings.forEach(function (booking) {
                csv += [
                    booking.booking_reference,
                    '"' + booking.attendee_name.replace(/"/g, '""') + '"',
                    booking.full_tickets,
                    booking.concession_tickets,
                    booking.booked_at
                ].join(",") + "\n";
            });

            res.setHeader("Content-Type", "text/csv");
            res.setHeader("Content-Disposition", 'attachment; filename="bookings-event-' + event.event_id + '.csv"');
            res.send(csv);
        });
    });
});

module.exports = router;
