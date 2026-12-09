// SPDX-License-Identifier: CC0-1.0
// Original synthesized cues. No recordings, samples, or network requests.
const soundPatterns = {
  tap: [[530,0,.042]],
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
        gain.gain.exponentialRampToValueAtTime(name==='tap' ? 0.04 : 0.075,start+0.008);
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


// Listen at the document so newly rendered controls get the same feedback.
document.addEventListener('click',event=>{
  const control = event.target.closest?.('button, summary, input[type="checkbox"], [role="button"]');
  if (!control || control.matches(':disabled, [aria-disabled="true"]') || control.id==='sounds') return;
  const action = control.dataset.action;
  const ownCue = action==='continue-result' || action==='check-choice' || action==='check-built' || action==='pinyin-choose' ||
    (control.type==='submit' && control.form?.id==='quiz-form' && !control.form.querySelector('input:invalid'));
  if (!ownCue) playCue('tap');
});
document.addEventListener('change',event=>{
  if (event.target.matches('select')) playCue('tap');
});
