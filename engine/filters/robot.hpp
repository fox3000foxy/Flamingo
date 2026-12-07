#pragma once
#include "processor.hpp"
#include <fstream>
#include <vector>
#include "../../native/recompile-validation/robot-full-oracle/robot_core.hpp"
#include "reverb.hpp"
#include "postprocess_gain.hpp"
#include <array>
#include <cstdio>
#include <bit>
#include <cmath>
struct RobotFilter {
 PitchProcessor pitch; RobotCore robot;
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};
 bool load(char** argv){if(!pitch.load(argv))return false;auto f=fopen(argv[5],"rb");if(!f)return false;bool ok=fread(robot.res.c.data(),4,55,f)==55;fclose(f);return ok;}
 void process(float* b){for(int j=0;j<480;j++){pitch.advance(.8f,.0465847515f);b[j]=pitch.sample(robot.next(b[j]));}robot.end_block();gain.process(b,480);}
};
