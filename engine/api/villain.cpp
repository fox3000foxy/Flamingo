#include "session.hpp"
#include "../filters/villain.hpp"
flamingo_session* make_villain(const char* const* paths,unsigned count){if(count!=6)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<VillainFilter>>(a.data());if(!s->effect.load(a.data()))return nullptr;return s.release();}
