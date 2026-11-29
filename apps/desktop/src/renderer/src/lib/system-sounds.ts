import { playOnConfiguredAudioOutput } from "./audio-output";

const connectSuccessSrc = "" + new URL("../assets/connect-success-CQ5mU5ww.mp3", import.meta.url).href;
const connectionLostSrc = "" + new URL("../assets/connection-lost-WmnA9Fcj.mp3", import.meta.url).href;
const VOLUME = 0.5;
function play(src) {
  try {
    const audio = new Audio(src);
    audio.volume = VOLUME;
    playOnConfiguredAudioOutput(audio).catch(() => {});
  } catch {}
}

export function playConnectSound() {
  play(connectSuccessSrc);
}

export function playConnectionLostSound() {
  play(connectionLostSrc);
}
