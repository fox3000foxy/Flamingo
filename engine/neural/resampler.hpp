#pragma once
#include <array>
#include <cmath>
#include <fstream>
#include <stdexcept>
namespace flamingo {
struct Downsample3 {
 std::array<float,1056> kernel{};
 std::array<float,34> history{};
 int phase=0;
 Downsample3(const char* path){std::ifstream f(path,std::ios::binary);if(!f.read((char*)kernel.data(),sizeof(kernel)))throw std::runtime_error("kernel");}
 float dot(const float* x)const{
  float a[8]={};for(int j=0;j<32;j++)a[j%8]=std::fma(x[j],kernel[j],a[j%8]);
  return ((a[0]+a[4])+(a[2]+a[6]))+((a[1]+a[5])+(a[3]+a[7]));
 }
 std::array<float,160> process(const std::array<float,480>& in){
  std::array<float,514> b{};std::copy(history.begin(),history.end(),b.begin());std::copy(in.begin(),in.end(),b.begin()+34);
  std::array<float,160> out{};for(int j=0;j<160;j++)out[j]=dot(b.data()+3*j+phase);
  std::copy(b.end()-34,b.end(),history.begin());return out;
 }
};
}
