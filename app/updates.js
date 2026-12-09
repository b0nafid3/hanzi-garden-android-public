const releaseRepository = 'b0nafid3/hanzi-garden-android-public';
const releaseFeed = 'https://api.github.com/repos/'+releaseRepository+'/releases/latest';
const updateInterval = 5*60*1000;
const apkLimit = 100*1024*1024;
let lastUpdateCheck = 0;
let checkingUpdate = false;
let pendingUpdate = null;
let downloadingUpdate = false;

function releaseVersion(value) {
  const match = /^v?(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/.exec(value);
  return match?.slice(1).map(Number) || null;
}

function isNewerRelease(candidate, installed) {
  const available = releaseVersion(candidate);
  const current = releaseVersion(installed);
  if (!available || !current) return false;
  const index = available.findIndex((value,i)=>value!==current[i]);
  return index>=0 && available[index]>current[index];
}

function apkForRelease(release, proxy = '') {
  if (release.draft || release.prerelease || !releaseVersion(release.tag_name)) return null;
  const asset = Array.isArray(release.assets) && release.assets.find(item=>item.name==='hanzi-garden.apk' && item.state==='uploaded');
  if (!asset || !/^sha256:[a-f0-9]{64}$/i.test(asset.digest) ||
      !Number.isSafeInteger(asset.size) || asset.size<1 || asset.size>apkLimit) return null;
  const publicUrl = 'https://github.com/'+releaseRepository+'/releases/download/'+release.tag_name+'/hanzi-garden.apk';
  if ((!proxy && asset.browser_download_url!==publicUrl) || (proxy && (!Number.isSafeInteger(asset.id) || asset.id<=0))) return null;
  return {
    tag:release.tag_name,
    url:proxy ? proxy+'/api/updates/assets/'+asset.id : publicUrl,
    digest:asset.digest.slice(7).toLowerCase(),
    size:asset.size,
    notes:typeof release.body==='string' ? release.body.trim().split('\n').slice(0,6).join('\n').slice(0,600) : '',
  };
}

async function fetchRelease(url, headers) {
  const abort = new AbortController();
  const timeout = setTimeout(()=>abort.abort(),8000);
  try {
    const response = await fetch(url,{headers,cache:'no-store',signal:abort.signal});
    if (!response.ok) throw new Error('Release feed unavailable');
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function checkForUpdate(manual = false) {
  if (!window.Garden?.versionName || (document.hidden && !manual) || downloadingUpdate) return;
  if (checkingUpdate) {
    if (manual) toast('Checking for updates…');
    return;
  }
  if (!manual && Date.now()-lastUpdateCheck<updateInterval) return;
  checkingUpdate = true;
  lastUpdateCheck = Date.now();
  const installed = Garden.versionName();
  try {
    let release, endpoint = '', access = '';
    try {
      release = await fetchRelease(releaseFeed,{'Accept':'application/vnd.github+json'});
    } catch (error) {
      if (!state.endpoint || !state.access) throw error;
      endpoint = state.endpoint;
      access = state.access;
      release = await fetchRelease(endpoint+'/api/updates/latest',{'Authorization':'Bearer '+access});
    }
    const update = apkForRelease(release,endpoint);
    if (!update) throw new Error('No verified APK on the latest release');
    if (!isNewerRelease(update.tag,installed)) {
      if (manual) toast('Hanzi Garden is up to date.');
      return;
    }
    if (!manual && state.declinedUpdate===update.tag) return;
    if (!manual && pendingUpdate?.tag===update.tag) { presentUpdate(); return; }
    pendingUpdate = {...update,access,manual};
    presentUpdate();
  } catch {
    if (manual) toast('Could not check for updates. Install the latest release from GitHub or check your update server connection.');
  } finally {
    checkingUpdate = false;
  }
}

function presentUpdate() {
  const dialog = $('update-dialog');
  if (!pendingUpdate || !dialog || dialog.open || $('path-preview')?.open || document.hidden) return;
  if (!pendingUpdate.manual && ['quiz','study'].includes(page)) return;
  const current = pendingUpdate;
  dialog.innerHTML = `<div class="update-copy"><p class="eyebrow">Hanzi Garden ${esc(current.tag)}</p>
    <h2 id="update-title">Update available</h2>
    <p>Download the new version, then confirm installation in Android. Your study progress stays on this device.</p>
    ${current.notes ? `<details><summary>What’s new</summary><div class="update-notes">${esc(current.notes)}</div></details>` : ''}
    <div class="update-actions">${button('Decline','decline-update','','ghost')}${button('Download update','accept-update','','primary')}</div></div>`;
  dialog.showModal();
}

function declineUpdate() {
  if (pendingUpdate) {
    state.declinedUpdate = pendingUpdate.tag;
    save();
  }
  pendingUpdate = null;
  $('update-dialog').close();
}

function acceptUpdate() {
  if (!pendingUpdate || downloadingUpdate) return;
  const update = pendingUpdate;
  pendingUpdate = null;
  downloadingUpdate = true;
  $('update-dialog').close();
  toast('Downloading update…');
  try {
    Garden.downloadUpdate(update.url,update.access,update.digest,update.size);
  } catch {
    window.gardenUpdateStatus('Could not start the update download.');
  }
}

window.gardenCheckForUpdates = () => checkForUpdate();
window.gardenUpdateStatus = message => {downloadingUpdate=false;toast(message);};
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden) { presentUpdate(); checkForUpdate(); }
});
document.addEventListener('close',event=>{if (event.target.id==='path-preview') presentUpdate();},true);
window.addEventListener('DOMContentLoaded',()=>{
  $('update-dialog').addEventListener('cancel',event=>{event.preventDefault();declineUpdate();});
  checkForUpdate();
  setInterval(()=>checkForUpdate(),updateInterval);
});
