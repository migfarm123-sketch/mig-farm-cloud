// Orthographic greenhouse in model space (length, depth, height). Equipment
// locations are illustrative. Only verified switch states drive the animation.
window.mountGreenhouse=function(root,config){
  const {devices,icon,onRotate,dark}=config;
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  let a=config.rotation,w,h,u,co,si,frame,live=true,drag;
  const tilt=.405,rise=Math.sqrt(1-tilt*tilt);
  const fans=devices.filter(d=>d.type==='fan').sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  const pad=devices.find(d=>d.type==='pad'),pump=devices.find(d=>d.type==='pump'),shade=devices.find(d=>d.type==='shade');
  const running=f=>f?.on===true&&f.validUntil>Date.now();
  const moving=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&
    (fans.some(running)||pump?.on||pad?.on||[1,2].includes(shade?.motion));
  const depth=([x,z])=>co*z-si*x;
  const p=([x,z,y=0])=>[w/2+u*(x*co+z*si),h/2+u*(tilt*depth([x,z])-rise*(y-1.53))];
  function path(points,fill,stroke,width=.025){
    ctx.beginPath();
    points.forEach((pt,i)=>{const [x,y]=p(pt);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(.55,width*u);ctx.stroke()}
  }
  const line=(a,b,c,d)=>path([a,b],null,c,d);
  function oval(pos,l,r,fill,angle=0){
    ctx.beginPath();ctx.ellipse(...p(pos),u*l,u*r,angle,0,Math.PI*2);
    ctx.fillStyle=fill;ctx.fill();
  }
  const flat=(x,z,y,l,b,c)=>path([[x,z,y],[x+l,z,y],[x+l,z+b,y],[x,z+b,y]],c);
  function box(x,z,y,l,b,height,top,side,end){
    const X=x+(si<0?l:0),Z=z+(co>0?b:0),Y=y+height;
    path([[x,Z,y],[x+l,Z,y],[x+l,Z,Y],[x,Z,Y]],side);
    path([[X,z,y],[X,z+b,y],[X,z+b,Y],[X,z,Y]],end);
    flat(x,z,Y,l,b,top);
  }
  function pipe(a,b,c='#6f9694',size=.082){
    line(a,b,c,size);line(a,b,'#edffff',size*.38);
  }
  function tree(x,z,height){
    oval([x+.1,z,.02],.56,.21,'#1a502135');
    line([x,z,0],[x,z,height*.7],'#724c2b',.103);
    const [cx,cy]=p([x,z,height*.63]),r=u*height*.24;
    const g=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r);
    g.addColorStop(0,'#bedf69');g.addColorStop(.43,'#6fab48');g.addColorStop(1,'#246a43');
    oval([x,z,height*.61],height*.211,height*.407,g);
    oval([x,z,height*.41],height*.176,height*.216,'#16553132');
  }
  function draw(time){
    co=Math.cos(a);si=Math.sin(a);
    const extent=7.4*Math.abs(si)+4.45*Math.abs(co);
    u=Math.min(w/(15.5*Math.abs(co)+9.5*Math.abs(si)+1),h/(2*extent*tilt+4.1));
    ctx.clearRect(0,0,w,h);
    ctx.lineJoin='round';ctx.lineCap='round';
    let seed=173;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    // Floating turf plinth, stepping stones and service path.
    ctx.save();ctx.shadowColor=dark?'#0008':'#19534852';ctx.shadowOffsetY=u*.36;ctx.shadowBlur=u*.65;
    flat(-7.3,-4.38,-.32,14.6,8.76,'#365948');ctx.restore();
    box(-7.3,-4.38,-.4,14.6,8.76,.32,'#adc995','#819971','#597f68');
    box(-7.3,-4.38,-.09,14.6,8.76,.09,'#a9cd77','#93b657','#80a957');
    for(let i=0;i<480;i++){
      const x=rand()*14.4-7.2,z=rand()*8.6-4.3;
      if(Math.abs(x)>5.4||Math.abs(z)>3.04)oval([x,z],rand()*.09,.021,i%2?'#56862262':'#ffffb58f');
    }
    flat(-5.94,-3.31,.005,11.9,6.62,'#3b612a50');
    for(let i=0;i<17;i++)box(-5.82+i*.685,3.29,0,.65,.64,.052,'#e2e2d1','#afa992','#a4a287');
    for(let k=0;k<3;k++)box(5.73+k*.51,-.56,0,.46,1.12,.05,'#eeebdb','#bcb69b','#b8b398');
    const plants=[[-6.55,-3.56,2.25],[-5.92,-3.83,1.35],[6.47,-3.48,2.55],[6.86,-2.59,1.51],[6.51,3.5,1.68],[5.87,3.86,.87],[-6.75,3.48,.84]];
    const trees=front=>plants.filter(pos=>(depth(pos)>0)===front).forEach(pos=>tree(...pos));
    trees(false);
    box(-5.65,-3.13,.01,11.3,6.26,.15,'#e2e6d8','#a5b9aa','#91a99a');
    for(let i=0;i<11;i++)flat(-5.45+i,-.45,.169,.975,.9,i%2?'#f2f0da':'#f8f4eb');
    const X=5.52,Z=3,Y=2.83,H=4.27;
    const nearX=si>=0?-X:X,nearZ=co>=0?Z:-Z;
    function wall(z,front){
      path([[-X,z,.14],[X,z,.14],[X,z,Y],[-X,z,Y]],front?'#8ce7e331':'#74bfc66b');
      for(let i=0;i<=8;i++){
        const x=-X+i*X/4;
        pipe([x,z,.14],[x,z,Y],'#6d9da1',.075);
        if(i<8)path([[x+.06,z,.2],[x+.2,z,.2],[x+.72,z,Y-.1],[x+.54,z,Y-.1]],'#eaffff30');
      }
      for(const y of [.23,.46,1.46,Y])pipe([-X,z,y],[X,z,y],'#629594',y===Y?.13:.059);
      for(const x of [-X,X])pipe([x,z,.25],[x-Math.sign(x)*X/4,z,Y],'#74a19c',.042);
    }
    function end(x){
      path([[x,-Z,.14],[x,Z,.14],[x,Z,Y],[x,0,H],[x,-Z,Y]],'#c7eeed68');
      for(const z of [-3,-1.5,0,1.5,3])pipe([x,z,.13],[x,z,H-Math.abs(z)*.48]);
      for(const y of [.21,Y])pipe([x,-Z,y],[x,Z,y]);
      if(x>0){
        path([[x,-.68,.2],[x,.68,.2],[x,.68,2.36],[x,-.68,2.36]],'#74babe80','#eaffff',.08);
        pipe([x,0,.2],[x,0,2.34]);
        oval([x,.19,1.25],.049,.065,'#27423b');
      }
    }
    end(-nearX);wall(-nearZ,false);
    for(const z of [-2.35,-1.08,1.08,2.35].sort((a,b)=>co*(a-b))){
      box(-5.17,z-.46,.17,10.34,.92,.31,'#8c663f','#ba925f','#916c44');
      flat(-5.08,z-.375,.49,10.16,.75,'#6c512e');
      for(let j=0;j<18;j++){
        const i=si>0?17-j:j,x=-4.82+i*.568;
        const y=1.12+rand()*.33;
        line([x,z,.46],[x,z,y],'#457330',.052);
        for(let k=0;k<14;k++){
          const v=rand()*6.28,off=rand()*.32;
          oval([x+Math.cos(v)*off,z+Math.sin(v)*off,.61+(y-.61)*(k/13)],.198,.106,
           (k<6?['#286236','#317f42','#508f2f']:['#6fae2d','#87be32','#479c3f','#a6cb3c'])[Math.floor(rand()*(k<6?3:4))],v);
        }
        if(j%3!==1){
          oval([x-.12,z+.22,.92],.093,.083,'#d95527');
          oval([x+.04,z+.25,.83],.072,.073,'#f3932b');
        }
      }
    }
    wall(nearZ,true);end(nearX);
    // Transparent panes, roof trusses and shade rail.
    for(const z of [-nearZ,nearZ]){
      path([[-X,z,Y],[X,z,Y],[X,0,H],[-X,0,H]],z===nearZ?'#b3e8f04d':'#d1fcff74');
      for(let i=0;i<=8;i++){
        const x=-X+i*X/4;
        pipe([x,z,Y],[x,0,H],'#789f9e',.082);
        if(i%3===0&&i<8)path([[x+.1,z,Y],[x+.64,z,Y],[x+1.18,0,H],[x+.62,0,H]],'#fff4');
      }
      pipe([-X,z/2,(Y+H)/2],[X,z/2,(Y+H)/2],'#91b0ac',.048);
    }
    pipe([-X,0,H],[X,0,H],'#649294',.145);
    if(shade){
      pipe([-X,-nearZ*.87,3.14],[X,-nearZ*.87,3.14],'#305f54',.2);
      if([1,2].includes(shade.motion)){
        const dx=((time/500)%1)*(shade.motion===1?1:-1);
        for(let i=-4;i<=4;i++)line([i+dx,-nearZ*.87,3.19],[i+dx+.23,-nearZ*.87,3.19],'#ffd675',.1);
      }
    }
    function turbine(z,d){
      const x=-5.65,y=1.73;
      box(x-.12,z-.71,y-.71,.21,1.42,1.42,'#d3e9e6','#8caeac','#eef8f2');
      const point=(r,v)=>[x-.14,z+r*Math.cos(v),y+r*Math.sin(v)];
      path(Array.from({length:32},(_,j)=>point(.62,j*Math.PI/16)),'#254d54','#88a9a8',.064);
      for(let j=0;j<5;j++){
        const v=j*1.25664+(running(d)?time/305:0);
        path([point(.095,v),point(.52,v+.16),point(.55,v+.62),point(.38,v+.73),point(.11,v+.45)],running(d)?'#c7ff98':'#b4d6cf');
      }
      path(Array.from({length:18},(_,j)=>point(.148,j*Math.PI/9)),'#f1fcf8');
    }
    if(nearX<0)fans.slice(0,3).forEach((f,i)=>turbine(-1.87+i*1.87,f));
    if(pad&&nearZ>0){
      box(2.39,3.03,.32,2.56,.19,1.59,'#e7f4f2','#497e86','#254450');
      for(let i=0;i<14;i++)line([2.5+i*.18,3.24,.4],[2.5+i*.18,3.24,1.82],pad.on?'#6fdbf4':'#a4c8c7',.068);
      if(pad.on)for(let i=0;i<10;i++)oval([2.55+i*.244,3.26,1.78-((time/760+i*.31)%1)*1.3],.041,.079,'#d5ffff');
    }
    if(pump&&nearX<0){
      box(-6.91,1.41,.02,.97,1.32,.18,'#dedddd','#adbabb','#8f9a94');
      box(-6.8,1.58,.21,.71,.91,.55,'#7ad3d5','#198ba1','#147086');
      pipe([-6.43,2.23,.65],[-6.43,2.23,1.18],'#256673',.145);
      pipe([-6.43,2.23,1.18],[-5.5,2.23,1.18],pump.on?'#27cbff':'#256673',.145);
    }
    trees(true);
    for(const [el,pos] of pins){
      const [x,y]=p(pos);
      el.style.left=x+'px';el.style.top=y+'px';
    }
  }
  const pins=[];
  function pin(d,pos){
    if(!d)return;
    const el=document.createElement('button');
    el.type='button';el.className='g-pin'+(d.on?' running':'');el.dataset.detail=d.id;el.dataset.gardenKey='pin'+d.id;
    el.title=d.name+' · '+d.text;el.setAttribute('aria-label',el.title);
    el.innerHTML=icon(d.type);
    if(d.type==='fan'&&running(d))el.classList.add('verified');
    root.querySelector('.g-pins').append(el);
    pins.push([el,pos]);
  }
  fans.slice(0,3).forEach((d,i)=>pin(d,[-5.91,(i-1)*2.21,2.19]));
  pin(pad,[3.7,3.16,1.38]);pin(pump,[-6.35,2.29,.43]);pin(shade,[1,-2.15,3.57]);
  let last=0;
  function animate(time){
    if(!live||document.hidden)return;
    if(!last||time-last>33){draw(time);last=time}
    if(moving())frame=requestAnimationFrame(animate);
  }
  function resize(){
    if(!live)return;
    w=root.clientWidth;h=root.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    draw(0);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(root);resize();
  if(moving()&&w&&h)frame=requestAnimationFrame(animate);
  canvas.onpointerdown=e=>{drag={x:e.clientX,a};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(drag){a=drag.a+(e.clientX-drag.x)*.009;onRotate(a);draw(performance.now())}};
  canvas.onlostpointercapture=()=>{drag=null};
  return ()=>{live=false;observer.disconnect();cancelAnimationFrame(frame)};
};
