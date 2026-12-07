#pragma once
#include <bit>
#include <cmath>
#include <algorithm>
#include <array>
#include "spectral_envelope.hpp"
inline void villain_envelope(std::array<float,7>* bins,float* env,int n,float ratio,float knee,float scale,float inv,float step,bool enabled){
 for(int j=0;j<n;j++)env[j]=std::sqrt(bins[j][6]);env[n]=0;
 spectral_envelope_smooth(env,n,float(n*2)*step-.5f);
 for(int j=0;j<n;j++){float f=(float(j)+.5f)/float(n*2);if(enabled)f=f<=knee?f*ratio:f+(ratio-1.f)*knee;float v=inv*f;float pos=(v>knee?(1.f-scale)*knee+f:v)*float(n*2)-.5f;float x=0;if(pos>=0){pos=std::min(pos,float(n));int i=int(std::floor(pos));x=i==n?env[n]:(env[i+1]-env[i])*(pos-float(i))+env[i];}x/=env[j]+std::bit_cast<float>(0x0da24260u);bins[j][6]=bins[j][6]*(x*x);}
}
