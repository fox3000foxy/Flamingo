#pragma once
inline void spectral_envelope_smooth(float* v,int n,float width){
 float a=float(1.0/(double(width)*0.5+1.0)),s=0.f;
 for(int k=0;k<2;k++){
 for(int j=n-1;j>=0;j--){s=(v[j]-s)*a+s;v[j]=s;}
 for(int j=0;j<n;j++){s=(v[j]-s)*a+s;v[j]=s;}
 }
}
