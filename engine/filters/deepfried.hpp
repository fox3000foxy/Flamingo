#pragma once
#include "processor.hpp"
#include <fstream>
#include <vector>
#include "deepfried_pipeline.hpp"
#include <cstdio>
inline void lim(float*b,flamingo_port::LimiterHistory&h){float peak=0;for(int j=0;j<480;j++)peak=std::max(peak,std::abs(b[j]));h.push(int(std::min(peak,1.f)*128));float t=h.quantileIndex(h.count())/128.f;for(int j=0;j<480;j++)b[j]=std::clamp(b[j]*8.f,-t,t)*.65f;}
#include "../../native/recompile-validation/deepfried-full-oracle/deep_reverb.hpp"
#include "postprocess_gain.hpp"
#include <array>
#include <cstdio>
#include <bit>
#include <cmath>
struct DeepFriedFilter {
 PitchProcessor pitch; flamingo_port::DeepFriedPipeline p{48000}; DeepReverb rev;
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};
 bool load(char** argv){return pitch.load(argv);}
 void process(float* b){lim(b,p.first);for(int j=0;j<480;j++)b[j]=p.core.sections[0].process(b[j]);lim(b,p.first);for(int j=0;j<480;j++)b[j]=p.core.sections[1].process(b[j])*.7f;for(int j=0;j<480;j++){pitch.advance(.8f,.0465847515f);b[j]=rev.tick(pitch.sample(b[j]));}gain.process(b,480);}
};
