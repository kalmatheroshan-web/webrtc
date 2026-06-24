const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

// Serve static files from the public folder
app.use(express.static(path.join(__dirname, "public")));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, "public", "webrtc.html"));
});

io.on("connection", (socket) => {
  console.log("User Connected:", socket.id);

  // Forward WebRTC Offer
  socket.on("offer", (offer) => {
    console.log("offer");
    socket.broadcast.emit("offer", offer);
  });

  // Forward WebRTC Answer
  socket.on("answer", (answer) => {
    console.log("answer");
    socket.broadcast.emit("answer", answer);
  });

  // Forward ICE Candidates
  socket.on("ice-candidate", (candidate) => {
    socket.broadcast.emit("ice-candidate", candidate);
  });

  socket.on("call-ended", () => {
    console.log(`Call explicitly ended by user: ${socket.id}`);
    socket.broadcast.emit("call-ended");
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
    socket.broadcast.emit("call-ended");
  });
});

const PORT = 80;
server.listen(PORT, () => {
  console.log(`Server running smoothly on port ${PORT}`);
});