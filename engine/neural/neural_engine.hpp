#pragma once
#include "neural_conditioning.hpp"
#include <onnxruntime_cxx_api.h>
#include <filesystem>
#include <deque>
#include <future>
#include <cstdlib>
#include <chrono>
#include <cstdio>
#include <ctime>
#include <thread>
namespace flamingo {
using ProfileClock=std::chrono::steady_clock;
inline double profile_ms(ProfileClock::time_point t){return std::chrono::duration<double,std::milli>(ProfileClock::now()-t).count();}
inline bool profile_enabled(){static bool enabled=std::getenv("FLAMINGO_PROFILE")!=nullptr;return enabled;}

struct NeuralModels {
 Ort::Env env{ORT_LOGGING_LEVEL_WARNING,"flamingo"};
 Ort::SessionOptions options;
 Ort::MemoryInfo mem=Ort::MemoryInfo::CreateCpu(OrtArenaAllocator,OrtMemTypeDefault);
 Ort::Session asr{nullptr},pitch{nullptr},energy{nullptr},voc{nullptr};
 explicit NeuralModels(const std::filesystem::path& dir){
  int threads=2; if(const char* value=std::getenv("FLAMINGO_THREADS")) { int n=std::atoi(value); if(n>=1 && n<=8) threads=n; }
  options.SetIntraOpNumThreads(threads);options.SetInterOpNumThreads(1);
  options.AddConfigEntry("session.intra_op.allow_spinning","0"); options.AddConfigEntry("session.inter_op.allow_spinning","0");
  auto start=ProfileClock::now();
  asr=Ort::Session(env,(dir/"asr_large.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_asr_ms\":%.3f}\n",profile_ms(start));start=ProfileClock::now();
  pitch=Ort::Session(env,(dir/"pitch_small_3.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_pitch_ms\":%.3f}\n",profile_ms(start));start=ProfileClock::now();
  energy=Ort::Session(env,(dir/"energy_small_1.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_energy_ms\":%.3f}\n",profile_ms(start));start=ProfileClock::now();
  voc=Ort::Session(env,(dir/"vocoder_large_2.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_vocoder_ms\":%.3f,\"intra_threads\":%d,\"logical_cpus\":%u,\"ort\":\"%s\"}\n",profile_ms(start),threads,std::thread::hardware_concurrency(),OrtGetApiBase()->GetVersionString());
 }
};
inline NeuralModels& shared_models(const std::filesystem::path& dir){static NeuralModels models(dir);return models;}
struct NeuralEngine {
 NeuralModels& models;
 Ort::MemoryInfo mem=Ort::MemoryInfo::CreateCpu(OrtArenaAllocator,OrtMemTypeDefault);
 Ort::Session &asr,&pitch,&energy,&voc;
 NeuralPreset preset;
 NeuralConditioning conditioning;
 std::vector<float> history=std::vector<float>(6400,0.f);
 std::vector<float> pending;
 std::deque<float> output;
 std::vector<std::vector<float>> states;
 std::vector<std::vector<int64_t>> shapes;
 std::vector<std::string> stateNames;
 NeuralEngine(const std::filesystem::path& dir,const char* emb,float target):models(shared_models(dir)),asr(models.asr),pitch(models.pitch),energy(models.energy),voc(models.voc),preset(emb,target){
  Ort::AllocatorWithDefaultOptions alloc;
  for(size_t i=0;i<voc.GetInputCount();i++){
   auto name=voc.GetInputNameAllocated(i,alloc);std::string n=name.get();
   if(n!="phase"&&n.rfind("bin_",0)!=0)continue;
   auto shape=voc.GetInputTypeInfo(i).GetTensorTypeAndShapeInfo().GetShape();
   size_t count=1;for(auto x:shape){if(x<=0)throw std::runtime_error("dynamic state");count*=x;}
   stateNames.push_back(n);shapes.push_back(shape);states.emplace_back(count,0.f);
  }
 }
 Ort::Value tensor(float* p,size_t n,std::initializer_list<int64_t> shape){return Ort::Value::CreateTensor<float>(mem,p,n,shape.begin(),shape.size());}
 std::vector<float> process(std::array<float,2560> block){
  auto total=ProfileClock::now();auto cpu=std::clock();
  history.insert(history.end(),block.begin(),block.end());if(history.size()>6400)history.erase(history.begin(),history.end()-6400);
  if(history.size()<6400)return {};
  const char* audio[]={"audio"};const char* pn[]={"f0","con"};const char* en[]={"energy"};const char* an[]={"actual_input_1"};const char* ao[]={"output1"};
  auto b=tensor(block.data(),2560,{1,2560});
  auto a=tensor(history.data(),6400,{1,1,6400});
  double asr_ms=0;auto parallel=ProfileClock::now();
  auto task=std::async(std::launch::async,[&]{auto t=ProfileClock::now();auto result=asr.Run(Ort::RunOptions{nullptr},an,&a,1,ao,1);asr_ms=profile_ms(t);return result;});
  auto t=ProfileClock::now();auto p=pitch.Run(Ort::RunOptions{nullptr},audio,&b,1,pn,2);auto pitch_ms=profile_ms(t);
  t=ProfileClock::now();auto e=energy.Run(Ort::RunOptions{nullptr},audio,&b,1,en,1);auto energy_ms=profile_ms(t);
  t=ProfileClock::now();auto h=task.get();auto wait_ms=profile_ms(t);auto parallel_ms=profile_ms(parallel);t=ProfileClock::now();
  std::array<float,8> f,c;std::array<float,24> eg;
  std::copy_n(p[0].GetTensorData<float>(),8,f.begin());std::copy_n(p[1].GetTensorData<float>(),8,c.begin());std::copy_n(e[0].GetTensorData<float>(),24,eg.begin());
  auto r=conditioning.process(f,c,eg,preset.target);
  std::array<float,4096> em;for(int j=0;j<8;j++)std::copy(preset.embedding.begin(),preset.embedding.end(),em.begin()+j*512);
  std::vector<const char*> names={"asr","pitch","emb","energy","vuv"};std::vector<Ort::Value> vals;
  vals.push_back(tensor(h[0].GetTensorMutableData<float>()+8*256,2048,{1,8,256}));
  vals.push_back(tensor(r.pitch.data(),8,{1,1,8}));vals.push_back(tensor(em.data(),4096,{1,8,512}));vals.push_back(tensor(r.energy.data(),24,{1,8,3}));vals.push_back(tensor(r.vuv.data(),8,{1,8,1}));
  for(size_t i=0;i<states.size();i++){names.push_back(stateNames[i].c_str());vals.push_back(Ort::Value::CreateTensor<float>(mem,states[i].data(),states[i].size(),shapes[i].data(),shapes[i].size()));}
  Ort::AllocatorWithDefaultOptions alloc;std::vector<std::string> os;std::vector<const char*> on;
  for(size_t i=0;i<voc.GetOutputCount();i++)os.emplace_back(voc.GetOutputNameAllocated(i,alloc).get());for(auto& n:os)on.push_back(n.c_str());
  auto prepare_ms=profile_ms(t);t=ProfileClock::now();
  auto y=voc.Run(Ort::RunOptions{nullptr},names.data(),vals.data(),vals.size(),on.data(),on.size());
  auto voc_ms=profile_ms(t);t=ProfileClock::now();
  for(size_t i=0;i<states.size();i++){size_t j=stateNames[i]=="phase"?1:2+std::stoul(stateNames[i].substr(4));auto n=y[j].GetTensorTypeAndShapeInfo().GetElementCount();if(n!=states[i].size())throw std::runtime_error("state shape mismatch");std::copy_n(y[j].GetTensorData<float>(),n,states[i].begin());}
  auto n=y[0].GetTensorTypeAndShapeInfo().GetElementCount();auto q=y[0].GetTensorData<float>();auto result=std::vector<float>(q,q+n);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"audio_ms\":160,\"total_ms\":%.3f,\"asr_ms\":%.3f,\"pitch_ms\":%.3f,\"energy_ms\":%.3f,\"wait_ms\":%.3f,\"parallel_ms\":%.3f,\"prepare_ms\":%.3f,\"vocoder_ms\":%.3f,\"post_ms\":%.3f,\"clock_ms\":%.3f}\n",profile_ms(total),asr_ms,pitch_ms,energy_ms,wait_ms,parallel_ms,prepare_ms,voc_ms,profile_ms(t),1000.0*(std::clock()-cpu)/CLOCKS_PER_SEC);
  return result;
 }
 std::vector<float> stream(const float* input,size_t n,size_t outCount){
  pending.insert(pending.end(),input,input+n);
  if(pending.size()>=2560){
   if(std::any_of(pending.begin(),pending.end(),[](float x){return x!=0.f;})){
    std::array<float,2560> b;std::copy(pending.end()-2560,pending.end(),b.begin());
    auto y=process(b);output.insert(output.end(),y.begin(),y.end());pending.clear();
   }else pending.clear();
  }
  std::vector<float> out(outCount,0.f);
  if(output.size()>=outCount){for(auto& x:out){x=output.front();output.pop_front();}}
  return out;
 }
};
}
