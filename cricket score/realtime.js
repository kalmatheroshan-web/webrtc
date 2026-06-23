const express = require("express");
const app = express();
const http = require('http');
const path = require("path");
const server = http.createServer(app);
const { Server } = require('socket.io');

const io = new Server(server);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'local.html'));
})

let currentScore = {
    runs: 120,
    wickets: 3,
    overs: 0.0
};

io.on('connection', function (socket) {
    console.log('Connected:', socket.id);

    // Send previous/latest score immediately
    socket.emit('score-change', currentScore);

    socket.on('message', (data) => {
        currentScore = data;
        socket.broadcast.emit('score-change', data);
    })


    socket.on('disconneted', function () {
        console.log('server is disconnected ..');
    })
})


server.listen(80, () => {
    console.log("Server running on port", 80);
});