#pragma once
#include <array>
#include <vector>
#include <algorithm>
#include <cmath>
inline void spectral_map(const std::vector<std::array<float,2>>& p,std::array<float,2>* out,int n){
 if(p.empty()){for(int j=0;j<n;j++)out[j]={float(j),1.f};return;}
 for(int j=0;j<std::min(n,int(std::ceil(p[0][1])));j++)out[j]={float(j)+(p[0][0]-p[0][1]),1.f};
 for(size_t k=1;k<p.size();k++){
  float a=p[k-1][0],b=p[k-1][1],c=p[k][0],d=p[k][1];
  float inv=1.f/(d-b),delta=((c-d)-a)+b;
  for(int j=std::max(0,int(std::ceil(b)));j<std::min(n,int(std::ceil(d)));j++){
   float t=(float(j)-b)*inv;
   out[j]={t*t*(3.f-(t+t))*delta+((a-b)+float(j)),t*6.f*(1.f-t)*(inv*delta)+1.f};
  }
 }
 float a=p.back()[0],b=p.back()[1];
 for(int j=std::max(0,int(b));j<n;j++)out[j]={float(j)+(a-b),1.f};
}
