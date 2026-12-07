#include "session.hpp"
#include "../filters/megaphone.hpp"
flamingo_session* make_megaphone(const char* const* paths,unsigned count){if(count!=0)return nullptr;auto a=arguments(paths,count);auto s=std::make_unique<EffectSession<MegaphoneFilter>>();return s.release();}
