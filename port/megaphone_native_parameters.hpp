#pragma once
#include <algorithm>
#include <cmath>
#include <stdexcept>
namespace flamingo_port {
// Recovered from 0x18008a192..0x18008a1c9 (Windows x64 PE, 2025).
// Native performs float32 division, then converts to double before clamp.
inline double megaphoneNativeAngle(int sampleRate) {
  if (sampleRate <= 0) throw std::invalid_argument("sampleRate");
  const float normalized = 2000.0f / static_cast<float>(sampleRate);
  const double clamped = std::min(std::max(std::min(static_cast<double>(normalized), 0.4999), 1e-6), 0.45);
  return clamped * 6.283185307179586;
}
}
