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
module.exports={install};
if(require.main===module)install(process.argv[2]||path.resolve('flamingo-runtime')).then(console.log,e=>{console.error(e);process.exitCode=1});
