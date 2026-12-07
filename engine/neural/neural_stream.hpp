#pragma once
#include "neural_engine.hpp"
#include "resampler.hpp"
#include "../../port/postprocess_gain.hpp"
namespace flamingo {
struct NeuralStream {
 NeuralEngine engine;
 Downsample3 resampler;
 flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};
 NeuralStream(const std::filesystem::path& models,const char* emb,float target,const char* kernel):engine(models,emb,target),resampler(kernel){
  std::array<float,2560> warm;warm.fill(1.f);engine.process(warm);engine.conditioning=NeuralConditioning{};
 }
 void process(float* buffer){std::array<float,480> in;std::copy_n(buffer,480,in.data());auto y=process(in);std::copy_n(y.data(),480,buffer);}
 std::vector<float> process(const std::array<float,480>& in){
  auto b=resampler.process(in);auto y=engine.stream(b.data(),b.size(),480);gain.process(y.data(),y.size());return y;
 }
};
}
