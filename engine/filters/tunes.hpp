#pragma once
#include <vector>
#include <fstream>
#include "postprocess_gain.hpp"
#include "../../native/recompile-validation/tunes-full-oracle/tunes_engine.hpp"
#include "../../native/recompile-validation/tunes-full-oracle/tunes_reverb.hpp"
#include <cstdio>
#include <cassert>
struct TunetronEffect {
 tunes::Engine e; TunesReverb rev; float p[10];
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};std::array<int,2>notes{3,10};
 bool load(char** argv){FILE*f=fopen(argv[1],"rb");if(!f)return false;bool ok=fread(e.window.data(),4,3072,f)==3072&&fread(e.rotation.data(),8,1536,f)==1536&&fread(e.twiddle.data(),8,1536,f)==1536&&fread(p,4,10,f)==10;fclose(f);if(!ok)return false;f=fopen(argv[2],"rb");if(!f)return false;uint64_t groups,n; if(fread(&groups,8,1,f)!=1){fclose(f);return false;}for(size_t j=0;j<groups;j++){if(fread(&n,8,1,f)!=1){fclose(f);return false;}for(size_t k=0;k<n;k++){std::array<double,9>a;if(fread(a.data(),8,9,f)!=9){fclose(f);return false;}e.filter.sections.push_back(a);}}fclose(f);return true;}
 void process(float* data){std::array<float,480>b;std::copy_n(data,480,b.data());e.process(b,notes,p[1],p[8],p[3],p[2]);for(auto &x:b)x=rev.tick(x);gain.process(b.data(),b.size());for(float x:b)assert(std::isfinite(x));std::copy_n(b.data(),480,data);}
};
