#pragma once
#include "limiter_history.hpp"
#include "megaphone_native_limiter_peak.hpp"
#include <algorithm>
#include <cstddef>
#include <cstdint>
namespace flamingo_port {
// Isolated FUN_180067710 peak -> 128-bin conversion -> history quantile.
// Does not implement the final signed gain/clip or postprocessing.
class NativeLimiterStatistics {
  LimiterHistory history_ = LimiterHistory::fromNativeConstructor();
public:
  struct Result {std::uint32_t bin; std::size_t quantile; float peak;};
  Result process(const float* samples,std::size_t count) {
    const float peak=nativeLimiterBlockPeak(samples,count);
    const auto bin=static_cast<std::uint32_t>(peak*128.0f);
    history_.push(bin);
    return {bin,history_.quantileIndex(history_.count()),peak};
  }
};
}
