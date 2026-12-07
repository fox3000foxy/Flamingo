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
  auto model_threads=[&](const char* key,int fallback){if(const char* v=std::getenv(key)){int n=std::atoi(v);if(n>=1&&n<=8)return n;}return fallback;};
  int asr_threads=model_threads("FLAMINGO_ASR_THREADS",threads),voc_threads=model_threads("FLAMINGO_VOC_THREADS",threads),small_threads=model_threads("FLAMINGO_SMALL_THREADS",1);
  options.SetIntraOpNumThreads(asr_threads);options.SetInterOpNumThreads(1);
  options.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
  options.AddConfigEntry("session.intra_op.allow_spinning","0"); options.AddConfigEntry("session.inter_op.allow_spinning","0");
  auto start=ProfileClock::now();
  asr=Ort::Session(env,(dir/"asr_large.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_asr_ms\":%.3f}\n",profile_ms(start));start=ProfileClock::now();
  options.SetIntraOpNumThreads(small_threads);
  pitch=Ort::Session(env,(dir/"pitch_small_3.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_pitch_ms\":%.3f}\n",profile_ms(start));start=ProfileClock::now();
  energy=Ort::Session(env,(dir/"energy_small_1.onnx").c_str(),options);
  if(profile_enabled()) std::fprintf(stderr,"FLM_PROFILE {\"load_energy_ms\":%.3f}\n",profile_ms(start));start=ProfileClock::now();
  options.SetIntraOpNumThreads(voc_threads);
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
 std::vector<std::string> stateNames, outputNames;
 std::vector<const char*> inputNames, outputPointers;
 std::vector<size_t> stateOutputIndices;
 std::array<float,4096> embeddingFrames;
 std::vector<Ort::Value> vals;
 struct Features { std::array<float,2048> asr; decltype(std::declval<NeuralConditioning>().process(std::declval<std::array<float,8>&>(),std::declval<std::array<float,8>&>(),std::declval<std::array<float,24>&>(),0.f)) conditioning; };
 bool pipeline=std::getenv("FLAMINGO_PIPELINE")!=nullptr;
 std::future<std::vector<float>> inflight;
 ~NeuralEngine(){if(inflight.valid())inflight.wait();}
 NeuralEngine(const std::filesystem::path& dir,const char* emb,float target):models(shared_models(dir)),asr(models.asr),pitch(models.pitch),energy(models.energy),voc(models.voc),preset(emb,target){
  Ort::AllocatorWithDefaultOptions alloc;
  for(size_t i=0;i<voc.GetInputCount();i++){
   auto name=voc.GetInputNameAllocated(i,alloc);std::string n=name.get();
   if(n!="phase"&&n.rfind("bin_",0)!=0)continue;
   auto shape=voc.GetInputTypeInfo(i).GetTensorTypeAndShapeInfo().GetShape();
   size_t count=1;for(auto x:shape){if(x<=0)throw std::runtime_error("dynamic state");count*=x;}
   stateNames.push_back(n);shapes.push_back(shape);states.emplace_back(count,0.f);
  }
  inputNames={"asr","pitch","emb","energy","vuv"};
  for(auto& n:stateNames){inputNames.push_back(n.c_str());stateOutputIndices.push_back(n=="phase"?1:2+std::stoul(n.substr(4)));}
  for(size_t i=0;i<voc.GetOutputCount();i++)outputNames.emplace_back(voc.GetOutputNameAllocated(i,alloc).get());
  for(auto& n:outputNames)outputPointers.push_back(n.c_str());
  for(int j=0;j<8;j++)std::copy(preset.embedding.begin(),preset.embedding.end(),embeddingFrames.begin()+j*512);
  vals.reserve(inputNames.size());
  pending.reserve(2560);
 }
 Ort::Value tensor(float* p,size_t n,std::initializer_list<int64_t> shape){return Ort::Value::CreateTensor<float>(mem,p,n,shape.begin(),shape.size());}
 Features prepare(std::array<float,2560> block){
  auto total=ProfileClock::now();auto cpu=std::clock();
  std::move(history.begin()+2560,history.end(),history.begin());std::copy(block.begin(),block.end(),history.end()-2560);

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
  Features features; std::copy_n(h[0].GetTensorData<float>()+8*256,2048,features.asr.begin()); features.conditioning=r;
  if(profile_enabled()) std::fprintf(stderr,"FLM_STAGE prepare_ms=%.3f\n",profile_ms(total));
  return features;
 }
 std::vector<float> synthesize(Features features){
  auto total=ProfileClock::now(); auto t=total;
  auto& r=features.conditioning;
  vals.clear();
  vals.push_back(tensor(features.asr.data(),2048,{1,8,256}));
  vals.push_back(tensor(r.pitch.data(),8,{1,1,8}));vals.push_back(tensor(embeddingFrames.data(),4096,{1,8,512}));vals.push_back(tensor(r.energy.data(),24,{1,8,3}));vals.push_back(tensor(r.vuv.data(),8,{1,8,1}));
  for(size_t i=0;i<states.size();i++){vals.push_back(Ort::Value::CreateTensor<float>(mem,states[i].data(),states[i].size(),shapes[i].data(),shapes[i].size()));}
  auto prepare_ms=profile_ms(t);t=ProfileClock::now();
  auto y=voc.Run(Ort::RunOptions{nullptr},inputNames.data(),vals.data(),vals.size(),outputPointers.data(),outputPointers.size());
  auto voc_ms=profile_ms(t);t=ProfileClock::now();
  for(size_t i=0;i<states.size();i++){size_t j=stateOutputIndices[i];auto n=y[j].GetTensorTypeAndShapeInfo().GetElementCount();if(n!=states[i].size())throw std::runtime_error("state shape mismatch");std::copy_n(y[j].GetTensorData<float>(),n,states[i].begin());}
  auto n=y[0].GetTensorTypeAndShapeInfo().GetElementCount();auto q=y[0].GetTensorData<float>();auto result=std::vector<float>(q,q+n);
  if(profile_enabled()) std::fprintf(stderr,"FLM_STAGE vocoder_ms=%.3f total_ms=%.3f\n",voc_ms,profile_ms(total));
  vals.clear();
  return result;
 }
 std::vector<float> process(std::array<float,2560> block){return synthesize(prepare(block));}
 std::vector<float> stream(const float* input,size_t n,size_t outCount){
  pending.insert(pending.end(),input,input+n);
  if(pending.size()>=2560){
   if(pipeline || std::any_of(pending.begin(),pending.end(),[](float x){return x!=0.f;})){
    std::array<float,2560> b;std::copy(pending.end()-2560,pending.end(),b.begin());
    if(pipeline){
     auto features=prepare(b);
     if(inflight.valid()){auto y=inflight.get();output.insert(output.end(),y.begin(),y.end());}
     inflight=std::async(std::launch::async,[this,features=std::move(features)]() mutable{return synthesize(std::move(features));});
    }else{auto y=process(b);output.insert(output.end(),y.begin(),y.end());}
    pending.clear();
   }else pending.clear();
  }
  std::vector<float> out(outCount,0.f);
  if(output.size()>=outCount){for(auto& x:out){x=output.front();output.pop_front();}}
  return out;
 }
};
}
