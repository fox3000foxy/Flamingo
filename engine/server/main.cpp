// SPDX-License-Identifier: GPL-3.0-or-later
#include "engine/api/flamingo.h"
#include <cstdio>
#include <cstring>
#include <chrono>
#include <array>
#include <vector>
#include <string>
#include <filesystem>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif
int main(int argc,char** argv) {
 if(argc==2 && std::strcmp(argv[1],"--version")==0){std::puts("Flamingo server protocol 1");return 0;}
 if(argc!=2){std::fprintf(stderr,"Usage: flamingo-server ASSET_ROOT\n");return 2;}
#ifdef _WIN32
 _setmode(_fileno(stdin),_O_BINARY); _setmode(_fileno(stdout),_O_BINARY);
#endif
 auto root=std::filesystem::path(argv[1]);
 auto a=(root/"onnx").string(),b=(root/"vector_05.f32").string(),c=(root/"resampler-tables.bin").string();
 const char* paths[]={a.c_str(),b.c_str(),c.c_str()};
 auto* session=flamingo_create("skye",paths,3);
 if(!session){std::fprintf(stderr,"Session initialization failed\n");return 3;}
 std::fwrite("FLM1",1,4,stdout);std::fflush(stdout);
 std::array<float,7680> pcm{};
 flamingo_session* dsp=nullptr; unsigned last=0;
 unsigned count;
 while(std::fread(&count,4,1,stdin)==1){
  if(count==0)break;
  unsigned effect=count>>24; count &= 0xffffff;
  if(effect>14)break;
  if(effect!=last){
   flamingo_destroy(dsp);dsp=nullptr;last=effect;
   const char* names[]={"skye","cave","megaphone","space-bunny","robot","deepfried","villain","ghost","tunes","harper","sebastien","axel","quinn","justus","solara"};
   std::vector<std::string> files;
   if(effect>=3 && effect<=6){
    for(auto name:{"native-fft-forward.bin","native-analysis.bin","native-overlap.bin","native-rings.bin"})files.push_back((root/"dsp"/name).string());
    if(effect==4)files.push_back((root/"dsp"/"native-res.bin").string());
    if(effect==6)for(auto name:{"fft-twiddle.bin","detector-window.bin"})files.push_back((root/"dsp"/name).string());
   }
   if(effect==7)files.push_back((root/"dsp"/"tables.bin").string());
   if(effect==8)for(auto name:{"native-tables.bin","native-filter.bin"})files.push_back((root/"dsp"/name).string());
   std::vector<const char*> args;for(auto& file:files)args.push_back(file.c_str());
   if(effect>=9){
    const char* vectors[]={"vector_01.f32","vector_02.f32","vector_03.f32","vector_04.f32","vector_06.f32","vector_07.f32"};
    auto embedding=(root/vectors[effect-9]).string();
    const char* neuralPaths[]={a.c_str(),embedding.c_str(),c.c_str()};
    dsp=flamingo_create(names[effect],neuralPaths,3);
   } else if(effect)dsp=flamingo_create(names[effect],args.data(),args.size());
  }
  auto* active=effect?dsp:session; if(!active)break;
  if(count>pcm.size() || count%480 || std::fread(pcm.data(),4,count,stdin)!=count)break;
  auto t=std::chrono::steady_clock::now();
  bool ok=true;
  for(unsigned i=0;i<count;i+=480)if(flamingo_process(active,pcm.data()+i,480)!=0){ok=false;break;}
  if(!ok)break;
  float ms=std::chrono::duration<float,std::milli>(std::chrono::steady_clock::now()-t).count();
  if(std::fwrite(&count,4,1,stdout)!=1 || std::fwrite(&ms,4,1,stdout)!=1 || std::fwrite(pcm.data(),4,count,stdout)!=count || std::fflush(stdout)!=0)break;
 }
 flamingo_destroy(dsp);
 flamingo_destroy(session);
 return 0;
}
