#pragma once
#include <cmath>
#include <algorithm>
#include <array>
inline void spectral_interp(std::array<float,7>* bins,const std::array<float,2>* map,std::array<float,3>* tmp,int n){
 for(int j=0;j<n;j++){
 float pos=map[j][0],weight=std::max(0.f,map[j][1]);int i=int(std::floor(pos));float t=pos-float(i);
 auto get=[&](int k,int f){return k>=0&&k<n?bins[k][f]:0.f;};
 auto lerp=[&](int f){float a=get(i,f),b=get(i+1,f);return (b-a)*t+a;};
 float power=weight*lerp(6),old=tmp[j][0];tmp[j]={power,lerp(0),lerp(1)};
 float a=tmp[j][1],b=tmp[j][2],c=lerp(2),d=lerp(3);
 float r=c*a+d*b,im=c*b-d*a,den=std::max(power,old)+1e-15f;
 float x=bins[j][4],y=bins[j][5];
 bins[j][4]=(x*r-im*y)/den;bins[j][5]=(x*im+r*y)/den;
 }
}
