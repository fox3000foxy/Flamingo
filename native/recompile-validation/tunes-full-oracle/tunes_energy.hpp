#pragma once
#include "tunes_spectral.hpp"
#include "tunes_pow.hpp"
#include <vector>
namespace tunes {
inline void normalize_energy(std::span<const C> spectrum,std::span<float> power,std::span<float> broad,std::span<float> narrow,std::span<float> work,float rate,float length,float exponent=2.f){
 for(size_t j=0;j<power.size();j++){float a=spectrum[j].real(),b=spectrum[j].imag();power[j]=a*a+b*b;}
 envelope(power,broad,1.f/(length*200.f/rate+1.f));
 envelope(power,work,1.f/(length*400.f/rate+1.f));
 float alpha=1.f/(length*1500.f/rate+1.f);
 envelope(power,narrow,alpha);
 for(size_t j=0;j<power.size();j++)power[j]=native_pow(broad[j]/(work[j]+1e-30f),exponent)*power[j];
 envelope(power,work,alpha);
 for(size_t j=0;j<power.size();j++)power[j]=(narrow[j]/(work[j]+1e-30f))*power[j];
}
}
