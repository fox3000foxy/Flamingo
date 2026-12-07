#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
namespace flamingo_port {
// Isolated first stage of FUN_180067710: maximum absolute float32 sample.
// The remaining histogram, quantile and gain stages are not implemented here.
inline float nativeLimiterBlockPeak(const float* samples, std::size_t count) {
  float peak = 0.0f;
  for (std::size_t i=0;i<count;++i) {
    std::uint32_t bits;
    std::memcpy(&bits, samples+i, sizeof(bits));
    bits &= 0x7fffffffU;
    float magnitude;
    std::memcpy(&magnitude, &bits, sizeof(magnitude));
    if (magnitude > peak) peak=magnitude;
  }
  return std::min(peak,1.0f);
}
}
