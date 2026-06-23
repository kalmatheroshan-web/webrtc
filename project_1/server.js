const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

const path = require("path");
app.use(express.static(path.join(__dirname, "public")));


app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, "/public/webrtc.html"));
})

io.on("connection", (socket) => {

  console.log("User Connected:", socket.id);

  // Receive Offer
  socket.on("offer", (offer) => { 
    console.log("Offer received");

    socket.broadcast.emit("offer", offer);
  });

  // Receive Answer
  socket.on("answer", (answer) => {
    console.log("Answer received");

    socket.broadcast.emit("answer", answer);
  });
 
  // Receive ICE Candidate
  socket.on("ice-candidate", (candidate) => {
    console.log("ICE Candidate received");

    socket.broadcast.emit("ice-candidate", candidate);
  });

  socket.on("call-ended", () => {

    alert("Remote user ended the call");

    if (remoteStream) {
        remoteStream.getTracks().forEach(track => {
            track.stop();
        });
    }

    remoteVideo.srcObject = null;
});
 
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(80, () => {
  console.log("Running on port", 80);
});