#pragma once
#include <vector>
#include <array>
inline std::vector<std::array<float,2>> spectral_peaks(const float* v,const float* threshold,int n,float ratio,float knee,float fft){
 std::vector<std::array<float,2>> out;
 for(int i=0;i<n;++i){
  if(v[i]>threshold[i]){
   float weighted=0.f,total=0.f;
   do{weighted=weighted+float(i)*v[i];total=total+v[i];++i;}while(i<n&&v[i]>threshold[i]);
   float center=weighted/total;
   float f=(center+0.5f)/fft;
   f=f<=knee?ratio*f:(ratio-1.f)*knee+f;
   out.push_back({center,fft*f-0.5f});
  }
 }
 return out;
}
