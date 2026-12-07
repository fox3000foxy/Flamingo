#include "session.hpp"
#include "../filters/ghost.hpp"
flamingo_session* make_ghost(const char* const* paths,unsigned count){if(count!=1)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<ghost_filter::GhostFilter>>();if(!s->effect.load(a.data()))return nullptr;return s.release();}
