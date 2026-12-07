#pragma once
#include <complex>
#include <vector>
#include <cmath>
#include <array>
namespace villain {
using C=std::complex<float>;
inline void fft(std::vector<C>& a,bool inverse){
 constexpr int N=2048; if(a.size()!=N)return;
 std::vector<C> b(N);
 constexpr int rad[]={2,4,4,4,4,4};
 for(int j=0;j<N;j++){int t=j,k=0;for(int r:rad){int v=t%r;if(r==4)v=((v&1)<<1)|(v>>1);k=k*r+v;t/=r;}b[j]=a[k];}
 a.swap(b);
 for(int j=0;j<N;j+=2){C x=a[j],y=a[j+1];a[j]=x+y;a[j+1]=x-y;}
 for(int m=2;m<N;m*=4){int r=4;for(int j=0;j<N;j+=r*m)for(int k=0;k<m;k++){C x[4];for(int l=0;l<r;l++){int p=r==4?(l==1?2:l==2?1:l):l;double t=(inverse?1:-1)*6.2831853071795864769*double(k*p)/double(r*m);x[l]=a[j+k+l*m]*C(float(std::cos(t)),float(std::sin(t)));}if(r==2){a[j+k]=x[0]+x[1];a[j+k+m]=x[0]-x[1];}else{C p=x[0]+x[1],q=x[0]-x[1],s=x[2]+x[3],t=x[2]-x[3],v(t.imag(),-t.real());if(inverse)v=-v;a[j+k]=p+s;a[j+k+m]=q+v;a[j+k+2*m]=p-s;a[j+k+3*m]=q-v;}}}
}
}
