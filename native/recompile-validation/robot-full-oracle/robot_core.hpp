#pragma once
#include "robot_modulator.hpp"
#include "robot_resonator.hpp"
#include "robot_trig.hpp"
struct RobotCore {
 RobotModulator mod;RobotResonator res;float phase=0;
 float next(float x){phase+=mod.next()/48000.f;auto z=res.next(x);float a=phase*6.283185307179586f;return (robot_trig::trig(a,true)*z[0]-robot_trig::trig(a,false)*z[1])*1.25f;}
 void end_block(){phase-=std::floor(phase);}
};
