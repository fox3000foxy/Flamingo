#pragma once
#include "processor.hpp"
#include "../../native/recompile-validation/space-bunny-oracle/reverb.hpp"
#include "postprocess_gain.hpp"
struct SpaceBunnyFilter {
 PitchProcessor pitch;
 SpaceBunnyReverb rev;
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};
 bool load(char** argv){return pitch.load(argv);}
 void process(float* b){for(int j=0;j<480;j++){pitch.advance(1.5f,.0340206921f);b[j]=rev.tick(pitch.sample(b[j]));}gain.process(b,480);}
};
