import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const api = 'https://api.github.com/repos/b0nafid3/hanzi-garden-android/releases';
const apkLimit = 100*1024*1024;
const version = /^v?(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/;
const assetRoute = /^\/api\/updates\/assets\/([1-9]\d*)$/;

function reply(response, status, body) {
  response.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  response.end(JSON.stringify(body));
}

export function createUpdateProxy({token,allowed,fetchUpstream=fetch}) {
  let cached, cachedUntil = 0, refreshing;
  const github = {'Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28'};

  async function latest() {
    if (cached && Date.now()<cachedUntil) return cached;
    if (!refreshing) {
      refreshing = (async()=>{
        const response = await fetchUpstream(api+'/latest',{
          headers:{...github,'Accept':'application/vnd.github+json'},signal:AbortSignal.timeout(8000),redirect:'error',
        });
        if (!response.ok) throw new Error('Could not check the release');
        const release = await response.json();
        const apk = Array.isArray(release.assets) && release.assets.find(asset=>asset.name==='hanzi-garden.apk');
        if (release.draft || release.prerelease || !version.test(release.tag_name) ||
            !apk || apk.state!=='uploaded' || !/^sha256:[a-f0-9]{64}$/i.test(apk.digest) ||
            !Number.isSafeInteger(apk.id) || apk.id<1 || !Number.isSafeInteger(apk.size) || apk.size<1 || apk.size>apkLimit) {
          throw new Error('Release has no verified APK');
        }
        const { id,name,state,digest,size } = apk;
        cached = {tag_name:release.tag_name,body:String(release.body || '').slice(0,3000),assets:[{id,name,state,digest,size}]};
        cachedUntil = Date.now()+60000;
        return cached;
      })().finally(()=>{refreshing=undefined;});
    }
    return refreshing;
  }

  async function streamAsset(response, asset) {
    const signal = AbortSignal.timeout(90000);
    let file = await fetchUpstream(api+'/assets/'+asset.id,{
      headers:{...github,'Accept':'application/octet-stream'},redirect:'manual',signal,
    });
    if ([301,302,303,307,308].includes(file.status)) {
      const location = new URL(file.headers.get('location'));
      if (location.protocol!=='https:' || !location.hostname.endsWith('.githubusercontent.com') ||
          location.username || location.password) throw new Error('Invalid APK host');
      await file.body?.cancel();
      file = await fetchUpstream(location,{redirect:'error',signal});
    }
    if (!file.ok || !file.body || file.headers.get('content-type')?.includes('json')) throw new Error('APK unavailable');
    let received = 0;
    const sizeGuard = new Transform({
      transform(chunk,_encoding,done) {
        received += chunk.length;
        done(received>asset.size ? new Error('Unexpected APK size') : null,chunk);
      },
      flush(done) {done(received===asset.size ? null : new Error('Incomplete APK'));},
    });
    response.writeHead(200,{
      'Content-Type':'application/vnd.android.package-archive',
      'Content-Disposition':'attachment; filename="hanzi-garden.apk"',
      'Content-Length':asset.size,
      'Cache-Control':'no-store',
    });
    await pipeline(Readable.fromWeb(file.body),sizeGuard,response);
  }

  return async (request,response,path)=>{
    if (request.method==='OPTIONS') {response.writeHead(204);response.end();return;}
    if (request.method!=='GET') return reply(response,405,{error:'Use GET.'});
    if (!token) return reply(response,503,{error:'This server has no GitHub release access.'});
    if (!allowed(request)) return reply(response,401,{error:'Check your app access code.'});
    const id = assetRoute.exec(path)?.[1];
    if (!id && path!=='/api/updates/latest') return reply(response,404,{error:'Not found.'});
    try {
      const release = await latest();
      if (!id) return reply(response,200,release);
      const asset = release.assets[0];
      if (String(asset.id)!==id) return reply(response,404,{error:'Check for the latest update again.'});
      await streamAsset(response,asset);
    } catch {
      if (!response.headersSent) reply(response,502,{error:'Update service unavailable.'});
      else response.destroy();
    }
  };
}
