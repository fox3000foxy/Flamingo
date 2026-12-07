#pragma once
#include "tunes_fft.hpp"
#include "tunes_energy.hpp"
#include "tunes_phase.hpp"
#include "tunes_voice.hpp"
#include "tunes_filter.hpp"
#include <array>
#include <cstdio>
namespace tunes {
struct Engine {
 static constexpr int N=3072,M=N/2;
 std::array<float,8192> ring{};size_t pos=0;
 std::vector<float> window=std::vector<float>(N),power=std::vector<float>(M),broad=power,narrow=power,work=power;
 std::vector<C> rotation=std::vector<C>(M),twiddle=rotation,z=rotation,spectrum=rotation;
 std::vector<Voice> voices;std::vector<std::vector<float>> phases;
 FILE* trace=nullptr; PhaseModulation modulation;TunesFilter filter;
 void render(std::vector<float>& out,std::vector<float>& phase,float period,float depth){
 for(int j=0;j<M;j++){float a=ring[(pos-N+2*j)&8191]*window[2*j],b=ring[(pos-N+2*j+1)&8191]*window[2*j+1];z[j]=C(a,b)*rotation[j];}
 fft(z,false);unpack(z,twiddle,spectrum);
 normalize_energy(spectrum,power,broad,narrow,work,48000,N);
 modulation.render(phase,power,spectrum,period,depth,N); if(trace){fwrite(power.data(),4,M,trace);fwrite(spectrum.data(),8,M,trace); }
 pack(spectrum,twiddle,z);fft(z,true);
 float scale=1.f/(std::sqrt(float(voices.size()))*N);
 for(int j=0;j<M;j++){C v=z[j]*std::conj(rotation[j]);out[2*j]=v.real()*scale;out[2*j+1]=v.imag()*scale;}
 }
 void process(std::span<float> block,std::span<const int> notes,float depth,float smoothing,float pitchScale,float offset){
 for(float x:block){ring[pos&8191]=x;++pos;}
 while(voices.size()<notes.size()){voices.emplace_back();phases.emplace_back(M,0.f);}
 voices.resize(notes.size());phases.resize(notes.size());
 std::fill(block.begin(),block.end(),0.f);
 for(size_t j=0;j<notes.size();j++)for(float& x:block)x=voices[j].next(notes[j],220,48000,smoothing,pitchScale,offset,x,[&](auto& out,float period){render(out,phases[j],period,depth);});
 for(float& x:block)x=filter.next(x);
 }
};
}
