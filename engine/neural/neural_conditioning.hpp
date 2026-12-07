#pragma once
#include <array>
#include <vector>
#include <fstream>
#include <stdexcept>
#include <algorithm>
#include <cstdint>
namespace flamingo {
struct NeuralPreset {
 std::array<float,512> embedding{};
 float target;
 NeuralPreset(const char* path,float hz):target(hz){
  std::ifstream f(path,std::ios::binary);
  if(!f.read(reinterpret_cast<char*>(embedding.data()),2048)||f.peek()!=EOF)throw std::runtime_error("invalid external embedding");
 }
};
struct NeuralConditioning {
 float mean=80.f;
 std::vector<float> history;
 std::array<float,4> pitchDelay{};
 std::array<float,12> energyDelay{};
 struct Result {std::array<float,8> pitch{},vuv{};std::array<float,24> energy{};};
 Result process(std::array<float,8> pitch,const std::array<float,8>& conf,const std::array<float,24>& energy,float target){
  bool all=true;
  for(int j=0;j<8;j++)if(conf[j]<.065f){pitch[j]=0;all=false;}
  if(all||history.empty()){
   history.insert(history.end(),pitch.begin(),pitch.end());
   if(history.size()>500)history.erase(history.begin(),history.begin()+8);
   float sum=0;int count=0;for(float x:history)if(x>0){sum+=x;count++;}
   if(count)mean=sum/float(count);
  }
  Result r;
  for(int j=0;j<8;j++){float x=j<4?pitchDelay[j]:pitch[j-4];if(x>0)x=(x-mean)+target;r.pitch[j]=x;r.vuv[j]=x>0?1.f:0.f;}
  std::copy(pitch.begin()+4,pitch.end(),pitchDelay.begin());
  std::copy(energyDelay.begin(),energyDelay.end(),r.energy.begin());
  std::copy_n(energy.begin(),12,r.energy.begin()+12);
  std::copy(energy.begin()+12,energy.end(),energyDelay.begin());
  return r;
 }
};
}
