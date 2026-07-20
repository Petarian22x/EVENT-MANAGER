//index.js

//express, body parser and ejs
const express = require('express');
const app = express();
const port = 3000;
var bodyParser = require("body-parser");
app.use(bodyParser.urlencoded({ extended: true }));
app.set('view engine', 'ejs');
app.use(express.static(__dirname + '/public'));

//sessions keep the organiser logged in
const session = require('express-session');
app.use(session({
    secret: 'event-manager-session-secret',
    resave: false,
    saveUninitialized: false
}));

//open the database and switch on foreign keys
const sqlite3 = require('sqlite3').verbose();
global.db = new sqlite3.Database('./database.db',function(err){
    if(err){
        console.error(err);
        process.exit(1);
    } else {
        console.log("Database connected");
        global.db.run("PRAGMA foreign_keys=ON");
    }
});

//bits every template needs, like a date formatter
app.use((req, res, next) => {
    res.locals.currentPath = req.path;
    res.locals.formatDate = function (isoString) {
        if (!isoString) return "—";
        const date = new Date(isoString.replace(" ", "T"));
        if (isNaN(date)) return isoString;
        return date.toLocaleString("en-GB", {
            day: "numeric", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        });
    };
    next();
});

//the landing page with the two big links
app.get('/', (req, res) => {
    res.render('home.ejs');
});

//everything under /organiser
const organiserRoutes = require('./routes/organiser');
app.use('/organiser', organiserRoutes);

//everything under /attendee
const attendeeRoutes = require('./routes/attendee');
app.use('/attendee', attendeeRoutes);

//off we go
app.listen(port, () => {
    console.log(`Event Manager listening on http://localhost:${port}`)
})
