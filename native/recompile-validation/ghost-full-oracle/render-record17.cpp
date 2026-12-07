#include "../../../engine/filters/ghost.hpp"
#include <fstream>
#include <cstdio>
int main(int argc,char**argv){ghost_filter::GhostFilter filter; if(argc!=2||!filter.load(argv))return 3;
 std::ifstream in("oracle/output/validated-record17/input.f32",std::ios::binary);
 if(!in)return 3;
 float b[480];
 while(in.read(reinterpret_cast<char*>(b),sizeof b)||in.gcount()){
  auto count=in.gcount()/sizeof(float);
  for(size_t j=count;j<480;j++)b[j]=0;
  filter.process(b);fwrite(b,sizeof(float),480,stdout);
 }
}
