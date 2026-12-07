#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <stdexcept>
namespace flamingo_port {
// Confirmed unconditional tail of FUN_1800b48c0.
// Optional branches at offsets 0x17f0 and 0x1808 are NOT included.
struct PostprocessGain {
  float smooth1, smooth2;
  float unity, timeConstant, peakLimit;
  int sampleRate;
  PostprocessGain(int rate,float initial1,float initial2,float unityValue,float smoothingConstant,float limit)
    :smooth1(initial1),smooth2(initial2),unity(unityValue),timeConstant(smoothingConstant),peakLimit(limit),sampleRate(rate) {
    if(rate<=0 || unity<=0 || smoothingConstant<0 || limit<=0) throw std::invalid_argument("postprocess parameters");
  }
  void process(float* audio,std::size_t count) {
    const float alpha=unity/(static_cast<float>(sampleRate)*timeConstant+unity);
    for(std::size_t i=0;i<count;++i) {
      smooth1=(unity-smooth1)*alpha+smooth1;
      smooth2=(smooth1-smooth2)*alpha+smooth2;
      float gain=smooth2;
      const float magnitude=std::fabs(audio[i]);
      if(magnitude>0 && peakLimit<gain*magnitude) {
        gain=peakLimit/magnitude;
        smooth2=gain;
        smooth1=gain;
      }
      audio[i]*=gain;
    }
  }
};
}
