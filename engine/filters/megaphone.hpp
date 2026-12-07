#pragma once
#include "../../native/recompile-validation/megaphone-full-oracle/reverb.hpp"
#include "megaphone_native_core.hpp"
#include "megaphone_native_limiter.hpp"
#include "postprocess_gain.hpp"
struct MegaphoneFilter {
 flamingo_port::MegaphoneNativeCore core{48000};
 flamingo_port::NativeMegaphoneLimiter lim;
 flamingo_port::PostprocessGain post{48000,1,1,1,.05f,.99f};
 MegaphoneReverb rev;
 void process(float* b){core.processCore(b,480);lim.process(b,480);for(int j=0;j<480;j++)b[j]=rev.tick(b[j]);post.process(b,480);}
};
