#pragma once
#include <vector>
#include <fstream>
#include "../../native/recompile-validation/ghost-full-oracle/../tunes-full-oracle/tunes_pow.hpp"
#include <vector>
#include <cstdio>
#include <bit>
#include <cstdint>
struct Bank{float weight,gain,spread,inject;int offset,cursor=0;std::vector<std::vector<float>> ring;Bank(float w,float g,float s,float i,int o):weight(w),gain(g),spread(o?0.000800000038f:0.00315f),inject(i*i),offset(o),ring(50+o,std::vector<float>(1536)){}float read(int j){int k=int(float(j)/gain);return k<1536?ring[cursor][k]:0.f;}void update(float*p){for(int j=0;j<1536;j++)ring[cursor][j]=p[j]*inject;cursor=(cursor+1)%ring.size();for(int k=0;k<50;k++){float c=tunes::native_pow(float(k)/float(ring.size()),weight)*spread;auto &r=ring[(cursor+offset+k)%ring.size()];for(int j=0;j<1536;j++)r[j]=p[j]*c+r[j];}}};

#include "../../native/recompile-validation/ghost-full-oracle/../tunes-full-oracle/tunes_fft.hpp"
#include "../../native/recompile-validation/ghost-full-oracle/../tunes-full-oracle/tunes_spectral.hpp"
#include "../../native/recompile-validation/ghost-full-oracle/../robot-full-oracle/robot_trig.hpp"
#include "../../native/recompile-validation/ghost-full-oracle/../../../port/postprocess_gain.hpp"
#include <random>
#include "../../native/recompile-validation/ghost-full-oracle/ghost_reverb.hpp"
namespace ghost_filter {
using namespace tunes;
struct GhostFilter {
 Bank a{6,1.08f,.15f,.30f,0},b{3,.85f,.10f,.05f,40};
 std::vector<C> r,w,z,sp; float win[3072],in[8192]={},out[4096]={},p[1536],h[1536],frame[3072];
 std::mt19937 rng{5489};float adapt=1;int ip=0,op=0,t=-1;
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};GhostReverb rev;
 bool load(char** argv){FILE*f=fopen(argv[1],"rb");if(!f)return false;uint64_t n;if(fread(&n,8,1,f)!=1||n!=1536){fclose(f);return false;}r.resize(n);w.resize(n);z.resize(n);sp.resize(n);bool ok=fread(r.data(),8,n,f)==n&&fread(w.data(),8,n,f)==n&&fread(win,4,3072,f)==3072;fclose(f);return ok;}
 void process(float* bfr){for(int j=0;j<480;j++)in[(ip+j)&8191]=bfr[j];while(t<479){for(int j=0;j<3072;j++)frame[j]=in[(ip+t-2400+1+j)&8191]*win[j];for(int j=0;j<1536;j++)z[j]=C(frame[2*j],frame[2*j+1])*r[j];fft(z,false);unpack(z,w,sp);float ep=0,eh=0;for(int j=0;j<1536;j++){p[j]=sp[j].real()*sp[j].real()+sp[j].imag()*sp[j].imag();h[j]=a.read(j)+b.read(j);ep+=p[j];eh+=h[j];}adapt=(1.f-adapt)*.033816427f+adapt;if(eh*.25f<ep)adapt=1;for(int j=0;j<1536;j++){float angle=float(rng()>>8)*0x1p-24f*6.283185307179586f,amp=std::sqrt(h[j]*adapt*adapt),freq=float(48000*j/3072)/150.f;freq*=freq;freq/=freq+1.f;sp[j]={(sp[j].real()*0.f)*freq+amp*robot_trig::trig(angle,true)*4.f,(sp[j].imag()*0.f)*freq+amp*robot_trig::trig(angle,false)*4.f};}a.update(p);b.update(p);pack(sp,w,z);fft(z,true);for(int j=0;j<1536;j++){C v=z[j]*std::conj(r[j]);frame[2*j]=v.real()*(1.f/3072)*win[2*j];frame[2*j+1]=v.imag()*(1.f/3072)*win[2*j+1];}int start=t+op+1;for(int j=2400;j<3240;j++)out[(start+j)&4095]=0;for(int j=0;j<2400;j++)out[(start+j)&4095]+=frame[j];t+=840;}for(int j=0;j<480;j++)bfr[j]=out[(op+j)&4095];ip+=480;op+=480;t-=480;for(int j=0;j<480;j++)bfr[j]=rev.tick(bfr[j]);gain.process(bfr,480);}
};
}
