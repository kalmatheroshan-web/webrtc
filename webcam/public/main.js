const socket = io();

let localStream = null;
let remoteStream = null;


const localVideo = document.querySelector(".local-video");
const remoteVideo = document.querySelector(".remote-video");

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
    peerConnection.ontrack = function (event) {
        remoteVideo.srcObject = event.streams[0];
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
    try {
        // Stop local media
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
        }

        // Stop remote media
        if (remoteStream) {
            remoteStream.getTracks().forEach(track => track.stop());
        }

        // Close WebRTC connection
        if (peerConnection) {
            peerConnection.ontrack = null;
            peerConnection.onicecandidate = null;
            peerConnection.onconnectionstatechange = null;

            peerConnection.close();
        }

        // Clear video elements
        if (localVideo) localVideo.srcObject = null;
        if (remoteVideo) remoteVideo.srcObject = null;

        // Notify remote peer
        if (socket?.connected) {
            socket.emit("call-ended");
        }

        // Clear references
        localStream = null;
        remoteStream = null;
        peerConnection = null;

        console.log("Call ended");
    } catch (error) {
        console.error("Error disconnecting call:", error);
    }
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

let isSharingScreen = false;
let screenStream = null;

async function shareScreen() {

    try {

        if (isSharingScreen) return;


        if (!navigator.mediaDevices?.getDisplayMedia) {
            alert("Screen sharing is not supported on this device/browser.");
            return;
        }

        // Capture screen
        screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false
        });

        const screenTrack = screenStream.getVideoTracks()[0];

        // Find current video sender
        const sender = peerConnection
            .getSenders()
            .find(sender =>
                sender.track &&
                sender.track.kind === "video"
            );

        if (!sender) {
            console.error("No video sender found");
            return;
        }

        // Replace camera with screen
        await sender.replaceTrack(screenTrack);

        // Show screen locally
        localVideo.srcObject = screenStream;

        isSharingScreen = true;

        const icon = document.getElementById("screenShareIcon");

        if (icon) {
            icon.setAttribute(
                "data-lucide",
                "monitor-off"
            );

            lucide.createIcons();
        }

        console.log("Screen sharing started");

        // User clicks "Stop sharing"
        screenTrack.onended = async () => {

            try {

                const cameraTrack =
                    localStream.getVideoTracks()[0];

                if (cameraTrack) {
                    await sender.replaceTrack(cameraTrack);
                }

                localVideo.srcObject = localStream;

                isSharingScreen = false;

                if (icon) {
                    icon.setAttribute(
                        "data-lucide",
                        "monitor-up"
                    );

                    lucide.createIcons();
                }

                console.log(
                    "Screen sharing stopped"
                );

            } catch (err) {
                console.error(err);
            }
        };

    } catch (err) {
        alert(err);
        console.error(
            "Screen sharing cancelled:",
            err
        );
    }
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