#include "session.hpp"
#include "../filters/tunes.hpp"
flamingo_session* make_tunes(const char* const* paths,unsigned count){if(count!=2)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<TunetronEffect>>();if(!s->effect.load(a.data()))return nullptr;return s.release();}
