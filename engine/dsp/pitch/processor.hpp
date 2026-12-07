#pragma once
#include <array>
#include <bit>
#include "spectral_rotation.hpp"
#include "stream_fft.hpp"
#include "initialization.hpp"
#include "analysis_window.hpp"
#include "synthesis_overlap.hpp"
#include "spectral_smooth.hpp"
#include "spectral_peaks.hpp"
#include "spectral_map.hpp"
#include "spectral_interp.hpp"
#include "spectral_phase.hpp"
#include "stream_schedule.hpp"
struct PitchProcessor {
 StreamFFT fft;
 std::array<float,5760> win{},swin{},ring{},norm{};std::array<float,7201> hist{};
 std::array<float,6144> raw{},previous{};
 std::array<std::array<float,7>,3072> bins{};
 std::array<std::array<float,2>,3072> map{};
 std::array<std::array<float,3>,3072> tmp{};
 std::array<float,3072> energy{},threshold{};
 size_t ip=5760,op=1440;
 SpaceBunnySchedule48k schedule;
 bool load(char** argv){return load_pitch_tables(argv,fft,win,swin,norm);}
 template<class Envelope> void advance(float ratio,float knee,Envelope envelope){
 schedule.advance([&](size_t frame,size_t stage){if(stage!=0)return;
 analysis_window(hist.data(),win.data(),raw.data(),7201,5760,6144,2880,ip);
 fft.forward(raw.data());
 for(int b=0;b<3072;b++){bins[b][0]=raw[2*b];bins[b][1]=raw[2*b+1];bins[b][2]=previous[2*b];bins[b][3]=previous[2*b+1];energy[b]=threshold[b]=bins[b][6]=bins[b][0]*bins[b][0]+bins[b][1]*bins[b][1];}
 float state=spectral_smooth(threshold.data(),3072,0,6144.f/1440.f);spectral_smooth(threshold.data(),3072,state,6144.f/1440.f);
 auto peaks=spectral_peaks(energy.data(),threshold.data(),3072,ratio,knee,6144.f);spectral_map(peaks,map.data(),3072);
 spectral_rotation(bins.data(),3072); envelope(bins.data());spectral_interp(bins.data(),map.data(),tmp.data(),3072);spectral_phase(bins.data(),map.data(),tmp.data(),3072,4,1.f);
 for(int b=0;b<3072;b++){raw[2*b]=bins[b][4];raw[2*b+1]=bins[b][5];}
 for(int b=0;b<3072;b++){previous[2*b]=bins[b][0];previous[2*b+1]=bins[b][1];bins[b][2]=bins[b][0];bins[b][3]=bins[b][1];}fft.inverse(raw.data());synthesis_overlap(ring.data(),norm.data(),swin.data(),win.data(),raw.data(),5760,6144,2880,2880,op);
 });
 }
 void advance(float ratio,float knee){advance(ratio,knee,[](auto*){});}
 float sample(float input){
 hist[ip]=input;ip=(ip+1)%hist.size();
 float output=ring[op]/norm[op];ring[op]=0;norm[op]=std::bit_cast<float>(0x0da24260u);op=(op+1)%5760;
 return output;
 }
};
