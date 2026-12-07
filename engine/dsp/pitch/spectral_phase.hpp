#pragma once
#include <array>
#include <cmath>
inline void spectral_phase(std::array<float,7>* b,const std::array<float,2>* m,const std::array<float,3>* t,int n,int hop=4,float temporal=.5f){
 for(int j=0;j<n;j++){
 float r=0,im=0;
 auto interp=[&](float p){int i=int(std::floor(p));float f=p-float(i);std::array<float,2> v{};for(int k=0;k<2;k++){float a=i>=0&&i<n?b[i][k]:0.f,c=i+1>=0&&i+1<n?b[i+1][k]:0.f;v[k]=(c-a)*f+a;}return v;};
 if(j>0){
 auto v=interp(m[j][0]-temporal);
 float x=v[0]*t[j][1]+v[1]*t[j][2],y=v[0]*t[j][2]-v[1]*t[j][1];
 r=b[j-1][4]*x-y*b[j-1][5];im=b[j-1][4]*y+x*b[j-1][5];
 if(j>=hop){v=interp(m[j][0]-temporal*float(hop));x=v[0]*t[j][1]+t[j][2]*v[1];y=v[0]*t[j][2]-t[j][1]*v[1];r=r+(b[j-hop][4]*x-y*b[j-hop][5]);im=im+(b[j-hop][4]*y+x*b[j-hop][5]);}
 }
 if(j<n-1){
 auto add=[&](int k,float p){auto v=interp(p);float x=v[0]*t[k][1]+t[k][2]*v[1],y=v[0]*t[k][2]-v[1]*t[k][1];r=r+(x*b[k][4]+y*b[k][5]);im=im+(x*b[k][5]-y*b[k][4]);};
 add(j+1,m[j+1][0]-temporal);
 if(j<n-hop)add(j+hop,m[j+hop][0]-temporal*float(hop));
 }
 float power=r*r+im*im;if(power<=1e-15f){r=t[j][1];im=t[j][2];power=r*r+im*im+1e-15f;}
 float scale=std::sqrt(t[j][0]/power);b[j][4]=r*scale;b[j][5]=im*scale;
 }
}
