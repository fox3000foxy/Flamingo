#include "../../engine/neural/resampler.hpp"
#include "../../engine/neural/neural_conditioning.hpp"
#include "../../port/postprocess_gain.hpp"
#include <deque>
#include <memory>
using namespace flamingo;
static std::unique_ptr<Downsample3> resampler;
static NeuralConditioning conditioning;
static flamingo_port::PostprocessGain gain{48000,1,1,1,.05f,.99f};
static std::array<float,6400> history{};
static std::array<float,2560> pending{};
static unsigned count=0;
static std::deque<float> output;
static float target;
extern "C" {
void pipeline_init(float hz){resampler=std::make_unique<Downsample3>("/kernel.bin");conditioning={};gain=flamingo_port::PostprocessGain{48000,1,1,1,.05f,.99f};history.fill(0);count=0;output.clear();target=hz;}
void pipeline_reset_conditioning(){conditioning={};}
void pipeline_history(const float* b,float* h){std::move(history.begin()+2560,history.end(),history.begin());std::copy_n(b,2560,history.begin()+3840);std::copy(history.begin(),history.end(),h);}
int pipeline_input(const float* x,float* b){std::array<float,480> in;std::copy_n(x,480,in.begin());auto y=resampler->process(in);std::copy(y.begin(),y.end(),pending.begin()+count);count+=160;if(count<2560)return 0;count=0;if(std::none_of(pending.begin(),pending.end(),[](float v){return v!=0;}))return 0;std::copy(pending.begin(),pending.end(),b);return 1;}
void pipeline_condition(const float* f,const float* c,const float* e,float* out){std::array<float,8> p,q;std::array<float,24> en;std::copy_n(f,8,p.begin());std::copy_n(c,8,q.begin());std::copy_n(e,24,en.begin());auto r=conditioning.process(p,q,en,target);std::copy(r.pitch.begin(),r.pitch.end(),out);std::copy(r.vuv.begin(),r.vuv.end(),out+8);std::copy(r.energy.begin(),r.energy.end(),out+16);}
void pipeline_enqueue(const float* x,unsigned n){output.insert(output.end(),x,x+n);}
void pipeline_output(float* x){std::fill_n(x,480,0);if(output.size()>=480)for(int i=0;i<480;i++){x[i]=output.front();output.pop_front();}gain.process(x,480);}
}
