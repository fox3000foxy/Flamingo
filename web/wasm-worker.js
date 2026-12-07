importScripts('flamingo.js');
const common=['native-fft-forward.bin','native-analysis.bin','native-overlap.bin','native-rings.bin'];
const specs={cave:[],megaphone:[],'space-bunny':common,robot:[...common,'native-res.bin'],deepfried:common,villain:[...common,'fft-twiddle.bin','detector-window.bin'],ghost:['tables.bin'],tunes:['native-tables.bin','native-filter.bin']};
let mod;
onmessage=async({data:{effect,input}})=>{let session=0,buf=0,ptr=0,strings=[];try{
 if(!Object.hasOwn(specs,effect))throw Error('DSP filter required');
 mod??=await createFlamingo();const m=mod;
 const paths=specs[effect];
 for(const name of paths){if(!m.FS.analyzePath('/'+name).exists){const r=await fetch('tables/'+name);if(!r.ok)throw Error('Missing '+name);m.FS.writeFile('/'+name,new Uint8Array(await r.arrayBuffer()))}}
 ptr=m._malloc(Math.max(4,paths.length*4));
 for(let i=0;i<paths.length;i++){const s='/'+paths[i],a=m._malloc(m.lengthBytesUTF8(s)+1);strings.push(a);m.stringToUTF8(s,a,m.lengthBytesUTF8(s)+1);m.HEAPU32[(ptr>>2)+i]=a}
 session=m.ccall('flamingo_create','number',['string','number','number'],[effect,ptr,paths.length]);if(!session)throw Error('Session creation failed');
 buf=m._malloc(480*4);const x=new Float32Array(input),y=new Float32Array(Math.ceil(x.length/480)*480);
 for(let i=0;i<y.length;i+=480){m.HEAPF32.fill(0,buf>>2,(buf>>2)+480);m.HEAPF32.set(x.subarray(i,i+480),buf>>2);if(m._flamingo_process(session,buf,480))throw Error('Processing failed');y.set(m.HEAPF32.subarray(buf>>2,(buf>>2)+480),i)}
 postMessage({output:y.buffer},[y.buffer]);
 }catch(e){postMessage({error:String(e)})}finally{if(mod){if(session)mod._flamingo_destroy(session);if(buf)mod._free(buf);if(ptr)mod._free(ptr);for(const s of strings)mod._free(s)}}};
