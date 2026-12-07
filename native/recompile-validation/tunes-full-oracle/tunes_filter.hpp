#pragma once
#include <array>
#include <vector>
struct TunesFilter {
 std::vector<std::array<double,9>> sections;
 float next(float x) {
  double y=x;
  for(auto &c:sections){
   double z=((c[2]*y+c[3]*c[5]+c[6]*c[4])-c[0]*c[7])-c[8]*c[1];
   c[8]=c[7];c[7]=z;c[6]=c[5];c[5]=y;y=z;
  }
  return float(y);
 }
};
