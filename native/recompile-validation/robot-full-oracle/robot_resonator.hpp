#pragma once
#include <array>
struct RobotResonator {
 std::array<float,55> c{};std::array<float,12> r{},im{};
 std::array<float,2> next(float x){
 for(int j=0;j<12;j++){float a=r[j],b=im[j];r[j]=c[j]*x+(a*c[24+j]-b*c[36+j]);im[j]=c[12+j]*x+(a*c[36+j]+b*c[24+j]);}
 float a=x*c[54]+r[0],b=0.f;for(int j=1;j<12;j++)a+=r[j];for(int j=0;j<12;j++)b+=im[j];return {a,b};
 }
};
