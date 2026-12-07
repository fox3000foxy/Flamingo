#pragma once
#include <array>
#include <vector>
#include <cstdint>
struct DeepReverb {
 struct Delay {std::vector<double> b; uint32_t pos=0,mask=0; int delay=0; void init(int d){delay=d;unsigned n=1;while(n<=unsigned(d+1))n*=2;b.assign(n,0);mask=n-1;} double push(double x){b[++pos&mask]=x;return b[(pos-delay)&mask];} double read(){return b[(pos-delay)&mask];} void write(double x){b[++pos&mask]=x;}};
 Delay lines[5][8];
 static constexpr int delays[5][8]={{1920,2093,2283,2489,2715,2961,3229,3521},{0,143,310,402,578,620,805,876},{5,68,179,187,240,331,396,429},{13,31,83,105,146,178,196,223},{12,26,44,54,63,87,95,115}};
 static constexpr int signs[4][8]={{1,0,0,0,0,1,1,1},{0,0,0,1,0,0,1,0},{0,0,1,0,1,1,0,1},{0,0,1,1,1,0,1,0}};
 DeepReverb(){for(int k=0;k<5;k++)for(int j=0;j<8;j++)lines[k][j].init(delays[k][j]);}
 float tick(float x){std::array<double,8> v;v.fill(x);for(int k=1;k<5;k++){for(int j=0;j<8;j++)v[j]=lines[k][j].push(v[j]);double a=v[0]+v[1],b=v[0]-v[1],c=v[2]+v[3],d=v[2]-v[3],e=v[4]+v[5],f=v[4]-v[5],g=v[6]+v[7],h=v[6]-v[7];double i=a+c,j=b+d,l=e+g,m=f+h;double n=a-c,o=b-d,p=e-g,q=f-h;v={i+l,j+m,n+p,o+q,i-l,j-m,n-p,o-q};for(int z=0;z<8;z++){v[z]*=0.35355339059327379;if(signs[k-1][z])v[z]=-v[z];}}
 std::array<double,8> w;for(int j=0;j<8;j++)w[j]=lines[0][j].read();double sum=w[0]+0.0;for(int j=1;j<8;j++)sum+=w[j];sum*=0.25;for(int j=0;j<8;j++)lines[0][j].write((w[j]-sum)*0.19054607179632474+v[j]);for(int j=0;j<8;j++)w[j]=double(x)*1.0+w[j]*0.3;sum=w[0];for(int j=1;j<8;j++)sum+=w[j];return float(sum)*0.125f;}
};
