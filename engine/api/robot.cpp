#include "session.hpp"
#include "../filters/robot.hpp"
flamingo_session* make_robot(const char* const* paths,unsigned count){if(count!=5)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<RobotFilter>>();if(!s->effect.load(a.data()))return nullptr;return s.release();}
