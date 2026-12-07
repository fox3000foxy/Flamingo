#include "session.hpp"
#include "../filters/space-bunny.hpp"
flamingo_session* make_space_bunny(const char* const* paths,unsigned count){if(count!=4)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<SpaceBunnyFilter>>();if(!s->effect.load(a.data()))return nullptr;return s.release();}
