#pragma once
#include <cstddef>
#include <array>
#include <algorithm>
#include <cmath>
namespace flamingo_port {
// Coefficient and state order reconstructed from native FUN_180089de0.
// A section's coefficients are stored as [a1,a2,b0,b1,b2,x1,x2,y1,y2].
struct Biquad {
  double a1=0, a2=0, b0=1, b1=0, b2=0;
  double x1=0, x2=0, y1=0, y2=0;
  float process(float sample) {
    const double x=static_cast<double>(sample);
    const double y=((x2*b2+b0*x+b1*x1)-a1*y1)-a2*y2;
    y2=y1; y1=y; x2=x1; x1=x;
    return static_cast<float>(y);
  }
};
// Only the confirmed Deep Fried recursive stages and final gain.
// Native limiter and common post-processing MUST be added before claiming fidelity.
struct DeepFriedCore {
  std::array<Biquad,2> sections{};
  // Recovered from 0x180089977..0x180089b01 (Windows x64 assembly).
  // Both sections use the same coefficient initialization at a given sample rate.
  explicit DeepFriedCore(double sampleRate=48000.0) { configure(sampleRate); }
  void configure(double sampleRate) {
    const float rate=static_cast<float>(sampleRate);
    const float ratio=547.72253f/rate; // native DIVSS before CVTSS2SD
    const double normalized=std::min(0.45,std::max(1.0e-6,std::min(0.4999,static_cast<double>(ratio))));
    const double omega=normalized*6.283185307179586;
    const double k=std::sin(omega)*5.431582072383956;
    const double inv=1.0/(1.0+k);
    for(auto &b:sections){
      b.a1=-2.0*std::cos(omega)*inv;
      b.a2=(1.0-k)*inv;
      b.b0=k*inv;
      b.b1=0.0;
      b.b2=-k*inv;
      b.x1=b.x2=b.y1=b.y2=0;
    }
  }
  void process(float* samples,std::size_t n) {
    for(std::size_t i=0;i<n;++i) samples[i]=sections[0].process(samples[i]);
    for(std::size_t i=0;i<n;++i) samples[i]=sections[1].process(samples[i]);
    for(std::size_t i=0;i<n;++i) samples[i]*=0.7f;
  }
};
}
