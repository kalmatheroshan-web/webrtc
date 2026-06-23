const socket = io();

let localStream = null;
let remoteStream = null;

const localVideo = document.querySelector("#localVideo");
const remoteVideo = document.querySelector("#remoteVideo");

// Create Peer Connection
let peerConnection = new RTCPeerConnection({
    iceServers: [
        {
            urls: "stun:stun.l.google.com:19302"
        }
    ]
});

async function main() {

    // get your camera + audio access
    localStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
    });

    localVideo.srcObject = localStream;

    localStream.getTracks().forEach(track => {
        peerConnection.addTrack(track, localStream);
    })

    remoteStream = new MediaStream();

    // Remote stream handler
    peerConnection.ontrack = function (e) {
        e.streams[0].getTracks().forEach(track => {
            remoteStream.addTrack(track);
        });
        remoteVideo.srcObject = remoteStream;
    }

    // ICE candidate handler
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit("ice-candidate", event.candidate);
        }
    };
}
main();

async function createOff() {
    //create offer
    const offer = await peerConnection.createOffer();

    await peerConnection.setLocalDescription(offer);

    socket.emit("offer", offer);
}

async function createAns(offer) {

    await peerConnection.setRemoteDescription(
        new RTCSessionDescription(offer)
    );

    const answer = await peerConnection.createAnswer();

    await peerConnection.setLocalDescription(answer);

    socket.emit("answer", answer);
}

async function exchangeCandidate(candidate) {

    try {
        await peerConnection.addIceCandidate(
            new RTCIceCandidate(candidate)
        );
    } catch (err) {
        console.error(err);
    }
}


async function disconnectCall() {

    // Stop local media
    if (localStream) {
        localStream.getTracks().forEach(track => {
            track.stop();
        });
    }

    // Stop remote media
    if (remoteStream) {
        remoteStream.getTracks().forEach(track => {
            track.stop();
        });
    }

    // Close WebRTC connection
    if (peerConnection) {
        peerConnection.close();
    }

    // Clear video elements
    localVideo.srcObject = null;
    remoteVideo.srcObject = null;

    // Notify remote peer
    socket.emit("call-ended");

    console.log("Call ended");
}

function handleMic() {

    const audioTrack = localStream?.getAudioTracks()[0];

    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;

    const micIcon = document.getElementById("micIcon");

    if (audioTrack.enabled) {
        micIcon.setAttribute("data-lucide", "mic");
    } else {
        micIcon.setAttribute("data-lucide", "mic-off");
    }

    lucide.createIcons();
}


function handleCamera() {

    const videoTrack = localStream?.getVideoTracks()[0];

    if (!videoTrack) return;

    videoTrack.enabled = !videoTrack.enabled;

    const cameraIcon = document.getElementById("cameraIcon");

    if (videoTrack.enabled) {
        cameraIcon.setAttribute("data-lucide", "video");
    } else {
        cameraIcon.setAttribute("data-lucide", "video-off");
    }

    lucide.createIcons();
}


socket.on("offer", async (offer) => {
    await createAns(offer);
});

socket.on("answer", async (answer) => {
    await peerConnection.setRemoteDescription(
        new RTCSessionDescription(answer)
    );
});

socket.on("ice-candidate", async (candidate) => {
    await exchangeCandidate(candidate);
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