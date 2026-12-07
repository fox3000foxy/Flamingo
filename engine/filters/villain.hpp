#pragma once
#include "processor.hpp"
#include <fstream>
#include <vector>
#include "../../native/recompile-validation/villain-full-oracle/villain_envelope.hpp"
#include "../../native/recompile-validation/villain-full-oracle/villain_detector.hpp"
#include "../../native/recompile-validation/villain-full-oracle/villain_reverb.hpp"

#include "postprocess_gain.hpp"
#include <array>
#include <cstdio>
#include <bit>
#include <cmath>
struct VillainFilter {
 PitchProcessor pitch; float ratio=.75f,step=200.f/48000.f,scale=float(std::exp2(-4.5/12.)); float env[3073]; VillainDetector det; VillainReverb rev;
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};
 explicit VillainFilter(char** argv):det(argv[5],argv[6]){}
 bool load(char** argv){return pitch.load(argv);}
 void process(float* b){for(int j=0;j<480;j++){if(det.tick(b[j])&&det.confOut>.4f){float x=det.pitchOut-7.f,v=std::clamp(std::exp2(x),.5f,3.f);ratio=.75f/v;step=v*150.f/48000.f;scale=float(std::exp2(double((-4.5f-x*2.f)/12.f)));}}for(int j=0;j<480;j++){float knee=(2000.f/48000.f)/std::sqrt(ratio);pitch.advance(ratio,knee,[&](auto* bins){villain_envelope(bins,env,3072,ratio,knee,scale,1.f/scale,step,true);});b[j]=pitch.sample(b[j]);}for(int j=0;j<480;j++)b[j]=rev.tick(b[j]);gain.process(b,480);}
};
