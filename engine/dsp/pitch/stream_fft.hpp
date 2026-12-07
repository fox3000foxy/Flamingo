#pragma once
#include "fft_radix4.hpp"
#include "ifft_pre.hpp"
#include <cstdio>
struct StreamFFT {float tw[2048],c[2048],s[2048],v[2],pre[6144],post[6144],scales[2],in[6144],out[6144];
void load(FILE*f){fread(tw,4,2048,f);fread(c,4,2048,f);fread(s,4,2048,f);fread(v,4,2,f);fread(pre,4,6144,f);fread(post,4,6144,f);fread(scales,4,2,f);}
void core(){for(int j=0;j<3;j++)fft4_recursive(in+j,in+3072+j,out+j*1024,out+3072+j*1024,1024,3,tw);
for(int j=0;j<2048;j++){float a=out[1024+j],b=out[4096+j];out[1024+j]=c[j]*a+s[j]*b;out[4096+j]=c[j]*b-s[j]*a;}
for(int j=0;j<1024;j++){float a=out[j],b=out[3072+j],c=out[1024+j],d=out[4096+j],e=out[2048+j],g=out[5120+j],u=c*v[0]+a,w=d*v[0]+b;out[j]=a+c+e;out[3072+j]=b+d+g;out[1024+j]=(u-d*v[1])+e*v[0]+g*v[1];out[4096+j]=((c*v[1]+w)-e*v[1])+g*v[0];out[2048+j]=(d*v[1]+u+e*v[0])-g*v[1];out[5120+j]=(w-c*v[1])+e*v[1]+g*v[0];}
}
void forward(float*raw){for(int j=0;j<3072;j++){float a=raw[2*j],b=raw[2*j+1],c=post[2*j],s=post[2*j+1];in[j]=a*c-b*s;in[3072+j]=b*c+a*s;}for(int j=3072;j<6144;j++)in[j]=-in[j];core();for(int j=3072;j<6144;j++)out[j]=-out[j];
for(int j=0;j<=1536;j++){int k=3071-j;float a=out[j],b=out[3072+j],x=out[k],y=out[3072+k],c=pre[2*j],s=pre[2*j+1];float r=(a+x)*scales[0],i=(b-y)*scales[1],dr=(a-x)*scales[0],si=(b+y)*scales[1];float u=c*dr+(-s)*si,v=c*si+s*dr;raw[2*j]=r+u;raw[2*j+1]=i+v;raw[2*k]=r-u;raw[2*k+1]=v-i;}}
void inverse(float*raw){ifft_pre(raw,pre,in,3072);core();for(int j=0;j<3072;j++){float a=out[j],b=out[3072+j],c=post[2*j],s=post[2*j+1];raw[2*j]=c*a+s*b;raw[2*j+1]=c*b+(-s)*a;}}
};