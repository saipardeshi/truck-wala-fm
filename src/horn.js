// A two-tone truck horn made with Web Audio, so it needs no sound file.
// The audio context is created on the first press (browsers only allow sound
// after the user does something).

let context = null

export function honk({ long = false } = {}) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext
  if (!AudioContext) return
  context ??= new AudioContext()
  if (context.state === 'suspended') context.resume()

  const now = context.currentTime
  const length = long ? 1.1 : 0.55

  // Soft at the start and end, so it doesn't click.
  const volume = context.createGain()
  volume.gain.setValueAtTime(0.0001, now)
  volume.gain.exponentialRampToValueAtTime(0.16, now + 0.04)
  volume.gain.setValueAtTime(0.16, now + length - 0.08)
  volume.gain.exponentialRampToValueAtTime(0.0001, now + length)

  // Takes the buzz off the sawtooth waves.
  const tone = context.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 1700
  tone.Q.value = 2

  tone.connect(volume).connect(context.destination)

  // Two horns a major third apart, a little out of tune like real ones.
  for (const pitch of [311, 392.5]) {
    const horn = context.createOscillator()
    horn.type = 'sawtooth'
    horn.frequency.setValueAtTime(pitch * 0.97, now)
    horn.frequency.linearRampToValueAtTime(pitch, now + 0.06)
    horn.connect(tone)
    horn.start(now)
    horn.stop(now + length + 0.02)
  }
}
