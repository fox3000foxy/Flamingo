#pragma once
#include <cstddef>
inline float spectral_smooth(float* v,std::size_t n,float state,float ratio){
 const float a=1.f/(ratio*0.5f+1.f);
 for(std::size_t j=n;j>0;){--j;state=(v[j]-state)*a+state;v[j]=state;}
 for(std::size_t j=0;j<n;++j){state=(v[j]-state)*a+state;v[j]=state;}
 return state;
}
