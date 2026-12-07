// SPDX-License-Identifier: GPL-3.0-or-later
const {parentPort,workerData:root}=require('node:worker_threads');
const {join}=require('node:path');
const engine=require(join(root,'flamingo.node'));
let session;
parentPort.on('message',({id,op,pcm})=>{
 try{
  if(op==='init'){
   if(session)engine.close(session);
   session=engine.create('skye',[join(root,'onnx'),join(root,'vector_05.f32'),join(root,'resampler-tables.bin')]);
   parentPort.postMessage({id,result:true});
  }else if(op==='process'){
   if(!session||!(pcm instanceof Float32Array)||pcm.length!==480)throw Error('Invalid session or block');
   engine.process(session,pcm);parentPort.postMessage({id,result:pcm},[pcm.buffer]);
  }else throw Error('Unknown operation');
 }catch(e){parentPort.postMessage({id,error:String(e)})}
});
