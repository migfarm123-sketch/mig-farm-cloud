// Reference greenhouse. X is right as seen from the yard, Y is up, +Z is the entrance.
// The scene has no network access or device command handlers.
(()=>{
  const PI=Math.PI,TAU=2*PI,{sin,cos,sqrt,max,min,abs}=Math;
  const clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
  const HALF=2.5,END=3.3,EAVE=2.62,RIDGE=3.88;
  // Visual order only. The DB channels have no surveyed positions.
  const vents=[[-1.55,2.065,1.10],[1.55,2.065,1.10],[0,3.065,.85]];
  const running=f=>f?.on===true&&f.validUntil>Date.now();
  function randomSource(){
    let seed=2931;
    return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  }
  // Locally generated material atlas: no external imagery or customer data.
  function makeAtlas(){
    const rand=randomSource(),canvas=document.createElement('canvas');
    canvas.width=canvas.height=2048;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const disk=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
    const grad=(colors,x=0,y=512,x0=0,y0=0)=>{
      const g=c.createLinearGradient(x0,y0,x,y);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
    };
    function tile(n,paint){
      c.save();c.translate((n%4)*512,Math.floor(n/4)*512);
      c.beginPath();c.rect(0,0,512,512);c.clip();paint();c.restore();
    }
    function grain(amount){
      const {e:x,f:y}=c.getTransform(),im=c.getImageData(x,y,512,512);
      for(let i=0;i<im.data.length;i+=4){
        const delta=(rand()-.5)*amount;
        for(let k=0;k<3;k++)im.data[i+k]+=delta;
      }
      c.putImageData(im,x,y);
    }
    function edges(n,col){
      c.save();for(let i=0;i<4;i++){
        rect(0,0,512,n,grad([col,'#20292500'],0,n));c.translate(512,0);c.rotate(PI/2);
      }c.restore();
    }
    tile(0,()=>rect(0,0,512,512,'white'));
    // Twin-wall polycarbonate. A soft dark horizon is visible through its flutes.
    for(const n of [1,2,3])tile(n,()=>{
      rect(0,0,512,512,grad(n===1?['#deebf0','#f3fafc','#d5e1df','#bdcaca','#bbc8bf','#aaa897']:
        n===2?['#f6fbff','#dfeff6','#ebf4f9','#dbe8ee']:['#edf6fa','#f8fbfb','#edf3f4','#d1dbd9','#c9ceb9','#ccc4ac']));
      if(n===1){
        // Defocused wall and garden seen through the lower flutes.
        rect(0,122,512,238,grad(['#737c8600','#7885925a','#59606d56','#ced2cc00'],0,360,0,122));
        rect(0,352,512,160,grad(['#73896600','#59714f49','#c1b4ae74','#775a4138'],0,512,0,352));
      }
      c.save();c.translate(-80,0);c.transform(1,0,-.4,1,0,0);
      rect(240,0,220,512,grad(['#fdfefe00','#ffffff55','#ffffff00'],460,0,240));c.restore();
      for(let i=0;i<512;i+=5){rect(i,0,1.2,512,'#213c4a20');rect(i+1.3,0,1.25,512,'#ffffff84')}
      edges(27,'#162a394d');grain(6);
    });
    tile(4,()=>{
      rect(0,0,512,512,'#ab8c79');
      for(let p=0;p<1500;p++){
        const x=rand()*512,y=rand()*512,r=rand()*38;
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,p%2?'#f6d8c142':'#64433144');g.addColorStop(1,'#87634500');rect(x-r,y-r,2*r,2*r,g);
      }
      for(let i=0;i<7300;i++){
        const x=rand()*512,y=rand()*512,r=rand()**6*2.6+.25;
        disk(x,y,r,i%2?'#694c355c':'#f8d9b740');if(r>1.65)rect(x-r,y-r,r,1,'#ffeacb40');
      }
      for(let i=0;i<6;i++){
        c.save();c.translate(rand()*512,rand()*512);c.rotate(.8*rand());
        for(let j=0;j<12;j++)rect(0,j*3,16-rand()*4,1.7,'#4c3a2729');
        c.restore();
      }
      grain(30);edges(42,'#4c342039');
    });
    tile(5,()=>{
      rect(0,0,512,512,'#95a16a');
      for(let i=0;i<38000;i++)rect(rand()*512,rand()*512,rand()*3+1,rand()*5,['#51613b78','#c6c77d80','#9bab6780','#43573363'][i%4]);
      // Leafy lawn with a sunken contact shadow around the foundation.
      const sh=c.createRadialGradient(255,253,90,255,253,300);sh.addColorStop(0,'#22361caa');sh.addColorStop(1,'#09190800');
      rect(0,0,512,512,sh);grain(35);
    });
    tile(6,()=>{
      rect(0,0,512,512,'#f1f1ed');
      for(let i=0;i<3;i++){
        const y=i*171;
        rect(0,y,512,7,'#a5a69f');rect(0,y+7,512,6,'white');
        for(let j=-1;j<3;j++){
          const x=j*255+(i%2?0:126);
          rect(x,y,3,171,'#a2a39b');rect(x+3,y+8,4,161,'white');
        }
      }
      rect(0,0,512,74,grad(['#252a354c','#ffffff00'],0,74));grain(22);
    });
    tile(7,()=>{
      rect(0,0,512,512,'#241e19');
      for(let y=-10;y<530;y+=12)for(let x=0;x<522;x+=18){
        const k=x+(y%24===2?9:0);
        c.fillStyle=grad(['#484545','#181a1c','#0d0c0b'],k+6,y+8,k-6,y-7);
        c.beginPath();c.moveTo(k-8,y);c.lineTo(k,y-11);c.lineTo(k+8,y);c.lineTo(k,y+10);c.fill();
      }
      for(let i=0;i<512;i+=104)rect(i,0,3,512,'#100b0970');
      edges(39,'#00000088');grain(15);
    });
    tile(8,()=>{
      const metal=['#5e7383','#f5fafc','#b1c3ce','#d0dce2','#9baebd','#738791'];
      for(let i=0;i<9;i++){
        let y=512*i/9;
        rect(0,y,512,58,grad(metal,0,y+57,0,y));
        rect(0,y+15,512,1.6,'#728791');rect(0,y+17,512,1.5,'#f1f7fc');
        for(const x of [12,254,500]){disk(x,y+40,2.7,'#647680');disk(x,y+39,1.5,'#e4ebf5')}
      }
      edges(28,'#23364886');grain(9);
    });
    // Fan throat, reflective impeller and protection mesh are separate layers.
    tile(9,()=>{
      rect(0,0,512,512,grad(['#9eabb2','#44515d','#86949f'],495,240));
      for(const x of [22,490])for(const y of [22,490]){disk(x,y,8,'#353d45');disk(x,y,5,'#d4dce4')}
      for(const [r,col] of [[250,'#222d32'],[246,'#b0b9c2'],[240,'#152632'],[232,'#293138']])disk(256,256,r,col);
      for(let y=40;y<480;y+=38){
        const x=sqrt(232**2-(y-256)**2);
        rect(256-x,y,2*x,4,'#101a21');rect(256-x,y+5,2*x,2,'#596069');
      }
      edges(9,'#081522ab');grain(16);
    });
    tile(10,()=>{
      c.translate(256,256);
      for(let j=0;j<6;j++){
        c.rotate(PI/3);
        c.fillStyle=grad(['#f2f6f7','#91a3ac','#cad4dc','#6e818e','#b1c1cf','#f3f6f7'],178,60,86,-53);
        c.strokeStyle='#3c4750';c.lineWidth=2;c.beginPath();c.moveTo(19,-7);
        c.lineTo(126,-41);c.quadraticCurveTo(214,-57,227,-24);
        c.quadraticCurveTo(237,11,213,73);c.quadraticCurveTo(160,70,101,28);c.lineTo(18,12);c.closePath();c.fill();c.stroke();
        c.fillStyle='#eef7f8af';c.beginPath();c.moveTo(66,-13);c.lineTo(205,-27);c.lineTo(183,-16);c.fill();
        rect(28,-8,100,17,'#636e74');rect(28,-6,98,5,'#caced1');disk(96,0,4,'#343b42');
      }
      for(const [r,col] of [[45,'#5f696f'],[38,'#adb6bc'],[24,'#737e85'],[12,'#d5dce1']])disk(0,0,r,col);
    });
    tile(11,()=>{
      for(let i=3;i<512;i+=13){rect(i,0,2,512,'#9da9b2');rect(i,0,1,512,'#e5edf1')}
      for(let i=5;i<512;i+=29)rect(0,i,512,2,'#8e999f');
      rect(250,0,12,512,'#b1bbc1');rect(250,0,2,512,'#e8eef1');
      c.strokeStyle='#b4bec2';c.lineWidth=7;c.beginPath();c.arc(256,256,62,0,TAU);c.stroke();
      disk(440,70,38,'#313b40');disk(440,70,27,'#808b8d');disk(440,70,17,'#28313b');
      for(let i=0;i<2;i++){c.beginPath();c.strokeStyle='#343b40';c.lineWidth=4;c.moveTo(415+i*46,47+i*47);c.lineTo(231+i*46,235+i*47);c.stroke()}
      disk(256,256,20,'#c8d0cf');disk(256,256,11,'#687883');
    });

    tile(12,()=>{
      rect(0,0,512,512,grad(['#fcfdfc','#e9edf1','#cdd5da']));
      rect(0,0,512,26,'#346640');rect(4,26,508,4,'#749451');
      c.beginPath();c.moveTo(0,465);c.bezierCurveTo(126,546,245,400,512,421);
      c.lineTo(512,512);c.lineTo(0,512);c.fillStyle='#678b33';c.fill();
      c.strokeStyle='#386041';c.lineWidth=6;c.stroke();
      c.fillStyle='#2c7341';c.font='italic bold 32px Georgia';c.fillText('Mig Farm',30,455);
      rect(112,71,288,140,'#4b5357');rect(116,75,280,131,'#16212b');
      rect(133,90,246,100,grad(['#479ed3','#235295'],0,190,0,90));
      rect(135,99,242,7,'#80cbef');for(let x=150;x<355;x+=55)rect(x,122,45,25,'#adbfff66');
      rect(135,172,242,13,'#0c79bf');
      [[3,251],[6,306],[6,362]].forEach(([n,y],l)=>{
        for(let k=0;k<n;k++){
          const x=254+(k-(n-1)/2)*65;
          disk(x,y+3,17,'#76818a');disk(x,y,16,'#17242b');
          disk(x,y-1,11,l===2?'#323534':l===0&&k!==1?'#a52225':'#097a53');
          disk(x-3,y-5,4,'#ffffff70');rect(x-10,y+20,20,4,'#606466');
        }
      });
      for(const x of [48,460]){
        rect(x-5,300,14,44,'#727674');rect(x-2,302,6,40,'#e2ebea');
        disk(x+2,307,3,'#465451');disk(x+2,337,3,'#465451');
      }
      c.strokeStyle='#57825d';c.lineWidth=2;
      c.beginPath();c.moveTo(483,436);c.quadraticCurveTo(476,399,502,391);
      c.quadraticCurveTo(508,416,483,436);c.quadraticCurveTo(443,429,437,409);
      c.quadraticCurveTo(464,406,483,436);c.stroke();
      edges(10,'#5d6e77a0');
    });
    tile(13,()=>{
      // Soft contact shadow following the rectangular grass plinth.
      c.shadowColor='#0c31297d';c.shadowBlur=29;c.fillStyle='#0c312930';
      c.fillRect(95,84,322,344);
    });
    tile(14,()=>{
      for(let i=0;i<240;i++){
        const x=rand()*480+16,y=500-rand()*284;
        c.save();c.translate(x,y);c.rotate(rand()*2-1);
        c.fillStyle=['#5d9136','#416c27','#84a945','#3b732c'][i%4];
        c.beginPath();c.ellipse(0,0,14,36,0,0,TAU);c.fill();c.restore();
      }
      for(let i=0;i<40;i++){
        const x=rand()*460+26,y=rand()*262+40;
        rect(x,y,4,210,'#516f33');
        for(let k=0;k<8;k++)disk(x+16*cos(k*PI/4),y+15*sin(k*PI/4),12,['#c04d94','#e267b4','#ad4782','#f39ec6','#faf1ff'][i%5]);
        disk(x,y,9,'#ffbf40');
      }
    });
    tile(15,()=>{
      rect(0,0,512,512,grad(['#d3e7f3','#fbfcff','#ede5d7','#a7b085']));
      rect(0,40,512,290,'#f1eee9');rect(181,100,155,135,'#88ac98');
      for(let x=179;x<340;x+=31)rect(x,98,2.5,138,'#fff');
      for(let y=96;y<238;y+=35)rect(179,y,158,4,'#fff');
      rect(0,330,512,182,'#a0ad72');grain(12);
    });
    return canvas;
  }

  // One batch for fixed solids, one for each independently rotating fan and door.
  function build(){
    const D=END,W=HALF,E=EAVE,R=RIDGE;
    const batches=Array.from({length:14},()=>[]),black=0x26323b,iron=0x354049,silver=0xacb8c0,white=0xffffff;
    let batch=0;
    function quad(a,b,c,d,col=white,tile=0,gain=1){
      const base=col>>16,mid=col>>8&255,lo=col&255;
      function v(p,u,w){
        batches[batch].push(...p,((tile%4)*512+2+u*508)/2048,((tile>>2)*512+2+w*508)/2048,
          base*gain/255,mid*gain/255,lo*gain/255);
      }
      v(a,0,0);v(b,1,0);v(c,1,1);v(a,0,0);v(c,1,1);v(d,0,1);
    }
    function front(x,y,z,w,h,col=white,t=0,flip=false){
      const a=x-(flip?-w:w)/2,b=2*x-a,l=y-h/2,k=y+h/2;
      quad([a,k,z],[b,k,z],[b,l,z],[a,l,z],col,t);
    }
    function side(x,y,z,w,h,col=white,t=0){
      const a=z-w/2,b=a+w,l=y-h/2,k=y+h/2;
      quad([x,k,a],[x,k,b],[x,l,b],[x,l,a],col,t);
    }
    function flat(x,y,z,w,d,col,t=0){
      const a=x-w/2,b=a+w,p=z-d/2,q=p+d;
      quad([a,y,p],[b,y,p],[b,y,q],[a,y,q],col,t);
    }
    function box(x,y,z,w,h,d,col){
      const a=x-w/2,b=a+w,l=y-h/2,k=l+h,p=z-d/2,q=p+d;
      const A=[a,k,p],B=[b,k,p],C=[b,k,q],F=[a,k,q],G=[a,l,p],H=[b,l,p],I=[b,l,q],J=[a,l,q];
      quad(F,C,I,J,col,0,.95);quad(B,A,G,H,col,0,.86);
      quad(A,F,J,G,col,0,.72);quad(C,B,H,I,col,0,.81);
      quad(A,B,C,F,col,0,1.16);quad(J,I,H,G,col,0,.57);
    }
    function beam(a,b,r,col){
      const diff=b.map((x,i)=>x-a[i]),len=Math.hypot(...diff),v=diff.map(x=>x/len);
      const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
      const p=cross(v,abs(v[2])<.9?[0,0,1]:[0,1,0]),q=cross(v,p),s=r*.5/Math.hypot(...p);
      const ends=[a,b].map(pt=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,w])=>pt.map((n,i)=>n+s*(u*p[i]+w*q[i]))));
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        quad(ends[0][i],ends[0][j],ends[1][j],ends[1][i],col,0,[1.2,.8,.66,.93][i]);
      }
    }
    // White block footing with an opening at the front. Sand and drip risers inside.
    box(0,-.123,0,6.52,.23,8.68,0x6d7451);
    flat(0,-.006,0,6.52,8.68,white,5);
    flat(0,.008,0,5,6.64,white,4);
    const rnd=randomSource();
    for(let j=0;j<9;j++){
      const x=(rnd()-.5)*4.1,z=(rnd()-.5)*5.5;
      beam([x,.01,z],[x+.02,.095+rnd()*.085,z+.015],.021,0x41392f);
    }
    for(const dir of [-1,1]){
      const x=dir*W;
      box(x,.25,0,.117,.5,D*2,0xe9eae5);
      for(let j=0;j<6;j++){
        const z=-D+(j+.5)*1.1;
        side(x+dir*.06,.25,z,1.1,.5,white,6);side(x-dir*.06,.25,z,1.1,.5,0xd8d9d4,6);
        // Ribbed walls, panel seams, two layers of braces and bottom skirts.
        side(x,1.56,z,1.10,2.12,white,1);
        const x2=dir*2.53;
        quad([0,R,z-.55],[0,R,z+.55],[x2,E-.015,z+.55],[x2,E-.015,z-.55],dir>0?0xe0eaf0:white,2);
      }
      box(x,.517,0,.075,.061,6.68,iron);
      box(x,E,0,.084,.083,6.72,black);
      for(const s of [-1,1]){
        beam([x-dir*.044,.55,s*D],[x-dir*.044,E,s*(D-1.10)],.017,iron);
        beam([x-dir*.044,.56,s*(D-1.10)],[x-dir*.044,E,s*D],.012,iron);
      }
    }
    for(let j=0;j<=6;j++){
      const z=-D+j*1.10;
      for(const s of [-1,1]){
        box(s*W,(E+.5)/2,z,.064,E-.49,.056,black);
        beam([s*2.54,E-.03,z],[0,R,z],.072,black);
        // Each sheet is captured between inner and outer roof rails.
        beam([s*W,E-.04,z],[0,R-.05,z],.048,iron);
        beam([s*W,E-.23,z],[s*2.26,E+.098,z],.027,iron);
        for(let n=0;n<2;n++)box(s*(W-.036),E-.055-n*.066,z,.009,.012,.014,0xdbe0e4);
      }
      if(j===0||j===6){
        box(0,E,z,5,.064,.08,black);
        box(0,3.46,z,1.68,.044,.06,black);
      }else{
        box(0,3.37,z,1.9,.023,.026,iron);box(0,3.37,z+.105,1.9,.018,.02,iron);
      }
    }
    box(0,R,0,.08,.075,6.7,black);
    for(let j=0;j<8;j++){
      const x=-2.1875+j*.625;
      box(x,.25,-D,.63,.5,.116,0xeeeeea);
      for(let s of [-1,1])front(x,.25,-D+s*.06,.626,.5,white,6);
    }
    for(const s of [-1,1]){
      box(1.50*s,.25,D,2.02,.50,.116,white);
      for(let j=0;j<2;j++)for(const f of [-1,1])front(s*(1.0+j),.25,D+f*.06,1.01,.5,white,6);
    }
    // Opposite the door the entire rear bay is filled by corrugated cooling media.
    for(let j=0;j<5;j++){
      const x=j-2;
      front(x,1.61,-D+.034,1,1.68,white,7);
      front(x,1.61,-D-.036,1,1.68,0xefe9e0,7);
      box(x+.48,2.50,-D+.091,.035,.136,.026,0xd6e1e1);
      box(x,.64,-D+.107,.036,.20,.042,0xeeeede);
    }
    box(0,.625,-D,5,.25,.19,white);box(0,2.515,-D,5,.141,.164,white);
    for(let i=0;i<3;i++)box(0,.55+i*.072,-D+.099,4.95,.009,.01,0xbfc7c8);
    for(let i=-4;i<=4;i++)box(i*.51,.13,-D+.13,.016,.25,.016,black);
    for(const s of [-1,1]){
      quad([0,R,-D],[W*s,E,-D],[0,E,-D],[0,E,-D],white,2);
      box(s*1.50,2.87,-D,.042,.5,.044,black);
    }
    box(0,3.22,-D,.049,1.21,.06,black);
    // Front polycarbonate is cut around the fan casings, transom and doorway.
    for(const s of [-1,1]){
      front(s*2.30,1.56,D,.40,2.12,white,1);
      front(s*.75,1.56,D,.50,2.12,white,1);
      front(s*1.55,1.01,D,1.10,1.02,white,1);
      box(s*2.10,1.56,D,.05,2.12,.06,black);
      box(s*1.00,1.56,D,.055,2.12,.06,black);
      box(s*.485,1.325,D,.079,2.65,.10,black);
      box(s*.46,3.04,D,.047,.84,.065,black);
      box(s*1.48,2.87,D,.043,.50,.062,black);
      // Wedges between the centre fan and each eave.
      quad([s*.435,R-.219,D],[s*W,E,D],[s*.435,E,D],[s*.435,E,D],white,2);
    }
    front(0,2.43,D,.94,.34,white,3);
    quad([0,R,D],[.445,R-.222,D],[.445,3.49,D],[0,3.49,D],white,2);
    quad([0,R,D],[-.445,R-.222,D],[-.445,3.49,D],[0,3.49,D],white,2);
    box(0,2.25,D,.96,.076,.098,black);
    box(0,.026,D,.92,.047,.14,0xe1ded4);
    batch=1; // The virtual door hinges on the right as seen from outside.
    front(0,1.127,D+.026,.85,2.14,white,3);
    for(const x of [-.417,.417])box(x,1.13,D+.028,.063,2.16,.059,black);
    for(const y of [.079,1.13,2.19])box(0,y,D+.029,.87,.061,.06,black);
    for(const sign of [-1,1]){
      box(-.37,1.02,D+.027+sign*.057,.035,.15,.043,0x151f25);
      box(-.317,1.065,D+.027+sign*.09,.145,.027,.03,black);
      for(const y of [.24,1.1,2.04])box(.45,y,D+.023+sign*.046,.031,.11,.033,silver);
    }
    batch=0;

    vents.forEach(([x,y,size],i)=>{
      // Folded galvanized shroud, external shutters and a recessed inner grille.
      const half=size*.5;
      for(const s of [-1,1]){
        box(x+s*(half-.017),y,D+.018,.036,size,.34,silver);
        box(x,y+s*(half-.016),D+.018,size,.034,.34,0xbbc8cd);
        box(x+s*(half-.022),y,D+.194,.040,size,.018,0xd4dce0);
        box(x,y+s*(half-.021),D+.195,size,.042,.017,0xe7eef2);
        for(let j=0;j<4;j++)box(x+s*(half-.022),y+size*(j/3-.5)*.94,D+.206,.014,.014,.008,0x475d6c);
      }
      // Illustrate the airflow only for a verified running channel.
      batch=8+i;
      front(x,y,D+.162,size-.055,size-.052,white,8);
      batch=11+i;
      for(let j=-4;j<=4;j++)box(x,y+j*(size-.05)/9,D+.188,size-.053,.015,.105,0xc4d6df);
      batch=0;
      front(x,y,D-.079,size-.036,size-.036,white,9,true);
      batch=2+i;
      front(x,y,D-.111,size*.932,size*.932,white,10,true);
      front(x,y,D-.047,size*.932,size*.932,white,10,true);
      batch=5;
      front(x,y,D-.143,size-.055,size-.055,white,11,true);
      batch=0;
      for(let j=0;j<2;j++){
        const side=j===1?1:-1;
        box(x+side*(half-.022),y,D-.154,.025,size,.013,0xcdd5d9);
        box(x,y+side*(half-.022),D-.153,size,.027,.014,0xa4b2be);
      }
    });
    // The cabinet is on the right when facing the door from inside.
    box(-1.58,.94,D-.165,.728,.921,.255,0xe2e7ea);
    box(-1.58,1.403,D-.175,.74,.025,.25,0x52734d);
    front(-1.58,.94,D-.305,.724,.92,white,12,true);
    for(let j=0;j<3;j++){
      const n=j===0?3:6;
      for(let i=0;i<n;i++){
        const x=-1.58+(i-(n-1)/2)*.0917,y=.94+(.5-[251,306,362][j]/512)*.92;
        box(x,y,D-.317,.027,.029,.02,j===2?0x1c2529:j===0&&i!==1?0xab222c:0x187141);
      }
    }
    beam([-1.65,.54,D-.13],[-1.64,.25,D-.12],.021,black);
    beam([-1.64,.25,D-.12],[-1.58,.01,D-.16],.021,black);
    for(let i=-2;i<=2;i++)beam([i*.31-1.55,.01,D-.16],[i*.32-1.55,.16,D-.18],.016,black);
    for(let i=0;i<2;i++)beam([-2.19,2.61,D-.07-i*.02],[2.19,2.61,D-.07-i*.02],.016,iron);
    for(let i=0;i<2;i++){
      box(-2.14+i*.022,1.91,D-.068,.015,1.39,.014,black);
      beam([-2.14+i*.022,1.22,D-.068],[-1.83,1.34,D-.17],.014,black);
    }
    box(-W+.06,1.05,D-1.1,.096,.305,.154,0xedece9);
    box(-W+.12,1.10,D-1.1,.04,.12,.112,0x37484a);
    box(-W+.04,.71,D-1.1,.018,.44,.02,black);
    // Low garden border on both sides of the entrance. Keep the passage clear.
    for(const dir of [-1,1])for(let i=0;i<10;i++){
      const x=dir*(.92+1.86*rnd()),z=D+.49+rnd()*.42,h=.16+rnd()*.18;
      front(x,h*.45,z,.44,h,white,14);
      side(x,h*.45,z,.34,h,white,14);
    }
    batch=6;
    front(0,1.43,6.15,11,4.8,white,15,true);
    flat(0,-.03,5.27,9,2.4,white,5);
    batch=7;
    flat(0,-.247,-.02,10.4,13,white,13);
    return batches.map(b=>new Float32Array(b));
  }

  // Both renderers share the same perspective camera.
  function camera(p,w,h){
    const {x,y,z,yaw,pitch,lens,door,inside}=p;
    const a=sin(yaw),b=cos(yaw),up=sin(pitch),f=cos(pitch);
    const right=[b,0,a],top=[-a*up,f,b*up],forward=[a*f,up,-b*f];
    const scale=(v,k)=>v.map(n=>n*k);
    const rows=[scale(right,lens*2/w),scale(top,lens*2/h),forward];
    const m=rows.flatMap(([r,s,t])=>[r,s,t,-r*x-s*y-t*z]);
    function project([u,v,w]){
      const depth=m[8]*u+m[9]*v+m[10]*w+m[11];
      return [(m[0]*u+m[1]*v+m[2]*w+m[3])/depth,(m[4]*u+m[5]*v+m[6]*w+m[7])/depth,depth];
    }
    return {m,project,door,inside};
  }
  function motion(n,cam,angles){
    if(n===1)return [.45,END+.025,cam.door*1.49,1];
    if(n>=2&&n<=4)return [...vents[n-2].slice(0,2),angles[n-2]??0,0];
    return [0,0,0,0];
  }
  const order=[7,0,1,8,9,10,11,12,13,2,3,4,5,6];
  function visiblePart(n,cam,angles){
    if(n===6)return cam.inside;
    if(n===7)return !cam.inside;
    if(n>=11)return angles[n-11]!==null;
    if(n>=8)return angles[n-8]===null;
    return true;
  }
  function webgl(canvas,meshes,atlas){
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
    if(!gl)return null;
    const program=gl.createProgram();
    function compile(type,src){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER,`
      attribute vec3 pos,tint;
      attribute vec2 uv;
      uniform vec4 horizontal,vertical,depth,turn;
      varying vec3 colour;
      varying vec2 tc;
      void main(){
        vec3 p=pos;
        float s=sin(turn.z),c=cos(turn.z);
        vec2 r=vec2(p.x,mix(p.y,p.z,turn.w))-turn.xy;
        r=mat2(c,-s,s,c)*r+turn.xy;
        p.x=r.x;
        if(turn.w>.5)p.z=r.y;else p.y=r.y;
        vec4 world=vec4(p,1.);
        float d=dot(world,depth);
        gl_Position=vec4(dot(world,horizontal),dot(world,vertical),1.001*d-.086,d);
        tc=uv;colour=tint;
      }`);
    compile(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec3 colour;
      varying vec2 tc;
      uniform sampler2D atlas;
      void main(){
        vec4 t=texture2D(atlas,tc);
        if(t.a<.04)discard;
        gl_FragColor=vec4(t.rgb*colour,t.a);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
    const data=new Float32Array(meshes.reduce((n,v)=>n+v.length,0)),starts=[];
    let cursor=0;for(const part of meshes){data.set(part,cursor);starts.push(cursor/8);cursor+=part.length}
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(const [name,n,offset] of [['pos',3,0],['uv',2,12],['tint',3,20]]){
      const id=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,n,gl.FLOAT,false,32,offset);
    }
    const loc=['horizontal','vertical','depth','turn'].map(k=>gl.getUniformLocation(program,k));
    return (cam,angles)=>{
      gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(let i=0;i<3;i++)gl.uniform4fv(loc[i],cam.m.slice(i*4,i*4+4));
      for(const n of order){
        if(!visiblePart(n,cam,angles))continue;
        gl.uniform4fv(loc[3],motion(n,cam,angles));
        gl.drawArrays(gl.TRIANGLES,starts[n],meshes[n].length/8);
      }
    };
  }

  // Same geometry on devices without hardware acceleration. Clip at the eye plane,
  // depth-test fragments and interpolate UVs with reciprocal depth.
  function software(canvas,meshes,atlas){
    const ctx=canvas.getContext('2d'),tex=atlas.getContext('2d').getImageData(0,0,2048,2048).data;
    let frame,depth,w,h;
    function triangle(a,b,c,g){
      const [ax,ay]=a,bx=b[0]-ax,by=b[1]-ay,cx=c[0]-ax,cy=c[1]-ay,det=bx*cy-cx*by;
      if(abs(det)<.01)return;
      const l=max(0,Math.ceil(min(ax,b[0],c[0]))),r=min(w-1,Math.floor(max(ax,b[0],c[0]))),
        top=max(0,Math.ceil(min(ay,b[1],c[1]))),bot=min(h-1,Math.floor(max(ay,b[1],c[1])));
      if(r<l||bot<top)return;
      const data=frame.data,fx=cy/det,fy=-cx/det,hx=-by/det,hy=bx/det;
      for(let y=top;y<=bot;y++){
        let s=fx*(l-ax)+fy*(y-ay),t=hx*(l-ax)+hy*(y-ay);
        for(let x=l,k=y*w+l;x<=r;x++,s+=fx,t+=hx,k++){
          if(s<-.000001||t<-.000001||s+t>1.000001)continue;
          const z0=(1-s-t)*a[2],z1=s*b[2],z2=t*c[2],z=z0+z1+z2;
          if(z<=depth[k])continue;
          const u=(z0*a[3]+z1*b[3]+z2*c[3])/z|0,v=(z0*a[4]+z1*b[4]+z2*c[4])/z|0;
          const j=(v*2048+u)*4,o=k*4,opacity=tex[j+3]/255;
          if(opacity<.04)continue;
          depth[k]=z;
          const under=(1-opacity)*data[o+3]/255,alpha=opacity+under;
          for(let ch=0;ch<3;ch++)data[o+ch]=(tex[j+ch]*g[ch]*opacity+data[o+ch]*under)/alpha;
          data[o+3]=alpha*255;
        }
      }
    }
    return (cam,angles)=>{
      if(w!==canvas.width||h!==canvas.height){
        w=canvas.width;h=canvas.height;depth=new Float32Array(w*h);frame=ctx.createImageData(w,h);
      }
      depth.fill(0);frame.data.fill(0);
      const m=cam.m;
      for(const n of order){
        if(!visiblePart(n,cam,angles))continue;
        const data=meshes[n],[x0,y0,angle,door]=motion(n,cam,angles),s=sin(angle),c=cos(angle);
        for(let i=0;i<data.length;i+=24){
          let raw=[];
          for(let j=i;j<i+24;j+=8){
            let x=data[j],y=data[j+1],z=data[j+2];
            if(angle){
              const dx=x-x0,dy=(door?z:y)-y0;
              x=x0+c*dx+s*dy;
              if(door)z=y0-s*dx+c*dy;else y=y0-s*dx+c*dy;
            }
            raw.push([m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],
              m[8]*x+m[9]*y+m[10]*z+m[11],data[j+3]*2048,data[j+4]*2048]);
          }
          if(raw.some(v=>v[2]<.043)){
            const clipped=[];
            let a=raw[2];
            for(const b of raw){
              if((a[2]<.043)!==(b[2]<.043))clipped.push(a.map((x,k)=>mix(x,b[k],(.043-a[2])/(b[2]-a[2]))));
              if(b[2]>=.043)clipped.push(b);
              a=b;
            }
            raw=clipped;
          }
          if(raw.length<3)continue;
          for(const v of raw){v[2]=1/v[2];v[0]=(1+v[0]*v[2])*w/2;v[1]=(1-v[1]*v[2])*h/2}
          for(let j=1;j<raw.length-1;j++)triangle(raw[0],raw[j],raw[j+1],data.subarray(i+5,i+8));
        }
      }
      ctx.putImageData(frame,0,0);
    };
  }

  function outdoor(w,h,a,tilt,zoom){
    const lens=max(w*.93,h*1.28),cy=mix(1.81,1.44,clamp(tilt/.38,0,1));
    let distance=0;
    for(const x of [-3.26,-2.56,0,2.56,3.26])for(const sign of [-1,1]){
      const y=abs(x)>3?-.24:x===0?RIDGE+.04:EAVE+.05;
      const z=sign*(y<0?4.34:3.42),dx=x*cos(a)-z*sin(a),dz=x*sin(a)+z*cos(a);
      const top=(y-cy)*cos(tilt)-dz*sin(tilt),near=dz*cos(tilt)+(y-cy)*sin(tilt);
      distance=max(distance,near+max(lens*abs(dx)/(.47*w),lens*abs(top)/(.46*h)));
    }
    distance/=zoom;
    return {x:sin(a)*distance*cos(tilt),y:cy+distance*sin(tilt),z:cos(a)*distance*cos(tilt),
      yaw:-a,pitch:-tilt,lens,door:0,inside:false};
  }
  function viewpoint(mode,w,h,pose){
    if(mode==='outside')return outdoor(w,h,pose.orbit,pose.tilt,pose.zoom);
    const close=mode==='panel',back=mode==='cooling';
    const base=close?{x:-1.32,y:1.27,z:1.53,yaw:PI+.175,pitch:-.16,lens:min(w*1.08,h*1.07)}:
      {x:0,y:1.53,z:back?1.64:-2.08,yaw:back?0:PI,pitch:.016,lens:min(w*.89,h*1.16)};
    base.yaw+=pose.turn;base.pitch+=pose.pitch;
    base.z=clamp(base.z+pose.step,-2.62,2.52);base.x+=pose.side;
    base.lens*=pose.zoom;
    return {...base,door:1,inside:true};
  }
  function tween(a,b,t){
    const out={};for(const k of ['x','y','z','pitch','lens','door'])out[k]=mix(a[k],b[k],t);
    out.yaw=a.yaw+Math.atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw))*t;
    out.inside=t>.5?b.inside:a.inside;return out;
  }
  const smooth=t=>t*t*(3-2*t);
  function entrance(from,to,t,w,h){
    // Face the door first. Pass the threshold at eye height, then look back.
    const focus={x:0,y:1.48,z:5.65,yaw:0,pitch:0,lens:min(w*.71,h*.93),inside:false,door:1};
    const mid={...focus,z:.57,inside:true};
    if(t<.36){
      // Orbit to the front instead of travelling through the shell from behind.
      const k=smooth(t/.36),view=tween(from,focus,k);
      const radius=mix(Math.hypot(from.x,from.z),focus.z,k);
      view.x=-radius*sin(view.yaw);view.z=radius*cos(view.yaw);
      return view;
    }
    if(t<.67)return tween(focus,mid,smooth((t-.36)/.31));
    return tween(mid,to,smooth((t-.67)/.33));
  }
  function newPose(){return {mode:'outside',orbit:.49,tilt:.265,zoom:1,turn:0,pitch:0,side:0,step:0}}
  function navigate(pose,action){
    const next=action==='enter'?'fans':action==='exit'?'outside':action;
    const prev={...pose,motion:null};
    const start=performance.now(),transition=(ms)=>{pose.motion={prev,start,ms}};
    if(['outside','fans','panel','cooling'].includes(next)){
      Object.assign(pose,newPose(),{mode:next});
      transition(action==='enter'?1700:action==='exit'?800:620);
    }else if(action==='rotate'){
      if(pose.mode==='outside')pose.orbit+=PI/2;else pose.turn+=PI/2;
      transition(370);
    }else if(action==='reset'){
      Object.assign(pose,newPose(),{mode:prev.mode});transition(360);
    }else if(action==='front'){
      Object.assign(pose,newPose(),{orbit:0,tilt:.026,zoom:1});transition(520);
    }else if(action==='forward'||action==='backward'){
      const view=viewpoint(pose.mode,1,1,pose),ds=action==='forward'?.62:-.62;
      const nz=clamp(view.z-ds*cos(view.yaw),-2.62,2.52);
      pose.step+=nz-view.z;pose.side+=clamp(view.x+ds*sin(view.yaw),-2.05,2.05)-view.x;
      transition(280);
    }else if(action==='zoom-in'||action==='zoom-out'){
      pose.zoom=clamp(pose.zoom*(action==='zoom-in'?1.22:1/1.22),.74,2.45);transition(250);
    }
  }

  // Keep one graphics context when telemetry refreshes replace the dashboard DOM.
  let engine;
  function renderer(target){
    if(!engine){
      const atlas=makeAtlas(),meshes=build();
      let canvas=target,draw;
      try{draw=webgl(canvas,meshes,atlas)}catch{canvas=target.cloneNode(false);target.replaceWith(canvas)}
      const fast=!!draw;
      if(!fast)draw=software(canvas,meshes,atlas);
      engine={canvas,draw,fast};
      canvas.onwebglcontextlost=e=>e.preventDefault();
      canvas.onwebglcontextrestored=()=>{
        if(engine.canvas!==canvas)return;
        engine.draw=webgl(canvas,meshes,atlas);engine.refresh?.();
      };
    }else{
      const {canvas}=engine;
      canvas.setAttribute('aria-label',target.getAttribute('aria-label'));
      if(canvas!==target)target.replaceWith(canvas);
    }
    return engine;
  }
  function mount(root,{devices,pose}){
    const view=renderer(root.querySelector('canvas')),{canvas,fast}=view;
    const fans=devices.filter(d=>d.type==='fan').sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).slice(0,3);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointers=new Map();
    let w=0,h=0,last=-100,frame=0,live=true,near=true;
    function redraw(){
      if(!live||frame||!near||document.hidden||!w||!h)return;
      frame=requestAnimationFrame(draw);
    }
    function draw(now){
      frame=0;if(!live||!near||document.hidden)return;
      if(now-last<(fast?15:32)){redraw();return}
      last=now;
      let dest=viewpoint(pose.mode,w,h,pose);
      if(pose.motion){
        const {prev,start,ms}=pose.motion,t=clamp((now-start)/ms,0,1);
        if(t>=1||reduced.matches)pose.motion=null;
        else{
          const a=viewpoint(prev.mode,w,h,prev);
          if(prev.mode==='outside'&&pose.mode!=='outside')dest=entrance(a,dest,t,w,h);
          else if(prev.mode!=='outside'&&pose.mode==='outside')dest=entrance(dest,a,1-t,w,h);
          else dest=tween(a,dest,smooth(t));
        }
      }
      const angles=vents.map((_,i)=>running(fans[i])?(reduced.matches?0:now*.005):null);
      const cam=camera(dest,w,h);
      view.draw(cam,angles);
      if(pose.motion||!reduced.matches&&angles.some(angle=>angle!==null))redraw();
    }
    function resize(){
      const width=root.clientWidth,height=root.clientHeight;
      if(!live||!width||!height)return;
      w=width;h=height;
      const ratio=min(window.devicePixelRatio||1,fast?2:1.45,sqrt((fast?2300000:540000)/(w*h)));
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      redraw();
    }
    view.refresh=redraw;
    const observer=new ResizeObserver(resize);observer.observe(root);
    const visibility=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      near=entries[0].isIntersecting;if(near)redraw();
    });
    visibility?.observe(root);resize();
    const distance=()=>{const [a,b]=[...pointers.values()];return max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    canvas.onpointerdown=e=>{
      if(e.button!==0||pointers.size>=2)return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      const point=pointers.get(e.pointerId);if(!point)return;
      const pinch=pointers.size===2?distance():0;
      const dx=(e.clientX-point.x)/w,dy=(e.clientY-point.y)/h;
      point.x=e.clientX;point.y=e.clientY;
      pose.motion=null;
      if(pinch)pose.zoom=clamp(pose.zoom*distance()/pinch,.74,2.45);
      else if(pose.mode==='outside'){
        pose.orbit-=dx*4;pose.tilt=clamp(pose.tilt+dy*1.55,.015,1.12);
      }else{
        pose.turn-=dx*3/pose.zoom;pose.pitch=clamp(pose.pitch+dy*1.7/pose.zoom,-1.13,1.13);
      }
      redraw();
    };
    canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
    canvas.onkeydown=e=>{
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}[e.key];
      if(!dir)return;
      e.preventDefault();pose.motion=null;
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        if(pose.mode==='outside')pose.orbit+=dir*.16;else pose.turn+=dir*.16;
      }else if(pose.mode==='outside')pose.tilt=clamp(pose.tilt+dir*.09,.015,1.12);
      else pose.pitch=clamp(pose.pitch+dir*.09,-1.13,1.13);
      redraw();
    };
    reduced.addEventListener?.('change',redraw);
    document.addEventListener('visibilitychange',redraw);
    return ()=>{
      live=false;view.refresh=null;observer.disconnect();visibility?.disconnect();cancelAnimationFrame(frame);
      reduced.removeEventListener?.('change',redraw);
      document.removeEventListener('visibilitychange',redraw);
      canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=canvas.onkeydown=null;
    };
  }
  window.mountGreenhouse=mount;
  window.greenhouseTour={newPose,navigate};
})();
