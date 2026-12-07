#include "session.hpp"
#include "../filters/deepfried.hpp"
flamingo_session* make_deepfried(const char* const* paths,unsigned count){if(count!=4)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<DeepFriedFilter>>();if(!s->effect.load(a.data()))return nullptr;return s.release();}
