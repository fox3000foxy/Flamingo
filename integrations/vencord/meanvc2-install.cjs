// SPDX-License-Identifier: GPL-3.0-or-later
// Verified release asset installer; only flat, allowlisted archive entries.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {spawn} = require('node:child_process');
const version = 'v0.2.0-alpha.3';
const filename = 'flamingo-meanvc2-assets-v2.zip';
const sha256 = '65628c94d36452ca211e64f372a458edd3868c872a92d22a1d4ac0d955438c53';
const base = `https://github.com/fox3000foxy/Flamingo/releases/download/${version}/${filename}`;
const models = ['fbank','asr','gtm','dit','vocos'].map(n=>n+'.onnx');
const voices = ['skye','harper','sebastien','axel','quinn','justus','solara'].map(n=>n+'_speaker.npy');
const scripts = ['backend.py','stdio_server.py','onnx_stream.py','NOTICE','Apache-2.0.txt'];
const allowed = new Set([...models,...voices,...scripts]);
function run(cmd,args) { return new Promise((resolve,reject)=>{
 const p=spawn(cmd,args,{windowsHide:true,stdio:['ignore','ignore','pipe']});
 let stderr='';p.stderr.on('data',d=>{stderr=(stderr+String(d)).slice(-3000)});
 p.once('error',reject);p.once('close',code=>code===0?resolve():reject(Error(`${cmd} exited ${code}: ${stderr}`)));
});}
async function installMeanVC2(root) {
 const dest=path.join(root,'meanvc2-custom');
 const py=path.join(dest,'.venv',process.platform==='win32'?'Scripts':'bin',process.platform==='win32'?'python.exe':'python');
 try {await fs.access(path.join(dest,'.installed-v2'));await fs.access(py);return {dir:dest,python:py};}catch{}
 await fs.mkdir(dest,{recursive:true});
 const res=await fetch(base,{signal:AbortSignal.timeout(600000)});
 if(!res.ok)throw Error(`MeanVC2 download failed: HTTP ${res.status}`);
 const zip=Buffer.from(await res.arrayBuffer());
 if(crypto.createHash('sha256').update(zip).digest('hex')!==sha256)throw Error('MeanVC2 asset checksum mismatch');
 const end=zip.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
 if(end<0||end+22>zip.length)throw Error('Invalid MeanVC2 ZIP');
 const count=zip.readUInt16LE(end+10);let pos=zip.readUInt32LE(end+16);const seen=new Set();
 for(let i=0;i<count;i++){
  if(pos+46>zip.length||zip.readUInt32LE(pos)!==0x02014b50)throw Error('Invalid ZIP entry');
  const method=zip.readUInt16LE(pos+10),size=zip.readUInt32LE(pos+20),raw=zip.readUInt32LE(pos+24);
  const n=zip.readUInt16LE(pos+28),extra=zip.readUInt16LE(pos+30),comment=zip.readUInt16LE(pos+32),off=zip.readUInt32LE(pos+42);
  const name=zip.toString('utf8',pos+46,pos+46+n);pos+=46+n+extra+comment;
  if(!allowed.has(name)||seen.has(name)||raw>100*1024*1024||off+30>zip.length||zip.readUInt32LE(off)!==0x04034b50)throw Error('Unexpected MeanVC2 ZIP entry');
  const start=off+30+zip.readUInt16LE(off+26)+zip.readUInt16LE(off+28);
  if(start+size>zip.length)throw Error('Truncated MeanVC2 ZIP');
  const data=zip.subarray(start,start+size);
  const out=method===0?data:method===8?zlib.inflateRawSync(data,{maxOutputLength:100*1024*1024}):null;
  if(!out||out.length!==raw)throw Error('Invalid MeanVC2 archive data');
  const target=path.join(dest,models.includes(name)?'checkpoints':'',name);
  await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,out);seen.add(name);
 }
 if(seen.size!==allowed.size)throw Error('Incomplete MeanVC2 asset bundle');
 try {await fs.access(py);}catch{
  if(process.platform==='win32'){
   try{await run('py',['-3','-m','venv',path.join(dest,'.venv')]);}
   catch{await run('python',['-m','venv',path.join(dest,'.venv')]);}
  }else await run('python3',['-m','venv',path.join(dest,'.venv')]);
 }
 await run(py,['-m','pip','install','--disable-pip-version-check','numpy>=1.26,<3','scipy>=1.11,<2','onnxruntime>=1.19,<2']);
 await run(py,['-c','import numpy, scipy, onnxruntime']);
 await fs.writeFile(path.join(dest,'.installed-v2'),sha256+'\n');
 return {dir:dest,python:py};
}
module.exports={installMeanVC2};
