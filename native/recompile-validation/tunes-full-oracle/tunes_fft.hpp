#pragma once
#include <complex>
#include <vector>
#include <cmath>
#include <array>
namespace tunes {
using C=std::complex<float>;
inline void fft(std::vector<C>& a,bool inverse){
 constexpr int N=1536; if(a.size()!=N)return;
 struct Plan {
  std::array<int,N> permutation{};
  std::array<std::array<C, N*4>,2> roots{};
  Plan(){
   constexpr int rad[]={3,2,4,4,4,4};
   for(int j=0;j<N;j++){int t=j,k=0;for(int r:rad){int v=t%r;if(r==4)v=((v&1)<<1)|(v>>1);k=k*r+v;t/=r;}permutation[j]=k;}
   for(int inv=0;inv<2;inv++){int i=0;for(int m=3;m<N;m*=m==3?2:4){int r=m==3?2:4;for(int k=0;k<m;k++)for(int l=0;l<r;l++){int p=r==4?(l==1?2:l==2?1:l):l;double t=(inv?1:-1)*6.2831853071795864769*double(k*p)/double(r*m);roots[inv][i++]=C(float(std::cos(t)),float(std::sin(t)));}}}
  }
 };
 static const Plan plan;
 std::array<C,N> b;
 for(int j=0;j<N;j++)b[j]=a[plan.permutation[j]];
 std::copy(b.begin(),b.end(),a.begin());
 for(int j=0;j<N;j+=3){C x=a[j],y=a[j+1],z=a[j+2],s=y+z,d=y-z,u=x+s*(-.5f);float h=.8660254037844386f;C v(d.imag()*h,-d.real()*h);if(inverse)v=-v;a[j]=x+y+z;a[j+1]=u+v;a[j+2]=u-v;}
 int base=0;for(int m=3;m<N;m*=m==3?2:4){int r=m==3?2:4;for(int j=0;j<N;j+=r*m)for(int k=0;k<m;k++){C x[4];for(int l=0;l<r;l++){x[l]=a[j+k+l*m]*plan.roots[inverse][base+k*r+l];}if(r==2){a[j+k]=x[0]+x[1];a[j+k+m]=x[0]-x[1];}else{C p=x[0]+x[1],q=x[0]-x[1],s=x[2]+x[3],t=x[2]-x[3],v(t.imag(),-t.real());if(inverse)v=-v;a[j+k]=p+s;a[j+k+m]=q+v;a[j+k+2*m]=p-s;a[j+k+3*m]=q-v;}}base+=m*r;}
}
}
