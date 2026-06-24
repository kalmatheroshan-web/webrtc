const socket = io();

let localStream = null;
let remoteStream = null;
let screenStream = null;
let peerConnection = null;
let isSharingScreen = false;

const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");

const rtcConfig = {
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

// --- Core Media & Connection Setup ---
async function initLocalMedia() {

    if (localStream)
        return localStream;

    try {
        localStream =
            await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });

        if (localVideo) {
            localVideo.srcObject = localStream;
        }

        return localStream;

    } catch (err) {

        // screen sharing
        console.error("Error accessing camera/microphone:", err);
        try {
            localStream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: false
            });
            if (localVideo) { localVideo.srcObject = localStream; }

            return localStream;
        } catch (screenErr) {
            console.error("Screen sharing failed:", screenErr);
            alert("No camera/microphone found and screen sharing was cancelled.");
            return null;
        }
    }
}

function getOrCreatePeerConnection() {
    if (peerConnection) return peerConnection;

    peerConnection = new RTCPeerConnection(rtcConfig);

    // Attach local tracks
    if (localStream) {
        localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
    }

    // Set up remote stream pipelines
    remoteStream = new MediaStream();
    if (remoteVideo) remoteVideo.srcObject = remoteStream;

    peerConnection.ontrack = (event) => {
        remoteStream.addTrack(event.track)
        const placeholder = document.querySelector(".remote-empty");
        if (placeholder) {
            placeholder.classList.add("hidden");
        }
    };

    peerConnection.onicecandidate = (event) => {
        if (event.candidate) socket.emit("ice-candidate", event.candidate);
    };

    return peerConnection;
}

// Automatically request camera/mic access on load
initLocalMedia();

// --- Signaling Core ---

async function createOffer() {
    await initLocalMedia();
    const pc = getOrCreatePeerConnection();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit("offer", offer);
}

async function createAns(offer) {
    await initLocalMedia();
    const pc = getOrCreatePeerConnection();
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit("answer", answer);
}

// --- Call Management Lifecycle ---

function disconnectCall() {
    // Stop all media tracks safely
    [localStream, remoteStream, screenStream].forEach(stream => {
        if (stream) stream.getTracks().forEach(track => track.stop());
    });

    if (peerConnection) {
        peerConnection.close();
    }

    if (localVideo) localVideo.srcObject = null;
    if (remoteVideo) remoteVideo.srcObject = null;

    localStream = null;
    remoteStream = null;
    screenStream = null;
    peerConnection = null;
    isSharingScreen = false;

    console.log("Call disconnected cleanly.");

    // Inside your disconnectCall() function, add this line:
    const placeholder = document.querySelector(".remote-empty");
    if (placeholder) {
        placeholder.classList.remove("hidden");
    }

    initLocalMedia();
}

function updateLucideIcon(elementId, newIcon) {
    const icon = document.getElementById(elementId);
    if (icon) {
        icon.setAttribute("data-lucide", newIcon);
        lucide.createIcons();
    }
}

function handleMic() {
    const audioTrack = localStream?.getAudioTracks()[0];
    if (!audioTrack) return;
    audioTrack.enabled = !audioTrack.enabled;
    updateLucideIcon("micIcon", audioTrack.enabled ? "mic" : "mic-off");
}

function handleCamera() {
    const videoTrack = localStream?.getVideoTracks()[0];
    if (!videoTrack) return;
    videoTrack.enabled = !videoTrack.enabled;
    updateLucideIcon("cameraIcon", videoTrack.enabled ? "video" : "video-off");
}

async function toggleScreenShare(sender) {

    if (isSharingScreen) {
        // Stop Screen Share (Revert to camera)
        if (screenStream) screenStream.getTracks().forEach(track => track.stop());
        const cameraTrack = localStream?.getVideoTracks()[0];
        if (cameraTrack && sender) await sender.replaceTrack(cameraTrack);

        if (localVideo) localVideo.srcObject = localStream;
        isSharingScreen = false;
        updateLucideIcon("screenShareIcon", "monitor-up");
    } else {
        // Start Screen Share
        try {
            if (!navigator.mediaDevices?.getDisplayMedia) return alert("Screen sharing unsupported.");
            console.log('hello');
            screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
            const screenTrack = screenStream.getVideoTracks()[0];
            if (!sender) return console.error("No active video pipeline sender found.");

            await sender.replaceTrack(screenTrack);
            if (localVideo) localVideo.srcObject = screenStream;
            isSharingScreen = true;
            updateLucideIcon("screenShareIcon", "monitor-off");

            // Handle browser native "Stop Sharing" overlay button click
            screenTrack.onended = () => toggleScreenShare(sender);
        } catch (err) {
            console.error("Screen share deployment rejected:", err);
        }
    }
}

function shareScreen() {
    const sender = peerConnection?.getSenders().find(s => s.track?.kind === "video");
    toggleScreenShare(sender);
}

// --- Network Signaling Subscriptions ---

socket.on("offer", async (offer) => await createAns(offer));

socket.on("answer", async (answer) => {
    if (peerConnection) await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
});

socket.on("ice-candidate", async (candidate) => {
    if (peerConnection) await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
});

socket.on("call-ended", () => {
    alert("Remote partner hung up.");
    disconnectCall();
});