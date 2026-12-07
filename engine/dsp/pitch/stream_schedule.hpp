#pragma once
#include <cstddef>
struct SpaceBunnySchedule48k {
 static constexpr std::size_t hop=1440;
 std::size_t elapsed=0, frame=0, completed=0;
 std::size_t stages() const {return frame==0?22:20;}
 float temporal_ratio() const {return frame==0?1440.f:1.f;}
 bool extra_analysis() const {return frame==0;}
 template<class F> void advance(F&& stage){
  if(elapsed==hop){elapsed=0;++frame;completed=0;}
  ++elapsed;
  auto target=stages();
  while(completed<target)stage(frame,completed++);
 }
};
