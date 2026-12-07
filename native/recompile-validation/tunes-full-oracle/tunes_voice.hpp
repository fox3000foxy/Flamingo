#pragma once
#include "tunes_spectral.hpp"
#include <vector>
#include <algorithm>
namespace tunes {
struct Voice {
 float frequency=0,smoothed=0,period=0,phase=0,ratio=1;
 std::vector<float> previous,current;
 explicit Voice(size_t n=3072):previous(n),current(n){}
 template<class Render> float next(int note,float base,float rate,float smoothing,float pitchScale,float pitchOffset,float sum,Render&& render){
 phase+=1.f;
 if(period<=phase){
 phase-=period;
 float f=std::exp2(float(note)/12.f)*base;
 float a=f;
 if(frequency!=0){float c=1.f/(smoothing*.001f*f*.5f+1.f);a=(f-frequency)*c+frequency;f=(a-smoothed)*c+smoothed;}
 frequency=a;smoothed=f;period=rate/f;ratio=std::exp2((float(note)*pitchScale+pitchOffset)/12.f);
 previous.swap(current);render(current,period);
 }
 int n=int(current.size());auto idx=[n](float x){int i=int(x)%n;return i<0?i+n:i;};
 return crossfade(previous[idx(phase*ratio)],current[idx((phase-period)*ratio+float(n))],phase,period,sum);
 }
};
}
