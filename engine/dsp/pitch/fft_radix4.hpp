#pragma once
#include <vector>
#include <cstddef>
inline void fft4_recursive(const float* r,const float* i,float* o,float* p,size_t n,size_t stride,const float* tw){
 if(n==1){*o=*r;*p=*i;return;}
 size_t m=n/4;
 std::vector<float>a(n),b(n);
 for(size_t j=0;j<4;j++)fft4_recursive(r+j*stride,i+j*stride,a.data()+j*m,b.data()+j*m,m,stride*4,tw);
 for(size_t k=0;k<m;k++){
 float x[4],y[4];x[0]=a[k];y[0]=b[k];
 for(size_t j=1;j<4;j++){size_t t=j*k*(1024/n);float c=tw[2*t],s=tw[2*t+1];x[j]=a[j*m+k]*c+s*b[j*m+k];y[j]=b[j*m+k]*c-a[j*m+k]*s;}
 float ar=x[0]+x[2],ai=y[0]+y[2],br=x[0]-x[2],bi=y[0]-y[2],cr=x[1]+x[3],ci=y[1]+y[3],dr=x[1]-x[3],di=y[1]-y[3];
 o[k]=ar+cr;p[k]=ai+ci;o[k+m]=br-di;p[k+m]=bi+dr;o[k+2*m]=ar-cr;p[k+2*m]=ai-ci;o[k+3*m]=di+br;p[k+3*m]=bi-dr;
 }
}
