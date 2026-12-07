#pragma once
#include <array>
#include <vector>
#include <cstdint>
struct SpaceBunnyReverb {
 struct Delay {std::vector<double> b; uint32_t pos=0,mask=0; int delay=0; void init(int d){delay=d;unsigned n=1;while(n<=unsigned(d+1))n*=2;b.assign(n,0);mask=n-1;} double push(double x){b[++pos&mask]=x;return b[(pos-delay)&mask];} double read(){return b[(pos-delay)&mask];} void write(double x){b[++pos&mask]=x;}};
 Delay lines[5][8];
 static constexpr int delays[5][8]={{3600,3925,4281,4668,5091,5551,6054,6602},{0,268,581,753,1085,1164,1509,1643},{10,129,336,350,451,622,742,806},{25,59,156,197,274,335,367,419},{24,50,84,101,119,164,179,215}};
 static constexpr int signs[4][8]={{1,0,0,0,0,1,1,1},{0,0,0,1,0,0,1,0},{0,0,1,0,1,1,0,1},{0,0,1,1,1,0,1,0}};
 SpaceBunnyReverb(){for(int k=0;k<5;k++)for(int j=0;j<8;j++)lines[k][j].init(delays[k][j]);}
 float tick(float x){std::array<double,8> v;v.fill(x);for(int k=1;k<5;k++){for(int j=0;j<8;j++)v[j]=lines[k][j].push(v[j]);double a=v[0]+v[1],b=v[0]-v[1],c=v[2]+v[3],d=v[2]-v[3],e=v[4]+v[5],f=v[4]-v[5],g=v[6]+v[7],h=v[6]-v[7];double i=a+c,j=b+d,l=e+g,m=f+h;double n=a-c,o=b-d,p=e-g,q=f-h;v={i+l,j+m,n+p,o+q,i-l,j-m,n-p,o-q};for(int z=0;z<8;z++){v[z]*=0.35355339059327379;if(signs[k-1][z])v[z]=-v[z];}}
 std::array<double,8> w;for(int j=0;j<8;j++)w[j]=lines[0][j].read();double sum=w[0]+0.0;for(int j=1;j<8;j++)sum+=w[j];sum*=0.25;for(int j=0;j<8;j++)lines[0][j].write((w[j]-sum)*0.00042169650342858224+v[j]);for(int j=0;j<8;j++)w[j]=double(x)*1.0+w[j]*0.75;sum=w[0];for(int j=1;j<8;j++)sum+=w[j];return float(sum)*0.125f;}
};
