#pragma once
#include <cstddef>
inline void ifft_pre(const float* in,const float* tw,float* out,std::size_t n){
 for(std::size_t j=0;j<=n/2;j++){
 auto k=n-1-j;
 float c=tw[2*j],s=tw[2*j+1],a=in[2*j],b=in[2*j+1],x=in[2*k],y=in[2*k+1];
 float sum=x+a,diff=b-y,dr=a-x,si=y+b;
 float r=dr*c+s*si,i=si*c-dr*s;
 out[j]=sum+r;out[n+j]=diff+i;out[k]=sum-r;out[n+k]=i-diff;
 }
}
