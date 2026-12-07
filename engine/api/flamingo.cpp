#include "session.hpp"
#include <cstring>
flamingo_session* make_cave(const char* const*,unsigned);
flamingo_session* make_megaphone(const char* const*,unsigned);
flamingo_session* make_space_bunny(const char* const*,unsigned);
flamingo_session* make_robot(const char* const*,unsigned);
flamingo_session* make_deepfried(const char* const*,unsigned);
flamingo_session* make_villain(const char* const*,unsigned);
flamingo_session* make_ghost(const char* const*,unsigned);
flamingo_session* make_tunes(const char* const*,unsigned);
#ifdef FLAMINGO_NEURAL
flamingo_session* make_neural(const char*,const char* const*,unsigned);
#endif
extern "C" flamingo_session* flamingo_create(const char* effect,const char* const* paths,unsigned count){
 if(!effect||(count&&!paths))return nullptr;
 for(unsigned i=0;i<count;i++)if(!paths[i])return nullptr;
 try{
 if(!std::strcmp(effect,"cave"))return make_cave(paths,count);
 if(!std::strcmp(effect,"megaphone"))return make_megaphone(paths,count);
 if(!std::strcmp(effect,"space-bunny"))return make_space_bunny(paths,count);
 if(!std::strcmp(effect,"robot"))return make_robot(paths,count);
 if(!std::strcmp(effect,"deepfried"))return make_deepfried(paths,count);
 if(!std::strcmp(effect,"villain"))return make_villain(paths,count);
 if(!std::strcmp(effect,"ghost"))return make_ghost(paths,count);
 if(!std::strcmp(effect,"tunes"))return make_tunes(paths,count);
#ifdef FLAMINGO_NEURAL
 return make_neural(effect,paths,count);
#else
 return nullptr;
#endif
 }catch(...){return nullptr;}
}
extern "C" int flamingo_process(flamingo_session* s,float* b,unsigned count){if(!s||!b||count!=480)return -1;try{s->process(b);return 0;}catch(...){return -2;}}
extern "C" void flamingo_destroy(flamingo_session* s){delete s;}
