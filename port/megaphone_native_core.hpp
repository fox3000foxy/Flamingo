#pragma once
#include <cmath>
#include <cstdint>
#include <vector>
#include <stdexcept>
#include "megaphone_native_parameters.hpp"
namespace flamingo_port {
// Reconstructed from Discord FUN_18008a420 and FUN_18008a0c0.
// This is the DSP core only: native limiter/postprocess and constructor angle
// still require independent verification before claiming one-to-one fidelity.
class MegaphoneNativeCore {
  double c1810_,c1818_,c1820_,c1828_,c1830_;
  double x1_=0,x2_=0,y1_=0,y2_=0;
  std::vector<double> ring_;
  std::uint32_t cursor_=0, mask_;
  int delay_;
public:
  MegaphoneNativeCore(int sampleRate, double angle)
      : ring_([&]{if(sampleRate<=0) throw std::invalid_argument("sampleRate");
          unsigned n=1;while(n<=static_cast<unsigned>(sampleRate*0.1)+1)n*=2;
          return n;}(),0.0), mask_(static_cast<std::uint32_t>(ring_.size()-1)),
        delay_(static_cast<int>(sampleRate*0.1)) {
    const double k=std::sin(angle)*1.8749999022111348;
    const double norm=1.0/(1.0+k);
    c1810_=-2.0*std::cos(angle)*norm;
    c1818_=(1.0-k)*norm;
    c1820_=k*norm;
    c1828_=0.0;
    c1830_=-k*norm;
  }
  explicit MegaphoneNativeCore(int sampleRate)
      : MegaphoneNativeCore(sampleRate, megaphoneNativeAngle(sampleRate)) {}
  void processCore(float* data,std::size_t count) {
    for(std::size_t i=0;i<count;++i) {
      const double x=static_cast<double>(data[i]);
      const double y=((x2_*c1830_+c1820_*x+c1828_*x1_)-c1810_*y1_)-y2_*c1818_;
      y2_=y1_;y1_=y;x2_=x1_;x1_=x;
      const double truncated=static_cast<double>(static_cast<float>(y));
      ++cursor_;ring_[cursor_&mask_]=truncated;
      const double delayed=ring_[(cursor_-static_cast<std::uint32_t>(delay_))&mask_];
      data[i]=static_cast<float>(delayed*0.20000000298023224+truncated);
    }
  }
};
}
