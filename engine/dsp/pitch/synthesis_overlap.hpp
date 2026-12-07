#pragma once
#include <cstddef>
inline void synthesis_overlap(float* ring,float* norm,const float* win,const float* aux,const float* time,std::size_t n,std::size_t fft,std::size_t shift,std::size_t analysis,std::size_t pos){
 long delta=long(shift)-long(analysis);
 for(long j=0;j<long(n);j++){
 auto k=(pos+j)%n;
 if(j>=delta&&j-delta<long(n))norm[k]=aux[j-delta]*win[j]*float(fft)+norm[k];
 if(j<long(shift))ring[k]=ring[k]-time[fft-shift+j]*win[j];
 else ring[k]=time[j-shift]*win[j]+ring[k];
 }
}
