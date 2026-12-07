// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit installer; run in Node, never in the renderer.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const version='v0.1.5-profilage';
async function install(root){
 const os={win32:'win',linux:'linux',darwin:'osx'}[process.platform];
 if(!os||!['x64','arm64'].includes(process.arch)||os==='win'&&process.arch!=='x64')throw Error('Unsupported platform');
 const name='flamingo-'+os+'-'+process.arch+'.zip',base='https://github.com/fox3000foxy/Flamingo/releases/download/'+version+'/';
 async function get(file){const r=await fetch(base+file,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Download '+file+': '+r.status);return Buffer.from(await r.arrayBuffer())}
 const target=path.join(root,version), exe=process.platform==='win32'?'flamingo-server.exe':'flamingo-server';
 try { await fs.access(path.join(target,exe)); return target; } catch {}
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
   if(!/^(flamingo-server(?:\.exe)?|flamingo\.node|worker\.cjs|(?:lib)?onnxruntime[\w.\-]*\.(?:dll|so(?:\.\d+)*|dylib))$/.test(file))continue;
   if(files.has(file)||raw>100*1024*1024||zip.readUInt32LE(off)!==0x04034b50)throw Error('Invalid runtime entry');
   const start=off+30+zip.readUInt16LE(off+26)+zip.readUInt16LE(off+28),data=zip.subarray(start,start+size);
   const out=method===0?data:method===8?zlib.inflateRawSync(data,{maxOutputLength:100*1024*1024}):null;
   if(!out||out.length!==raw)throw Error('Invalid compressed entry');
   await fs.writeFile(path.join(stage,file),out,{flag:'wx'});files.add(file);
  }
  if(!files.has(exe))throw Error('Incomplete package');
  if(process.platform!=='win32')await fs.chmod(path.join(stage,exe),0o755);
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
const auxiliary = {
  "dsp/detector-window.bin": "df5f8d88e64a70f7618c585ac0a6486e80710ef533cec31c38bd60237db931df",
  "dsp/fft-twiddle.bin": "efd303a3e564e1d4a067f962e49af6b30597dcb80fb4a808240dc51bc8d87abb",
  "dsp/native-analysis.bin": "faee65c5088ec1bb30b7462bb624f8bab7bd87f3a8260e6d8a691e894f841f10",
  "dsp/native-fft-forward.bin": "884c271196eded4447195289c50c63b8184ca7c330d9a6d6e6785c7b0e617d96",
  "dsp/native-filter.bin": "944604cbea824ba2bc34ec62b62bf72d86b1aaf83c9aeff36579c4eb8af09f99",
  "dsp/native-overlap.bin": "e6146d3c8c5e7e96962802dc0583cc9addfc1f4c5e4a08b9b5fcc15d0e37d620",
  "dsp/native-res.bin": "669aa23f5dc97242bc31f2f13b1c52934e57d486e1ff67979979501d78a72a76",
  "dsp/native-rings.bin": "f37dca44ef78dc086e99bdf1cbf0b76990ccb1542725644dc653be6c42dda4e3",
  "dsp/native-tables.bin": "9c51324430bd1e01a354b1ca07f39af92b53c39f51c60830f7f5065eabf19c82",
  "dsp/tables.bin": "1876e557be1b34bb314af4894ba7d3ee434a49c043373bf8aa136157af50984c",

  "resampler-tables.bin": "fa2b7d385099e7a89d9e0d12ab4ae65f0006cc98617f9a186b78698520ed5780",
  "vector_01.f32": "77669934b2c3ab26c4c121817138723dd29dbec8446663479c8231539352695b",
  "vector_02.f32": "8f231feac6c23e4eaf4986e101e37d1007267bbe4801a3fa8c01bff167d1cd62",
  "vector_03.f32": "405f3adea839e9c14550c953e1f9dea4a31aab0b1fcaf47a57693999abaa2aca",
  "vector_04.f32": "fc283c8a8df99c41f221760d8fd99b3952460d682a072863cee14678ce9e85b3",
  "vector_05.f32": "0312ade51feee0f6986f5195a463f56f323b65a1ac2cba5e87491acc7cae0b85",
  "vector_06.f32": "74965d04a22448af2dc263ebaf3fa5502f86c38b8b77429882dfbc253041e393",
  "vector_07.f32": "6efb4904da704ec2eecd07975f30aa6ad2afe2e98640e38a6db745a79f96a633",
  "vector_08.f32": "24534d72a62b9bd4732bca2dcf58d26184379f2cabe1c9422acf4c2c157aa603",
  "vector_09.f32": "d7b25370b7754671eeb332af6380390c8dc5bd5ef067a354bda2432538394ab2"
};
async function installAuxiliary(root){
 await fs.mkdir(root,{recursive:true});
 for(const [name,expected] of Object.entries(auxiliary)){
  const target=path.join(root,name);
  await fs.mkdir(path.dirname(target),{recursive:true});
  try{if(crypto.createHash('sha256').update(await fs.readFile(target)).digest('hex')===expected)continue;}catch(e){if(e.code!=='ENOENT')throw e;}
  const response=await fetch('https://raw.githubusercontent.com/fox3000foxy/Flamingo/main/assets/'+name,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Asset '+name+': '+response.status);
  const data=Buffer.from(await response.arrayBuffer());
  if(crypto.createHash('sha256').update(data).digest('hex')!==expected)throw Error('Asset checksum mismatch: '+name);
  const stage=target+'.'+crypto.randomUUID()+'.part';
  try{await fs.writeFile(stage,data,{flag:'wx'});
  await fs.rename(stage,target);}finally{await fs.rm(stage,{force:true});}
 }
}
module.exports={install,installModels,installAuxiliary};
if(require.main===module)install(process.argv[2]||path.resolve('flamingo-runtime')).then(console.log,e=>{console.error(e);process.exitCode=1});
