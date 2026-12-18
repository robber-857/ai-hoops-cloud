// Subtle court ambience. Audio is created only on a click on the sound control.
export function soundscape() {
  let ctx,
    master,
    noise,
    drone,
    nextBeat = 0,
    tick = 0;
  function initialise() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    drone = ctx.createBiquadFilter();
    drone.type = "lowpass";
    drone.frequency.value = 365;
    drone.Q.value = 0.25;
    const air = ctx.createBufferSource(),
      fader = ctx.createGain();
    air.buffer = noise;
    air.loop = true;
    air.connect(fader).connect(drone).connect(master);
    fader.gain.value = 0.11;
    air.start();
    for (const freq of [73.42, 110, 146.88, 220.24]) {
      const tone = ctx.createOscillator(),
        volume = ctx.createGain();
      volume.gain.value = 0.026;
      tone.frequency.value = freq;
      tone.connect(volume).connect(drone);
      tone.start();
    }
  }
  function hit(when, strength) {
    const tone = ctx.createOscillator(),
      v = ctx.createGain(),
      bounce = ctx.createBufferSource(),
      snap = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    tone.frequency.setValueAtTime(171, when);
    tone.frequency.exponentialRampToValueAtTime(57, when + 0.089);
    v.gain.setValueAtTime(0.001, when);
    v.gain.linearRampToValueAtTime(0.55 * strength, when + 0.004);
    v.gain.exponentialRampToValueAtTime(0.0001, when + 0.37);
    tone.connect(v).connect(master);
    tone.start(when);
    tone.stop(when + 0.4);
    snap.type = "bandpass";
    snap.frequency.value = 630;
    snap.Q.value = 2;
    bounce.buffer = noise;
    amp.gain.setValueAtTime(0.46 * strength, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
    bounce.connect(snap).connect(amp).connect(master);
    bounce.start(when);
    bounce.stop(when + 0.15);
  }
  function set(on) {
    if (!ctx && !on) return;
    if (!ctx) initialise();
    if (on) ctx.resume();
    master.gain.setTargetAtTime(on ? 0.36 : 0, ctx.currentTime, 0.085);
    clearInterval(tick);
    if (on) {
      nextBeat = ctx.currentTime;
      tick = setInterval(() => {
        const t = ctx.currentTime;
        if (t >= nextBeat) {
          hit(t, 1);
          hit(t + 0.48, 0.47);
          hit(t + 1.31, 0.78);
          hit(t + 1.78, 0.26);
          nextBeat = t + 3.6;
        }
      }, 110);
    }
  }
  function sweep(amount) {
    if (ctx) drone.frequency.setTargetAtTime(365 + 1500 * amount, ctx.currentTime, 0.16);
  }
  function dispose() {
    clearInterval(tick);
    if (ctx) void ctx.close();
  }
  return { set, sweep, dispose };
}
