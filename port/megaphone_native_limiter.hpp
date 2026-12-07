#pragma once
#include "megaphone_native_limiter_statistics.hpp"
#include "native_constants.hpp"
#include <algorithm>
#include <cstddef>
namespace flamingo_port {
// Isolated reconstruction of FUN_180067710; postprocess remains separate.
class NativeMegaphoneLimiter {
  NativeLimiterStatistics statistics_;
public:
  void process(float* audio, std::size_t count) {
    const auto result=statistics_.process(audio,count);
    const float threshold=static_cast<float>(result.quantile)*native_constants::limiter_from_bin;
    const float gain=native_constants::limiter_input_gain;
    const float outputGain=0.65f; // Native FUN_180067610 initializes +0x54 from DAT_18013cd70 upper float
    for(std::size_t i=0;i<count;++i)
      audio[i]=std::clamp(audio[i]*gain,-threshold,threshold)*outputGain;
  }
};
}
