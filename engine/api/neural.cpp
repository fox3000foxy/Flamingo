#include "session.hpp"
#include "../neural/neural_stream.hpp"
#include <cstring>
flamingo_session* make_neural(const char* effect,const char* const* paths,unsigned count){
 if(count!=3)return nullptr;
 struct Preset{const char* name;float target;};
 constexpr Preset presets[]={{"harper",140},{"sebastien",81.53f},{"axel",107.6f},{"quinn",181.13f},{"skye",204.6f},{"justus",113.21f},{"solara",161.82f}};
 for(auto p:presets)if(!std::strcmp(effect,p.name))return new EffectSession<flamingo::NeuralStream>(paths[0],paths[1],p.target,paths[2]);
 return nullptr;
}
