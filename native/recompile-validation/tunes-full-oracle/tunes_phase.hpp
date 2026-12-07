#pragma once
#include <random>
#include "../robot-full-oracle/robot_trig.hpp"
#include <cmath>
#include <complex>
#include <cstdint>
#include <span>
namespace tunes {
struct PhaseModulation {
 std::mt19937 rng;
 explicit PhaseModulation(uint32_t seed=42):rng(seed){}
 float next(float& phase,size_t bin,float period,float depth,float length){
  uint32_t u=rng();
  float random=float(u>>8)*0x1p-24f;
  phase=((random*(depth+depth)-depth)*float(bin))*(period*.01f/length)+phase;
  phase-=std::floor(phase);
  return phase*6.283185307179586f;
 }
 void render(std::span<float> phase,std::span<const float> power,std::span<std::complex<float>> out,float period,float depth,float length){
  for(size_t j=0;j<out.size();j++){float angle=next(phase[j],j,period,depth,length),a=std::sqrt(power[j]);out[j]={a*robot_trig::trig(angle,true),a*robot_trig::trig(angle,false)};}
 }
};
}
