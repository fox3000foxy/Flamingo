#pragma once
#include <complex>
#include <span>
#include <cmath>
namespace tunes {
using C=std::complex<float>;
inline void unpack(std::span<const C> z,std::span<const C> w,std::span<C> out){
 for(size_t j=0;j<=z.size()/2;j++){size_t k=z.size()-1-j;float a=z[j].real(),b=z[j].imag(),c=z[k].real(),d=z[k].imag();
 float x=(a+c)*.5f,y=(b-d)*.5f,u=(a-c)*.5f,v=(b+d)*.5f;
 float r=u*w[j].real()-v*w[j].imag(),i=u*w[j].imag()+v*w[j].real();
 out[j]={x+r,y+i};out[k]={x-r,-(y-i)};}
}
inline void pack(std::span<const C> z,std::span<const C> w,std::span<C> out){
 for(size_t j=0;j<=z.size()/2;j++){size_t k=z.size()-1-j;float a=z[j].real(),b=z[j].imag(),c=z[k].real(),d=z[k].imag();
 float x=c+a,y=b-d,u=a-c,v=d+b;
 float r=w[j].real()*u+w[j].imag()*v,i=w[j].real()*v-w[j].imag()*u;
 out[j]={x+r,y+i};out[k]={x-r,-(y-i)};}
}
inline void envelope(std::span<const float> power,std::span<float> out,float alpha){
 float s=0;for(size_t j=power.size();j-->1;){s=(float(j)*power[j]-s)*alpha+s;out[j]=s;}
 for(size_t j=0;j<power.size();j++){s=s+(out[j]-s)*alpha;out[j]=s;}
}
inline float crossfade(float previous,float current,float phase,float period,float sum){
 float t=phase/period;float w=(3.f-(t+t))*t*t;
 sum=(1.f-w)*previous+sum;return sum-w*current;
}
}
