#pragma once
#include <cmath>
#include <bit>
#include <cstdint>
namespace robot_trig {
constexpr double D(uint64_t x){return std::bit_cast<double>(x);}
inline double sp(double x){double z=x*x;double p=std::fma(D(0x3ec71de3a556c734),z,D(0xbf2a01a01a01a01a));p=std::fma(p,z,D(0x3f81111111111111));p=std::fma(p,z,D(0xbfc5555555555555));return std::fma(p,z*x,x);}
inline double cp(double x){double z=x*x;double p=std::fma(D(0xbe927e4fb7789f5c),z,D(0x3efa01a01a01a019));p=std::fma(p,z,D(0xbf56c16c16c16c16));p=std::fma(p,z,D(0x3fa5555555555555));return std::fma(p,z*z,1.-.5*z);}
inline float trig(float a,bool cosine){double x=std::abs(double(a));if(x<0x1p-7){if(x<0x1p-13)return cosine?1.f:a;double q=double(a);return float(cosine?std::fma(-q,q*.5,1.):std::fma(-(q*q*q),1./6.,q));}int n=0;if(x>double(0.7853981633974483f)){n=int(std::fma(x,D(0x3fe45f306dc9c883),.5));x=std::fma(-double(n),D(0x3ff921fb54400000),x)-double(n)*D(0x3dd0b4611a626331);}
double y=(bool(n&1)^cosine)?cp(x):sp(x);if(cosine?((n+1)&2):(n&2))y=-y;if(!cosine&&a<0)y=-y;return float(y);}
}
