// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit installer; run in Node, never in the renderer.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const version='v0.1.0';
async function install(root){
 const os={win32:'win',linux:'linux',darwin:'osx'}[process.platform];
 if(!os||!['x64','arm64'].includes(process.arch)||os==='win'&&process.arch!=='x64')throw Error('Unsupported platform');
 const name='flamingo-'+os+'-'+process.arch+'.zip',base='https://github.com/fox3000foxy/Flamingo/releases/download/'+version+'/';
 async function get(file){const r=await fetch(base+file,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Download '+file+': '+r.status);return Buffer.from(await r.arrayBuffer())}
 const target=path.join(root,version);
 try { await fs.access(path.join(target,'flamingo.node')); await fs.access(path.join(target,'worker.cjs')); return target; } catch {}
 const sums=(await get('SHA256SUMS')).toString('utf8');
 const expected=sums.split(/\r?\n/).map(x=>x.trim().split(/\s+/)).find(x=>x[1]===name)?.[0];
 const zip=await get(name);
 if(!expected||crypto.createHash('sha256').update(zip).digest('hex')!==expected)throw Error('Checksum mismatch');
 await fs.mkdir(root,{recursive:true});
 const stage=await fs.mkdtemp(path.join(root,'.install-'));
 try{
  // Read central directory, accept only flat regular runtime files.
  const end=zip.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
  if(end<0||end+22>zip.length)throw Error('Invalid ZIP');
  let pos=zip.readUInt32LE(end+16);const count=zip.readUInt16LE(end+10),files=new Set();
  for(let i=0;i<count;i++){
   if(zip.readUInt32LE(pos)!==0x02014b50)throw Error('Invalid central directory');
   const method=zip.readUInt16LE(pos+10),size=zip.readUInt32LE(pos+20),raw=zip.readUInt32LE(pos+24),n=zip.readUInt16LE(pos+28),extra=zip.readUInt16LE(pos+30),comment=zip.readUInt16LE(pos+32),off=zip.readUInt32LE(pos+42);
   const file=zip.toString('utf8',pos+46,pos+46+n);pos+=46+n+extra+comment;
   if(!/^(flamingo\.node|worker\.cjs|(?:lib)?onnxruntime[\w.\-]*\.(?:dll|so(?:\.\d+)*|dylib))$/.test(file))continue;
   if(files.has(file)||raw>100*1024*1024||zip.readUInt32LE(off)!==0x04034b50)throw Error('Invalid runtime entry');
   const start=off+30+zip.readUInt16LE(off+26)+zip.readUInt16LE(off+28),data=zip.subarray(start,start+size);
   const out=method===0?data:method===8?zlib.inflateRawSync(data,{maxOutputLength:100*1024*1024}):null;
   if(!out||out.length!==raw)throw Error('Invalid compressed entry');
   await fs.writeFile(path.join(stage,file),out,{flag:'wx'});files.add(file);
  }
  if(!files.has('flamingo.node')||!files.has('worker.cjs'))throw Error('Incomplete package');
  await fs.rename(stage,target);return target;
 }finally{await fs.rm(stage,{recursive:true,force:true})}
}
const models = {
  "asr_large": "https://cdn.discordapp.com/assets/content/6a2872a6ee54842f160b05ba2cbf0b37d328d71243f9f4e9ac33f50e793886b7.onnx",
  "pitch_small_3": "https://cdn.discordapp.com/assets/content/a9148eceeea48b1cc3c0ae66bec7c64de092f60e75506be135d2e439967d3e00.onnx",
  "vocoder_large_2": "https://cdn.discordapp.com/assets/content/d8d584b5161eaddee7bb621f37dc0a737486a4fe1f1c3a1548f6cddcc0f714b9.onnx",
  "energy_small_1": "https://cdn.discordapp.com/assets/content/da5d5c5cc5cbff87eaac96c5c7c291d3a506fb623bb13ee9bdcd9382e5d54666.onnx"
};
async function installModels(root) {
 const dir=path.join(root,'onnx');
 await fs.mkdir(dir,{recursive:true});
 for(const [name,url] of Object.entries(models)){
  const target=path.join(dir,name+'.onnx'), expected=url.split('/').pop().split('.')[0];
  async function digest(file){
   const hash=crypto.createHash('sha256');
   for await(const chunk of require('node:fs').createReadStream(file))hash.update(chunk);
   return hash.digest('hex');
  }
  try{if(await digest(target)===expected)continue;}catch(e){if(e.code!=='ENOENT')throw e;}
  const stage=target+'.'+crypto.randomUUID()+'.part';
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(600000)});
   if(!response.ok||!response.body)throw Error('Discord CDN '+name+': '+response.status);
   await require('node:stream/promises').pipeline(require('node:stream').Readable.fromWeb(response.body),require('node:fs').createWriteStream(stage,{flags:'wx'}));
   if(await digest(stage)!==expected)throw Error('ONNX checksum mismatch: '+name);
   await fs.rename(stage,target);
  }finally{await fs.rm(stage,{force:true});}
 }
}
module.exports={install,installModels};
if(require.main===module)install(process.argv[2]||path.resolve('flamingo-runtime')).then(console.log,e=>{console.error(e);process.exitCode=1});
