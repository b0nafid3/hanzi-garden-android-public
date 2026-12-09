// SPDX-License-Identifier: CC0-1.0
// Original synthesized cues. No recordings, samples, or network requests.
const soundPatterns = {
  correct: [[440,0,.09],[660,.071,.13]],
  retry: [[330,0,.09],[294,.066,.14]],
  complete: [[392,0,.12],[523,.077,.13],[659,.155,.17]],
  continue: [[587,0,.13],[784,.037,.13],[988,.085,.17]],
};
let soundContext;
function playCue(name) {
  if (!state.sounds) return Promise.resolve(false);
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || !soundPatterns[name]) return Promise.resolve(false);
  try {
    soundContext ??= new Audio();
    const ready = soundContext.state==='running' ? Promise.resolve() : soundContext.resume();
    return ready.then(()=>{
      const now = soundContext.currentTime;
      for (const [frequency,delay,duration] of soundPatterns[name]) {
        const oscillator = soundContext.createOscillator();
        const gain = soundContext.createGain();
        const start = now+delay;
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001,start);
        gain.gain.exponentialRampToValueAtTime(0.075,start+0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);
        oscillator.connect(gain);
        gain.connect(soundContext.destination);
        oscillator.start(start);
        oscillator.stop(start+duration+0.01);
      }
      return true;
    }).catch(()=>false);
  } catch {
    return Promise.resolve(false);
  }
}
