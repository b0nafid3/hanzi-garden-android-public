import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createUpdateProxy } from '../server/release-updates.mjs';

const source = readFileSync(new URL('../app/updates.js',import.meta.url),'utf8');
const {isNewerRelease,apkForRelease} = runInNewContext(
  source+'\n({isNewerRelease,apkForRelease})',
  {document:{addEventListener(){}},window:{addEventListener(){}}}
);
const bytes = Buffer.from('test APK stream');
const asset = {
  id:42,name:'hanzi-garden.apk',state:'uploaded',size:bytes.length,
  digest:'sha256:'+createHash('sha256').update(bytes).digest('hex'),
  browser_download_url:'https://github.com/b0nafid3/hanzi-garden-android-public/releases/download/v1.6.0/hanzi-garden.apk',
};
const release = {tag_name:'v1.6.0',body:'What changed',assets:[asset]};

test('release checks only accept a newer stable version from the configured feed',()=>{
  assert.ok(isNewerRelease('v1.10.0','1.9.2'));
  assert.ok(!isNewerRelease('v1.4.0','1.5.0'));
  assert.ok(!isNewerRelease('v1.5.0','1.5.0'));
  assert.ok(!isNewerRelease('v1.6.0-beta.1','1.5.0'));
  assert.equal(apkForRelease(release).url,asset.browser_download_url);
  assert.equal(apkForRelease(release,'https://tutor.example').url,'https://tutor.example/api/updates/assets/42');
  assert.equal(apkForRelease({...release,prerelease:true}),null);
  assert.equal(apkForRelease({...release,assets:[{...asset,digest:''}]}),null);
  assert.equal(apkForRelease({...release,assets:[{...asset,browser_download_url:'https://other.example/app.apk'}]}),null);
});

test('the private proxy gates releases, streams the APK, and keeps its token away from the CDN',async t=>{
  const calls = [];
  const mockFetch = async (url,options)=>{
    calls.push({url:String(url),auth:options.headers?.Authorization});
    if (String(url).endsWith('/latest')) return Response.json(release);
    if (String(url).endsWith('/assets/42')) {
      return new Response(null,{status:302,headers:{Location:'https://release-assets.githubusercontent.com/apk'}});
    }
    return new Response(bytes);
  };
  const handler = createUpdateProxy({
    token:'server-only',allowed:request=>request.headers.authorization==='Bearer learner-code',fetchUpstream:mockFetch,
  });
  const server = createServer((req,res)=>handler(req,res,req.url));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base = 'http://127.0.0.1:'+server.address().port+'/api/updates';
  const headers = {Authorization:'Bearer learner-code'};
  assert.equal((await fetch(base+'/latest')).status,401);
  const manifest = await (await fetch(base+'/latest',{headers})).json();
  assert.equal(manifest.assets[0].digest,asset.digest);
  assert.equal(manifest.assets[0].browser_download_url,undefined);
  assert.equal((await fetch(base+'/assets/43',{headers})).status,404);
  const result = await fetch(base+'/assets/42',{headers});
  assert.equal(result.status,200);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),bytes);
  assert.deepEqual(calls.map(call=>call.auth),['Bearer server-only','Bearer server-only',undefined]);
});
