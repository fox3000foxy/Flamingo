#pragma once
#include "flamingo.h"
#include <memory>
#include <vector>
struct flamingo_session {
 virtual ~flamingo_session()=default;
 virtual void process(float*)=0;
};
template<class T> struct EffectSession final:flamingo_session {
 T effect;
 template<class... A> explicit EffectSession(A&&... a):effect(std::forward<A>(a)...){}
 void process(float* b) override {effect.process(b);}
};
inline std::vector<char*> arguments(const char* const* paths,unsigned count){
 std::vector<char*> a{nullptr};
 for(unsigned i=0;i<count;i++)a.push_back(const_cast<char*>(paths[i]));
 return a;
}
