#include "../../../engine/neural/neural_stream.hpp"
#include <cstdio>
int main(int argc,char**argv){
 if(argc!=4)return 1;
 flamingo::NeuralStream s("onnx",argv[1],std::stof(argv[2]),"native/recompile-validation/skye-full-oracle/resampler-tables.bin");
 std::ifstream in("oracle/output/validated-record17/input.f32",std::ios::binary);
 std::ofstream out(argv[3],std::ios::binary);
 size_t total=0;std::array<float,480>b{};
 while(in.read((char*)b.data(),1920)){auto y=s.process(b);for(float x:y)if(!std::isfinite(x))return 2;out.write((char*)y.data(),y.size()*4);total+=y.size();}
 b.fill(0);for(int k=0;k<32;k++){auto y=s.process(b);out.write((char*)y.data(),y.size()*4);total+=y.size();}
 printf("samples %zu\n",total);
}
