#pragma once
#include "biquad.hpp"
#include "limiter_history.hpp"
#include "native_constants.hpp"
#include "postprocess_gain.hpp"
#include <algorithm>
#include <cmath>
#include <cstddef>
namespace flamingo_port {
// Experimental integration: optional common postprocessing branches are still absent.
// The history rank is the native current sample count (FUN_1800b6270).
struct DeepFriedPipeline {
  DeepFriedCore core;
  LimiterHistory first=LimiterHistory::fromNativeConstructor();
  LimiterHistory second=LimiterHistory::fromNativeConstructor();
  PostprocessGain post;
  explicit DeepFriedPipeline(int rate)
    :core(rate),post(rate,1.0f,1.0f,native_constants::unity,
                      native_constants::postprocess_time_factor,
                      native_constants::postprocess_peak_limit){}
  static void limit(float* data,std::size_t n,LimiterHistory& history) {
    if(!n)return;
    float peak=0.0f;
    for(std::size_t i=0;i<n;++i)peak=std::max(peak,std::fabs(data[i]));
    peak=std::min(peak,native_constants::unity);
    history.push(static_cast<std::int64_t>(peak*native_constants::limiter_to_bin));
    const float bound=static_cast<float>(history.quantileIndex(history.count()))*native_constants::limiter_from_bin;
    for(std::size_t i=0;i<n;++i)
      data[i]=std::clamp(data[i]*native_constants::limiter_input_gain,-bound,bound)*native_constants::limiter_output_gain;
  }
  void process(float* data,std::size_t n){
    limit(data,n,first);
    for(std::size_t i=0;i<n;++i)data[i]=core.sections[0].process(data[i]);
    limit(data,n,second);
    for(std::size_t i=0;i<n;++i)data[i]=core.sections[1].process(data[i]);
    for(std::size_t i=0;i<n;++i)data[i]*=native_constants::deepfried_gain;
    post.process(data,n);
  }
};
}
