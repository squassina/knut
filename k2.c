/*
 * Busca offline de decomposições hamiltonianas para m par (gera EVEN_TABLES em engine.js).
 *
 * Uso:  gcc -O2 -o k2 k2.c -lm && timeout 600 ./k2 <m> <semente> > out.txt
 * Saída: uma permutação por vértice (i*m + j)*m + k, como "012 210 ...".
 * Para engine.js: troque cada permutação pelo seu índice em PERMS e cole os dígitos em EVEN_TABLES[m].
 * Depois rode `node test.js`.
 *
 * Método: início aleatório válido com paridade par do total de ciclos (trocas de Kempe preservam
 * essa paridade), depois simulated annealing com trocas em cadeias de Kempe.
 * Limite: arrays de 512 vértices, então m <= 8. Roda até achar; use timeout.
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
int m,n,sg[512][3],nb[512][3],pr[512][3];
static unsigned long long rs=88172645463325252ULL;
static unsigned long long xr(){rs^=rs<<13;rs^=rs>>7;rs^=rs<<17;return rs;}
static double ur(){return (xr()>>11)*(1.0/9007199254740992.0);}
int cycles(int c){ static char vis[512]; memset(vis,0,n); int k=0;
  for(int s=0;s<n;s++) if(!vis[s]){k++; int v=s; while(!vis[v]){vis[v]=1; v=nb[v][sg[v][c]];}} return k;}
int energy(){return cycles(0)+cycles(1)+cycles(2)-3;}
int valid(){ for(int c=0;c<3;c++){ static int in[512]; memset(in,0,sizeof(int)*n);
  for(int v=0;v<n;v++) in[nb[v][sg[v][c]]]++; for(int v=0;v<n;v++) if(in[v]!=1) return 0;} return 1;}
int chain[512],cl;
void kempe(int u0,int a,int b){ cl=0; int u=u0;
  do{ chain[cl++]=u; int x=nb[u][sg[u][a]]; int nu=-1;
      for(int d=0;d<3;d++){int p=pr[x][d]; if(sg[p][b]==d){nu=p;break;}}
      u=nu; }while(u!=u0);
  for(int t=0;t<cl;t++){int*p=sg[chain[t]]; int z=p[a];p[a]=p[b];p[b]=z;} }
int main(int ac,char**av){
  if(ac<3||atoi(av[1])<3||atoi(av[1])>8){fprintf(stderr,"uso: ./k2 <m 3..8> <semente>\n");return 1;}
  m=atoi(av[1]); n=m*m*m; rs^=atoll(av[2])*2654435761ULL;
  for(int i=0;i<m;i++)for(int j=0;j<m;j++)for(int k=0;k<m;k++){int v=(i*m+j)*m+k;
    nb[v][0]=(((i+1)%m)*m+j)*m+k; nb[v][1]=(i*m+(j+1)%m)*m+k; nb[v][2]=(i*m+j)*m+(k+1)%m;
    pr[v][0]=(((i+m-1)%m)*m+j)*m+k; pr[v][1]=(i*m+(j+m-1)%m)*m+k; pr[v][2]=(i*m+j)*m+(k+m-1)%m;
    int s=(i+j+k)%m; const char*d= s==0?(j==m-1?"012":"210"): s==m-1?(i==0?"210":"120"):(i==m-1?"201":"102");
    for(int c=0;c<3;c++) sg[v][c]=d[c]-'0'; }
  // random 1-factorization: random perfect matching (color 0), rest 2-factor colored alternately
  for(int tries=0;;tries++){
    static int matchIn[512],matchOut[512],ord[512];
    for(int v=0;v<n;v++){matchIn[v]=-1;matchOut[v]=-1;ord[v]=v;}
    for(int v=n-1;v>0;v--){int r=xr()%(v+1),z=ord[v];ord[v]=ord[r];ord[r]=z;}
    for(int q=0;q<n;q++){ int u0=ord[q]; // augment via DFS
      static int seen[512],stk[512],dirs[512]; memset(seen,0,sizeof(int)*n);
      int found=-1;
      // iterative DFS with random dir order
      int top=0; stk[0]=u0; dirs[0]=0; int off[512]; off[0]=xr()%3;
      static int par[512]; // par[in-vertex]=out-vertex that reached it
      while(top>=0){ int u=stk[top]; if(dirs[top]==3){top--;continue;}
        int d=(off[top]+dirs[top]++)%3; int x=nb[u][d]; if(seen[x])continue; seen[x]=1; par[x]=u;
        if(matchIn[x]<0){found=x;break;}
        top++; stk[top]=matchIn[x]; dirs[top]=0; off[top]=xr()%3; }
      if(found<0){fprintf(stderr,"no aug\n");return 1;}
      int x=found; while(1){int u=par[x]; int px=matchOut[u]; matchIn[x]=u; matchOut[u]=x; if(u==u0)break; x=px;}
    }
    int perm[3]={0,1,2}; for(int t=2;t>0;t--){int r=xr()%(t+1),z=perm[t];perm[t]=perm[r];perm[r]=z;}
    for(int v=0;v<n;v++){ for(int c=0;c<3;c++)sg[v][c]=-1; for(int d=0;d<3;d++) if(nb[v][d]==matchOut[v]) sg[v][perm[0]]=d; }
    // remaining arcs: each out v has 2, each in x has 2. walk alternating cycles
    static char usedArc[512][3]; memset(usedArc,0,sizeof usedArc);
    for(int v=0;v<n;v++) for(int d=0;d<3;d++) if(nb[v][d]==matchOut[v]) usedArc[v][d]=1;
    for(int v0=0;v0<n;v0++) for(int d0=0;d0<3;d0++) if(!usedArc[v0][d0]){
      int v=v0,d=d0,col=1;
      while(!usedArc[v][d]){ usedArc[v][d]=1; sg[v][perm[col]]=d; int x=nb[v][d];
        // other free in-arc of x
        int nv=-1,nd=-1; for(int e=0;e<3;e++){int p=pr[x][e]; if(!usedArc[p][e]){nv=p;nd=e;}}
        if(nv<0)break; usedArc[nv][nd]=1; sg[nv][perm[3-col]]=nd;
        // next: other free out-arc of nv
        int ne=-1; for(int e=0;e<3;e++) if(!usedArc[nv][e]) ne=e; if(ne<0)break; v=nv; d=ne; }
    }
    if(!valid()){fprintf(stderr,"start invalid\n");continue;}
    if(energy()%2==0)break;
  }
  int E=energy(); double T=1.0; fprintf(stderr,"start E=%d\n",E);
  static int save[512][3];
  for(long it=0;E>0;it++){
    int u=xr()%n,a=xr()%3,b=(a+1+xr()%2)%3;
    memcpy(save,sg,sizeof(int)*3*n); kempe(u,a,b);
    int E2=energy();
    if(E2<=E || ur()<exp((E-E2)/T)) E=E2; else memcpy(sg,save,sizeof(int)*3*n);
    T*=0.99999; if(T<0.15)T=0.6;
    if(it%1000000==0)fprintf(stderr,"it %ld E=%d\n",it,E);
  }
  if(!valid()){fprintf(stderr,"BUG invalid\n");return 1;}
  for(int v=0;v<n;v++)printf("%d%d%d ",sg[v][0],sg[v][1],sg[v][2]); printf("\n"); return 0;
}
