const http = require('http');
const app = require('express')();
const { Server } = require('socket.io');
const path = require('path');

const server = http.createServer(app);
const io = new Server(server);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '/index.html'));
});

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    let currentRoom = null;

    socket.on('room', (data) => {
        const roomId = data.roomId;
        socket.join(roomId);
        currentRoom = roomId;
    });

    // Handle Chat Messages
    socket.on('mes', (data) => {
        if (currentRoom) {
            socket.emit('self-chat', data);
            socket.to(currentRoom).emit('new-chat', data);
        } else {
            socket.broadcast.emit('new-chat', data);
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected -->', socket.id);
    });
});

server.listen(80, () => console.log('Server is running on port 80'));