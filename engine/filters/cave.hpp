#pragma once
#include "../../native/recompile-validation/cave-full-oracle/cave_reverb.hpp"
#include "postprocess_gain.hpp"
struct CaveFilter {
 CaveReverb r;
 flamingo_port::PostprocessGain g{48000,1,1,1,.05f,.99f};
 void process(float* b){for(int j=0;j<480;j++)b[j]=r.tick(b[j]);g.process(b,480);}
};
