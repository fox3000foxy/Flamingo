#pragma once
#include <array>
#include <cmath>
inline void spectral_rotation(std::array<float,7>* b,int n,float fft=6144.f,float hop=1440.f){
 float a=(.5f/fft)*hop*6.283185307179586f;
 float step=((1.5f/fft)-(.5f/fft))*hop*6.283185307179586f;
 float c=std::cos(a),s=std::sin(a),cs=std::cos(step),ss=std::sin(step);
 for(int j=0;j<n;j++){for(int k=2;k<=4;k+=2){float x=b[j][k],y=b[j][k+1];b[j][k]=x*c+(-s)*y;b[j][k+1]=x*s+c*y;}float t=c*ss;c=s*(-ss)+c*cs;s=s*cs+t;}
}
