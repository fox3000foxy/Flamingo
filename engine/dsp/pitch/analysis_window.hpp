#pragma once
#include <cstddef>
#include <algorithm>
inline void analysis_window(const float* ring,const float* win,float* time,size_t n,size_t w,size_t fft,size_t shift,size_t pos){
 std::fill(time,time+fft,0.f);
 size_t start=(2*n+pos-w)%n;
 for(size_t j=0;j<w;j++){float x=ring[(start+j)%n];if(j<shift)time[fft-shift+j]=-win[j]*x;else time[j-shift]=win[j]*x;}
}
