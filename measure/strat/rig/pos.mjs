const L=0.648; let best=[];
for (let a=60;a<=140;a++) for (let b=a+10;b<=170;b++) { let worst=1; for (let n=1;n<=40;n++){ const s=Math.max(Math.abs(Math.sin(n*Math.PI*a/1000/L)),Math.abs(Math.sin(n*Math.PI*b/1000/L))); worst=Math.min(worst,s);} best.push([worst,a,b]); }
best.sort((x,y)=>y[0]-x[0]); console.log(best.slice(0,8));
for (const [a,b] of [[76,112],[81,121],[best[0][1],best[0][2]]]) { let w=1,wn=0; for(let n=1;n<=40;n++){const s=Math.max(Math.abs(Math.sin(n*Math.PI*a/1000/L)),Math.abs(Math.sin(n*Math.PI*b/1000/L))); if(s<w){w=s;wn=n;}} console.log(a,b,'worst',w.toFixed(3),'at n',wn); }
