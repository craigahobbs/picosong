// Numbers for the string-measurement rig specification.
const L = 0.648, E = 2.0e11, rhoAir = 1.2, eta = 1.8e-5, lbN = 4.44822, inM = 0.0254;
// D'Addario EXL110 published tensions at 25.5" (lb); diameters (in); core diameters estimated
const S = [
  {n:'E2 .046w', f:82.41, Tlb:17.5, d:0.046, dc:0.018, wound:true},
  {n:'A2 .036w', f:110.0, Tlb:19.5, d:0.036, dc:0.016, wound:true},
  {n:'D3 .026w', f:146.83, Tlb:18.4, d:0.026, dc:0.013, wound:true},
  {n:'G3 .017p', f:196.0, Tlb:16.6, d:0.017, dc:0.017, wound:false},
  {n:'B3 .013p', f:246.94, Tlb:15.4, d:0.013, dc:0.013, wound:false},
];
const p = (x, k=3) => Number(x).toPrecision(k);
for (const s of S) {
  s.T = s.Tlb*lbN; s.D = s.d*inM; s.Dc = s.dc*inM;
  s.c = 2*L*s.f; s.mu = s.T/s.c**2;
  s.I = Math.PI*s.Dc**4/64; s.EI = E*s.I; s.B = Math.PI**2*s.EI/(s.T*L*L);
  s.ell = Math.sqrt(s.EI/s.T); s.EA = E*Math.PI*s.Dc**2/4;
}
console.log('## strings'); for (const s of S) console.log(s.n, 'T', p(s.T), 'N mu', p(s.mu), 'c', p(s.c), 'EI', p(s.EI), 'B(core only)', p(s.B), 'ell mm', p(s.ell*1e3), 'EA/T', p(s.EA/s.T), 'nmax<=5k', Math.min(40, Math.floor(5000/s.f)));
// Valette
function sig(s, f, delta, invQ) {
  const R = 2*Math.PI*eta + 2*Math.PI*s.D*Math.sqrt(Math.PI*eta*rhoAir*f);
  const air = R/(2*s.mu);
  const ve = Math.PI*f*4*Math.PI**2*s.mu*s.EI*delta*f*f/s.T**2;
  const c = Math.PI*f*invQ;
  return {air, ve, c, tot: air+ve+c};
}
console.log('\n## Valette sigma_n (1/s): delta=4.5e-3; invQ 2e-4 (plain) and 2e-4 / 1e-3 (wound)');
for (const s of S) for (const iq of (s.wound ? [2e-4, 1e-3] : [2e-4])) {
  const rows = [];
  for (const n of [1,2,5,10,20,40]) { const f = n*s.f*Math.sqrt(1+s.B*n*n); if (f>5200) continue; const r = sig(s,f,4.5e-3,iq); rows.push(`n${n} ${p(f,4)}Hz: ${p(r.tot)} (air ${p(r.air,2)} ve ${p(r.ve,2)} c ${p(r.c,2)}) Greq ${p(0.02*r.tot*L/s.T,2)}`); }
  console.log(s.n, 'invQ', iq, '\n  ' + rows.join('\n  '));
}
// plate / beam mobilities
const plate = (Em, nu, rho, h) => { const D = Em*h**3/(12*(1-nu*nu)); return 1/(8*Math.sqrt(D*rho*h)); };
console.log('\n## infinite-plate conductance (s/kg)');
for (const [nm,Em,nu,rho,h] of [['granite 4in',60e9,.25,2700,.1016],['granite 6in',60e9,.25,2700,.1524],['steel 50mm',2e11,.29,7850,.05],['steel 25mm',2e11,.29,7850,.025],['I-beam flange 11mm',2e11,.29,7850,.011]]) console.log(nm, p(plate(Em,nu,rho,h)));
// plate first mode approx, modal mass
// rigid-body Re Y on isolators
for (const [M,fi,z] of [[300,10,.1],[120,10,.1]]) { for (const f of [82,147]) { const w=2*Math.PI*f, wi=2*Math.PI*fi; console.log('rigid body M',M,'fiso',fi,'f',f,'ReY(x4 rot)', p(4*2*z*wi/(M*w*w))); } }
// I-beam W8x31: m'=46.1 kg/m, Ix=4.58e-5, Iy=1.54e-5
for (const [nm,I,m,Lb] of [['W8x31 strong',4.58e-5,46.1,1.2],['W8x31 weak',1.54e-5,46.1,1.2],['W10x49 strong',1.13e-4,72.9,1.2]]) { const f1 = 22.37/(2*Math.PI*Lb*Lb)*Math.sqrt(E*I/m); const meff = m*Lb/4; console.log(nm,'f1 free-free',p(f1),'Hz; end modal mass',p(meff),'kg; peak ReY at zeta .002/.05', p(1/(2*.002*2*Math.PI*f1*meff)), p(1/(2*.05*2*Math.PI*f1*meff))); }
// granite plate 24x36x6 and 24x48x6 approx first free-free mode (beam approximation along length)
for (const [nm,Lp,w,h] of [['24x36x6',.914,.61,.152],['24x48x6',1.219,.61,.152],['24x36x4',.914,.61,.1016]]) { const I = w*h**3/12, m = 2700*w*h; const f1 = 22.37/(2*Math.PI*Lp*Lp)*Math.sqrt(60e9*I/m); const M = m*Lp; console.log(nm,'mass',p(M),'kg f1~',p(f1),'Hz peakReY(zeta .003, M/4)',p(1/(2*.003*2*Math.PI*f1*M/4)),'(zeta .03)',p(1/(2*.03*2*Math.PI*f1*M/4))); }
// clamped-clamped stiff string frequencies -> fit pinned form
function clampedFreqs(s, N) {
  const out = [];
  const F = (w) => { const a2 = (s.T + Math.sqrt(s.T**2 + 4*s.EI*s.mu*w*w))/(2*s.EI), b2 = (-s.T + Math.sqrt(s.T**2 + 4*s.EI*s.mu*w*w))/(2*s.EI); const a=Math.sqrt(a2), b=Math.sqrt(b2);
    // divide by cosh to avoid overflow
    const ch = Math.cosh(a*L); return 2*a*b*(1/ch - Math.cos(b*L)) + (a2-b2)*Math.tanh(a*L)*Math.sin(b*L); };
  for (let n=1;n<=N;n++) { const w0 = 2*Math.PI*n*s.f*Math.sqrt(1+s.B*n*n); const tgt = w0*(1+2*Math.sqrt(s.B)/Math.PI);
    let lo=tgt*(1-0.3/n/4), hi=tgt*(1+0.3/n/4), prev=F(lo), best=null; const M=4000; let x=lo;
    for (let k=1;k<=M;k++){ const xn=lo+(hi-lo)*k/M, v=F(xn); if (prev*v<0){ let A=x,Bb=xn; for(let it=0;it<80;it++){const m=(A+Bb)/2; if(F(A)*F(m)<=0)Bb=m; else A=m;} const r=(A+Bb)/2; if(best===null||Math.abs(r-tgt)<Math.abs(best-tgt)) best=r; } prev=v; x=xn; }
    out.push(best/(2*Math.PI)); }
  return out;
}
function fitB(fr, ns) { // least squares on (f_n/n)^2 = f0^2 + f0^2 B n^2
  let sx=0,sy=0,sxx=0,sxy=0,k=0; for (const n of ns){const x=n*n,y=(fr[n-1]/n)**2; sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;k++;}
  const slope=(k*sxy-sx*sy)/(k*sxx-sx*sx), icpt=(sy-slope*sx)/k; return {f0:Math.sqrt(icpt), B:slope/icpt}; }
console.log('\n## clamped ends: fitted B vs pinned B');
for (const s of S) { const N = Math.min(40, Math.floor(5000/s.f)); const fr = clampedFreqs(s, N); const ns=[...Array(N).keys()].map(i=>i+1);
  const r = fitB(fr, ns); const lo = fitB(fr, ns.filter(n=>n<=10)), hi=fitB(fr, ns.filter(n=>n>N/2));
  console.log(s.n, 'N',N,'pinned B',p(s.B,4),'fit B',p(r.B,4),'ratio',p(r.B/s.B,5),'f0 fit/ideal',p(r.f0/s.f,6),'(1+2sqrtB/pi)',p(1+2*Math.sqrt(s.B)/Math.PI,6),'B lowhalf',p(lo.B/s.B,4),'B highhalf',p(hi.B/s.B,4)); }
// stub modes
console.log('\n## stub (edge to clamp) fundamental, 5 mm and 30 mm'); for (const s of S) console.log(s.n, p(s.c/(2*0.005)), p(s.c/(2*0.03)));
// CRLB
console.log('\n## CRLB: rel std(sigma) per pluck = 2 sqrt(sigma/SNR1Hz); std(f)=sqrt(4 sigma^3/SNR)/(2pi)');
for (const sg of [0.1,0.3,1,3,10,30]) console.log('sigma',sg, [40,50,60,70].map(db=>{const snr=10**(db/10);return `${db}dB ${p(100*2*Math.sqrt(sg/snr),2)}% / ${p(Math.sqrt(4*sg**3/snr)/(2*Math.PI),2)}Hz`}).join('  '));
// local window slope std
console.log('\n## local slope std sqrt(6/(SNR W^3)) (1/s)'); for (const W of [0.5,1,2,4]) console.log('W',W,[40,50,60].map(db=>`${db}dB ${p(Math.sqrt(6/(10**(db/10)*W**3)),2)}`).join(' '));
// B sensitivity to freq error
console.log('\n## dB from 0.001 Hz error at top partial ~ 2 df/(n^3 f1)'); for (const s of S){const n=Math.min(40,Math.floor(5000/s.f)); console.log(s.n, p(2*0.001/(n**3*s.f),2));}
// pluck: stiffness, wire break, amplitude at sensor
console.log('\n## pluck at xp: k (N/m), break displacement for wire loops (2 strands, UTS 220 MPa, 0.8 knot factor)');
const wires = [[0.025,'50 AWG'],[0.04,'46 AWG'],[0.05,'44 AWG'],[0.064,'42 AWG'],[0.08,'40 AWG'],[0.1,'38 AWG'],[0.127,'36 AWG']];
for (const s of S) for (const xp of [0.076, 0.112]) { const k = s.T*L/(xp*(L-xp)); console.log(s.n,'xp',xp,'k',p(k), wires.map(([dw,a])=>{const F=2*0.8*220e6*Math.PI*(dw*1e-3)**2/4; return `${dw}mm:${p(F,2)}N->${p(F/k*1e3,2)}mm`}).join(' ')); }
// node check for pluck positions and sensor positions
console.log('\n## partials n<=40 with |sin(n pi x/L)|<0.25');
for (const x of [0.076,0.112,0.012,0.016]) { const bad=[]; for(let n=1;n<=40;n++) if (Math.abs(Math.sin(n*Math.PI*x/L))<0.25) bad.push(n); console.log('x',x,bad.join(',')); }
// partial amplitude at sensor
console.log('\n## displacement amplitude at sensor xs=12mm for A=0.5mm, xp=76mm and 112mm (um)');
for (const s of S) for (const xp of [0.076,0.112]) { const r=[]; for (const n of [1,2,5,10,20,30,40]) { const a = 2*0.5e-3*L*L/(Math.PI**2*n*n*xp*(L-xp))*Math.abs(Math.sin(n*Math.PI*xp/L))*Math.abs(Math.sin(n*Math.PI*0.012/L)); r.push(`n${n}:${p(a*1e6,2)}`);} console.log(s.n,'xp',xp,r.join(' ')); }
// tension modulation and air nonlinearity vs amplitude
console.log('\n## amplitude effects: pitch glide df/f = (EA/T) A^2/(8 xp (L-xp)); KC; quadratic-drag sigma (Cd 1.5)');
for (const s of S) for (const A of [0.1e-3,0.5e-3,1e-3,2e-3,3e-3]) { const xp=0.076; const dff = s.EA/s.T*A*A/(8*xp*(L-xp)); const a1 = 2*A*L*L/(Math.PI**2*xp*(L-xp))*Math.sin(Math.PI*xp/L); const KC = 2*Math.PI*a1/s.D; const V = 2*Math.PI*s.f*a1; const sq = 0.180*rhoAir*1.5*s.D*V/s.mu; console.log(s.n,'A',A*1e3,'mm: glide',p(dff*100,2),'% =',p(dff*1200/Math.LN2*Math.LN2/0.6931*1,2),'cents?', p(1200*Math.log2(1+dff),2),'cents; a1',p(a1*1e3,2),'mm KC',p(KC,2),'V',p(V,2),'m/s sigma_quad',p(sq,2)); }
// thermal
console.log('\n## thermal: dT/T per K with granite (6e-6) / steel frame (12e-6), string 12e-6 (1/K)');
for (const s of S) { const g = s.EA*(12e-6-6e-6)/s.T; console.log(s.n,'granite: dT/T',p(g*100,2),'%/K, df',p(s.f*g/2,2),'Hz/K, cents/K',p(1200*Math.log2(1+g/2),2)); }
// mu: sample mass for 0.648 m
console.log('\n## mass of the vibrating length'); for (const s of S) console.log(s.n, p(s.mu*L*1e3,4),'g; 1 mg =',p(1e-3/(s.mu*L*1e3)*100,2),'%; strain T/EA',p(s.T/s.EA*100,2),'%');
