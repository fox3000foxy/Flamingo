#pragma once
#include <random>
#include <cmath>
#include <cstdint>
struct RobotModulator {
 std::mt19937 rng; float p,inc,prev,target,delta,base;
 float u(){return float(rng()>>8)*0x1p-24f;}
 RobotModulator(uint32_t seed=42,float rate=48000):rng(seed),base((.35f/rate)*2.f){
  u();u();u();p=u();inc=float(std::exp(double(u())-.5)*double(base));
  float v=u();prev=v<.5f?300.f:600.f;target=v<.5f?600.f:300.f;delta=target-prev;
 }
 float next(){float t=p,a=prev,d=delta;p+=inc;
 while(p>=1.f){p-=1.f;inc=float(std::exp(double(u())-.5)*double(base));prev=target;float v=(300.f-600.f)*u();target=prev<450.f?600.f+v:300.f-v;delta=target-prev;}
 return (3.f-(t+t))*(t*t)*d+a;
 }
};
