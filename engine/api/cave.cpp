#include "session.hpp"
#include "../filters/cave.hpp"
flamingo_session* make_cave(const char* const* paths,unsigned count){if(count!=0)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<CaveFilter>>();return s.release();}
