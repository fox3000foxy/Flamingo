#pragma once
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <vector>
#include <stdexcept>
#include "native_constants.hpp"
namespace flamingo_port {
// Structural port of FUN_1800b6170 / FUN_1800b6220.
// Bounds and history capacity must come from native constructor; no guessed defaults.
class LimiterHistory {
  std::int64_t minimum_, maximum_;
  std::vector<std::int64_t> ring_, histogram_;
  std::size_t cursor_=0, count_=0;
  std::int64_t clamp(std::int64_t v) const {return std::clamp(v,minimum_,maximum_);}
public:
  LimiterHistory(std::int64_t minimum,std::int64_t maximum,std::size_t capacity)
    : minimum_(minimum),maximum_(maximum),ring_(capacity),histogram_(static_cast<std::size_t>(maximum-minimum+1),0) {
    if(maximum<minimum || capacity==0 || maximum-minimum>1000000) throw std::invalid_argument("limiter dimensions");
  }
  static LimiterHistory fromNativeConstructor() {
    return LimiterHistory(native_constants::limiter_bin_min,native_constants::limiter_bin_max,native_constants::limiter_history_length);
  }
  void push(std::int64_t value) {
    if(count_<ring_.size()) ++count_;
    else --histogram_[static_cast<std::size_t>(clamp(ring_[cursor_])-minimum_)];
    ring_[cursor_]=value;
    cursor_=(cursor_+1)%ring_.size();
    ++histogram_[static_cast<std::size_t>(clamp(value)-minimum_)];
  }
  std::size_t count() const {return count_;}
  // Returns histogram bin index, as FUN_1800b6220 does, not the absolute level.
  std::size_t quantileIndex(std::size_t rank) const {
    std::uint64_t accumulated=0;
    for(std::size_t i=0;i<histogram_.size();++i) {
      accumulated+=static_cast<std::uint64_t>(histogram_[i]);
      if(rank<=accumulated) return i;
    }
    return histogram_.size();
  }
};
}
