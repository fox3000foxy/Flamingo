#include "../../../engine/filters/megaphone.hpp"
#include <fstream>
#include <cstdio>
int main(){MegaphoneFilter filter;
 std::ifstream in("oracle/output/validated-record17/input.f32",std::ios::binary);
 if(!in)return 3;
 float b[480];
 while(in.read(reinterpret_cast<char*>(b),sizeof b)||in.gcount()){
  auto count=in.gcount()/sizeof(float);
  for(size_t j=count;j<480;j++)b[j]=0;
  filter.process(b);fwrite(b,sizeof(float),480,stdout);
 }
}
