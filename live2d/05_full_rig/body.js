// Head 03 maps were authored at 30 degrees. Limit motion without rescaling the maps.
const faceLimit=20, motionScale=faceLimit/30
const $=id=>document.getElementById(id),rad=Math.PI/180,clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const defaults={x:0,y:0,z:0,eye:100,chin:100,hair:100,curve:0,leftEye:100,rightEye:100,lid:100,mouth:72,mood:0,blink:true,talk:false,swing:50,speed:100,breath:35,tilt:0,skirt:0}
for(const side of ['L','R'])for(const k of ['arm','elbow','wrist','leg','f0','f1','f2','f3','f4'])defaults[k+side]=0
let portrait=false
let p={...defaults},tab=0,side='L',motion=0,time=0,paused=false,closeup=false,lastKey='',last=0
const C=$('view'),ctx=C.getContext('2d')
function canvas(n){const el=document.createElement('canvas');el.width=el.height=n;return el.getContext('2d',{willReadFrequently:true})}
const face=canvas(512),buffer=canvas(512)
const image=n=>parts[n][2]
function draw(n){let [x,y,img]=parts[n];ctx.drawImage(img,x,y,img.width/2,img.height/2)}
function pivot(x,y,deg,fn){ctx.save();ctx.translate(x,y);ctx.rotate(deg*rad);ctx.translate(-x,-y);fn();ctx.restore()}
function path(d,fill,line,w=1){const a=new Path2D(d);if(fill){ctx.fillStyle=fill;ctx.fill(a)}if(line){ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke(a)}}
function ellipse(g,x,y,w,h,color){g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill()}
function head(x,y,z,open,lid){
 const key=[x,y,z,open,lid,p.leftEye,p.rightEye,p.mood,p.eye,p.chin,p.hair,p.curve].join()
 if(key!==lastKey){
 lastKey=key
 const g=buffer,base=image('head')
 g.clearRect(0,0,512,512);g.drawImage(base,0,0)
 for(let dir of [-1,1]){
  let cx=dir<0?196:316
  let h=(p.mood===1||p.mood===3&&dir===1)?0:lid*(dir<0?p.leftEye:p.rightEye)/100
  if(h<.99||p.mood===2||p.mood===4||p.mood===5){
   g.save();g.translate(cx,266);g.scale(-dir,1)
   const mask=new Path2D('M-35 -10 Q-7 -45 18 -33 L33 -17 L33 27 Q14 37 -17 29 Z')
   g.clip(mask);g.fillStyle='#fee9db';g.fillRect(-50,-50,100,100)
   if(h>.1){g.save();g.translate(0,10*(1-h));g.rotate(dir*(p.mood===4?.17:p.mood===5?-.18:0));g.scale(-dir,h)
    g.drawImage(base,cx-38,230,76,68,-38,-36,76,68);g.restore()}
   else {g.lineCap='round';g.strokeStyle='#441e29';g.lineWidth=5;g.stroke(new Path2D(p.mood===1||p.mood===3?'M-29 12 Q-5 -11 23 10':'M-31 2 Q-8 21 24 6'));g.lineWidth=2;g.stroke(new Path2D('M-22 8 l-8 -6 M-17 7 l-9 -9'))}
   g.restore()
   if(p.mood>=4){
    g.save();g.translate(cx,266);g.scale(-dir,1);g.lineCap='round'
    g.strokeStyle='#69343b';g.lineWidth=3.1
    g.stroke(new Path2D(p.mood===4?'M-19 -22 Q3 -22 18 -35':'M-21 -32 Q1 -26 21 -16'))
    if(p.mood===4 && h>.35)ellipse(g,-14,18,5,2.2,'#fffdf6')
    g.restore()
   }
  }
 }
 g.fillStyle='#ffebdb';g.fillRect(228,328,56,38)
 g.save();g.translate(256,346);g.lineWidth=2.2;g.strokeStyle='#522731';g.lineCap='round'
 if(open<.07){g.stroke(new Path2D(p.mood===4||p.mood===5?'M-16 5 Q0 -5 16 5':'M-18 -3 Q0 9 18 -3'))}
 else if(p.mood===2){ellipse(g,0,0,12,18*open,'#632835');ellipse(g,0,4*open,9,12*open,'#df8588')}
 else {g.scale(p.mood===5?.65:1,open);g.drawImage(base,228,328,56,38,-28,-18,56,38)}
 g.restore()
 // Only the body owns the collar. Continue the neck under the original chin.
 g.save()
 g.globalCompositeOperation='destination-out'
 g.fill(new Path2D('M199 382 L215 378 Q250 397 256 397 Q264 397 297 378 L314 382 L330 440 L182 440 Z'))
 g.restore()
 const pixels=render(g.getImageData(0,0,512,512).data,x/30,y/30,p.eye/100,p.chin/100,p.hair/100,z,p.curve)
 // Feather only the hair ends. Keep the jaw ink and the cheek silhouette intact.
 for(let j=290;j<417;j++)for(let i=0;i<512;i++){
  const edge=Math.abs(i-256)
  const fade=clamp((edge-65)/52,0,1)
  const limit=408-fade*56
  pixels[4*(512*j+i)+3]*=clamp((limit-j)/(8+fade*49),0,1)
 }
 face.putImageData(new ImageData(pixels,512),0,0)
 }
 ctx.save();ctx.translate(378,291);ctx.scale(.683,.683);ctx.translate(-256,-395)
 ctx.clip(new Path2D('M0 0 H512 V330 L421 330 L401 356 L372 373 L308 382 L278 408 L230 408 L181 381 L140 380 L99 353 L0 330 Z'))
 ctx.drawImage(face.canvas,0,0);ctx.restore()
}
// Palm facing the viewer. Local +Y points from the wrist toward fingertips.
function hand(curls){
 if(Math.min(...curls.slice(0,4))>94 && curls[4]<5){
  const ink='#60303d',skin='#ffe8d7'
  path('M-14 -9 Q-13 1 -21 19 L-20 41 Q-15 48 6 45 Q11 51 13 68 Q14 77 20 74 Q27 69 23 51 L22 27 Q14 11 14 -9Z',skin,ink,1.2)
  for(let i=0;i<4;i++){
   ctx.save();ctx.translate(-18,14+i*8)
   path('M0 0 Q-8 4 0 9 L20 9 Q28 3 20 0Z',skin,ink,1)
   path('M7 1 L8 4',null,'#d99586',.8);ctx.restore()
  }
  path('M8 17 Q4 32 16 43',null,'#d89790',1.1)
  return
 }
 const ink='#663940',skin='#ffe9dc',shade='#efb7a9'
 const palm=new Path2D('M-14 -10 Q-12 3 -18 21 Q-21 29 -17 39 L14 44 Q22 40 23 26 Q15 9 14 -10Z')
 const fingers=[[-14,36,-29,33,7.3],[-5,40,-11,44,8],[4,42,3,49,8.3],[13.6,40,18,44,8.2],[16,19,51,35,10.4]]
 const shapes=fingers.map(([x,y,angle,len,w],i)=>{
  const k=curls[i]/100, thumb=i===4
  if(i===2)angle-=10*curls[1]/100
  if(i===3)angle-=16*curls[2]/100
  const theta=(angle*(1-k)+(thumb?-71:0)*k)*rad
  const length=len*(1-(thumb?.29:.8)*k)
  const r=w/2,tip=r*(.59+.17*k),bend=thumb?3.3:-1.1
  const a=new Path2D()
  a.moveTo(-r-1,-3)
  a.bezierCurveTo(-r,length*.26,-tip+bend,length*.62,-tip,length-3)
  a.bezierCurveTo(-tip-.4,length+1.6,tip-.5,length+1.3,tip,length-3)
  a.bezierCurveTo(tip+bend,length*.67,r,length*.28,r+1,-3)
  return {x,y,k,theta,a,length,r,thumb}
 })
 ctx.lineJoin='round';ctx.lineCap='round'
 function finger(f,border){
  const {x,y,k,theta,a,length,r,thumb}=f
  ctx.save();ctx.translate(x,y);ctx.rotate(-theta)
  if(border){ctx.lineWidth=2.1;ctx.strokeStyle=ink;ctx.stroke(a)}
  else{
   const tint=ctx.createLinearGradient(-r,0,r,0)
   tint.addColorStop(0,shade);tint.addColorStop(.32,skin);tint.addColorStop(1,'#fff3e7')
   ctx.fillStyle=tint;ctx.fill(a)
  }
  ctx.restore()
 }
 ctx.lineWidth=2.1;ctx.strokeStyle=ink;ctx.stroke(palm)
 for(const f of shapes)finger(f,true)
 ctx.fillStyle=skin;ctx.fill(palm)
 for(const f of shapes)finger(f,false)
 path('M-14 -9 L14 -9 L14 6 Q2 1 -14 9Z',shade)
 path('M17 15 Q7 21 8 32 Q9 23 17 15 M-14 34 Q-4 32 6 26 Q-4 34 -14 34','#e8ae9f')
 for(const {x,y,k,r,thumb} of shapes){
  if(k<.32)continue
  ctx.save();ctx.globalAlpha=clamp((k-.32)*2.5,0,1)
  ctx.translate(x,y);ctx.scale(r/4,1)
  if(thumb){ctx.rotate(-2.12);ctx.scale(.92,1.5)}
  const drop=(thumb?18:13)*k
  path(`M-4 4 Q-5 1 -4 ${-drop+4} Q0 ${-drop-3} 4 ${-drop+4} L4 4`,skin,ink,.95)
  path(`M-2 ${3-drop} Q0 ${5-drop} 2 ${3-drop}`,null,'#df998f',.85)
  ctx.restore()
 }
}
const shoulderLift=16 // 756 × 1344 rig coordinates
function arm(s,a,e,w,curls,foreground=false){
 const left=s==='L',X=n=>left?n:756-n,sign=left?1:-1
 ctx.save()
 ctx.translate(0,-shoulderLift)
 pivot(X(263),392,sign*a,()=>{
  if(!foreground){
   ellipse(ctx,X(248),520,31,31,'#302e36')
   draw('upper'+s)
   return
  }
  pivot(X(248),520,sign*e,()=>{
   ellipse(ctx,X(163),683,13,12,'#ffe8d8')
   if(!w&&!curls.some(Boolean)&&Math.abs(e)<20)draw('hand'+s)
   else{
    ctx.save();ctx.translate(X(163),686);ctx.scale(sign,1);ctx.rotate((26+w)*rad);ctx.scale(Math.cos((a+e+w+26)*rad)>0?1:-1,1);hand(curls);ctx.restore()
   }
   draw('fore'+s)
  })
 })
 ctx.restore()
}
function backHair(s,sway){
 ctx.save()
 if(s==='R'){ctx.translate(756,0);ctx.scale(-1,1)}
 const shift=sway*13
 const shade=ctx.createLinearGradient(205,410,290,430)
 ;['#d98f95','#f2b3ac','#b96f7b','#874952','#ae6974','#7d414c'].forEach((col,i)=>shade.addColorStop(i/5,col))
 path(`M307 172 Q277 245 268 299 Q253 360 224 397 C189 470 ${168+shift} 561 ${206+shift} 612 Q${196+shift} 565 232 522 Q211 567 ${232+shift} 605 Q245 566 249 503 Q255 449 279 406 L381 299 L381 243 L350 231Z`,shade,'#492832',1.4)
 path(`M277 295 C246 387 ${194+shift} 482 ${207+shift} 563 Q${201+shift} 477 277 295`,'#f4bdb2')
 path(`M291 296 Q${208+shift} 477 ${225+shift} 559 Q${222+shift} 505 259 440 Q228 514 ${239+shift} 570`,null,'#683c48',1.6)
 path('M307 216 Q283 348 249 427 L279 402 L318 300Z','#aa626e')
 path('M315 236 Q296 325 282 349 M327 258 L317 329',null,'#61333e',1.4)
 ctx.restore()
}
// Continuous inner hair behind both sleeves and the waist ribbon.
function waistHair(sway){
 for(const side of [1,-1]){
  ctx.save()
  if(side<0){ctx.translate(756,0);ctx.scale(-1,1)}
  const dx=sway*side*7
  const shade=ctx.createLinearGradient(210,450,338,472)
  ;['#b5757a','#ad6c73','#97545f','#b7767c','#854854'].forEach((col,i)=>shade.addColorStop(i/4,col))
  path(`M298 246 Q248 314 239 375 Q${199+dx} 468 ${191+dx} 531 Q${186+dx} 586 212 630 L382 638 V332Z`,shade)
  path(`M260 386 Q${217+dx} 533 251 598 M268 412 Q${244+dx} 509 257 565 M284 436 Q269 488 281 534`,null,'#673844',1.25)
  path(`M243 449 Q${218+dx} 523 242 574 Q${224+dx} 520 243 449`,'#cc8588')
  ctx.restore()
 }
}
function waistBow(){
 for(const side of [1,-1]){
  ctx.save()
  if(side<0){ctx.translate(756,0);ctx.scale(-1,1)}
  const bow=ctx.createLinearGradient(264,520,316,540)
  bow.addColorStop(0,'#c2bec6');bow.addColorStop(1,'#918b97')
  path('M324 499 Q295 490 271 495 Q260 496 267 530 Q260 550 274 577 L322 570Z',bow,'#362b38',1.5)
  path('M313 532 Q295 521 282 521 M310 534 L285 534 M308 538 Q284 539 277 553',null,'#514754',1)
  ctx.restore()
 }
}
let lastYaw=0,drift=0,velocity=0,lastPose={}
let from=null,started=0
function paint(t){
 const blend=paused?1:clamp((performance.now()-started)/560,0,1)
 const ease=blend*blend*(3-2*blend)
 const value=k=>from&&ease<1?from[k]+(p[k]-from[k])*ease:p[k]
 if(blend===1)from=null
 const wave=Math.sin(t*3),breathe=Math.sin(t*2)*p.breath/100
 let x=p.x,y=p.y,z=p.z,mouth=p.mouth/100,blink=p.lid/100
 const phase=t%3.9
 if(p.blink)blink*=Math.min(1,Math.abs(phase-3.62)*8)
 if(p.talk)mouth=clamp(.42+.32*Math.sin(t*16)+.26*Math.sin(t*23),0,1)
 if(!paused){
  velocity=velocity*.71+(p.x-lastYaw)*.028-drift*.14
  drift=clamp(drift+velocity,-1,1)
  if(Math.abs(drift)+Math.abs(velocity)<.002)drift=velocity=0
 }
 lastYaw=p.x
 const sway=p.swing/100*(drift+(motion===4?.65*wave:0))
 if(motion===1){z+=4+wave*2;x+=4*wave}
 if(motion===2)y+=3*wave
 if(motion===3)z+=8
 if(motion===4){z+=wave*7;x+=wave*9}
 x=p.x+(x-p.x)*motionScale
 y=p.y+(y-p.y)*motionScale
 const W=C.width,H=C.height,scale=Math.min(W/980,H/1400)*(portrait?2.75:closeup?1.62:1)
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H)
 ctx.translate(W/2,portrait?H*.02:closeup?H*.05:H*.94-1325*scale);ctx.scale(scale,scale);ctx.translate(-378,0)
 for(let s of ['L','R'])pivot(s==='L'?325:431,850,(s==='L'?1:-1)*p['leg'+s],()=>draw('leg'+s))
 ctx.translate(0,breathe*5)
 pivot(378,560,p.tilt+(motion===4?wave*3:0),()=>{
  const rootShift=clamp(z,-15,15)*1.08+clamp(x,-faceLimit,faceLimit)*.17
  for(const s of ['L','R']){
   ctx.save()
   const offset=rootShift*.75+(s==='L'?-5:5)
   ctx.transform(1,0,-offset/360,1,offset*580/360,0)
   pivot(378,215,sway*3,()=>draw('hair'+s))
   ctx.restore()
  }
  waistHair(sway)
  backHair('L',sway);backHair('R',sway)
  waistBow()
  pivot(378,557,p.skirt+sway*1.4,()=>{
   path('M285 544 Q205 602 161 762 L252 804 H504 L595 762 Q551 602 471 544Z','#29272e','#17131c')
   draw('skirt')
  })
  // Keep the collar seated on the bodice as the head turns.
  path('M356 245 Q360 273 357 295 H399 Q396 273 400 245 Z','#df9f94','#5c333b',1.15)
  ctx.save()
  ctx.clip(new Path2D('M336 276 L355 270 L356 279 L363 280 L369 285 L378 286 L387 285 L394 280 L400 279 L401 270 L420 276 V318 H336Z'))
  draw('neck')
  ctx.restore()
  for(const x of [262,494])ellipse(ctx,x,416-shoulderLift,32,44,'#302d33')
  path('M477 288 Q509 297 515 369 L490 399 L470 314 Z','#c58289','#633742',1)
  draw('dress')
  const forearms=[]
  for(const s of ['L','R']){
   let a=value('arm'+s),e=value('elbow'+s),w=value('wrist'+s),f=Array.from({length:5},(_,i)=>value('f'+i+s))
   if(motion===1&&s==='L')w+=Math.sin(t*6)*19*ease
   if(motion===4){a+=wave*7;w+=Math.cos(t*5)*15}
   Object.assign(lastPose,{['arm'+s]:a,['elbow'+s]:e,['wrist'+s]:w})
   f.forEach((v,i)=>lastPose['f'+i+s]=v)
   arm(s,a,e,w,f)
   forearms.push([s,a,e,w,f])
  }
  ctx.save();ctx.beginPath();ctx.rect(250,303,256,109);ctx.clip();draw('dress');ctx.restore()
  for(const s of ['L','R']){
   ctx.save()
   const offset=rootShift*.6+(s==='L'?-4:4)
   ctx.transform(1,0,-offset/132,1,offset*388/132,0)
   pivot(s==='L'?305:451,256,sway*.45,()=>draw('lock'+s))
   ctx.restore()
  }
  head(clamp(x,-faceLimit,faceLimit),clamp(y,-faceLimit,faceLimit),clamp(z,-15,15),mouth,blink)
  for(const pose of forearms)arm(...pose,true)
 })
}
function button(parent,label,action,on=false){
 const el=document.createElement('button');el.textContent=label;el.onclick=action;el.className=on?'on':'';parent.append(el);return el
}
const motions=['待機','手を振る','指さし','ピース','ダンス']
function choose(i){
 from={...p,...lastPose};started=performance.now();motion=i;time=0
 for(let s of ['L','R']){
  const [a,e,w,...f]=i===4?[30,113,13,0,0,0,0,0]:s==='R'?[0,0,0]:[[0,0,0],[22,112,5],[15,121,12,90,95,90,0,79],[40,132,-18,100,98,0,0,83]][i]
  p['arm'+s]=a;p['elbow'+s]=e;p['wrist'+s]=w
  for(let n=0;n<5;n++)p['f'+n+s]=f[n]||0
 }
 document.querySelectorAll('footer .move').forEach((el,j)=>el.classList.toggle('on',i===j))
 ui()
}
const panel=$('panel')
function section(t){const h=document.createElement('h3');h.textContent=t;panel.append(h)}
function row(type='line'){const el=document.createElement('div');el.className=type;panel.append(el);return el}
function range(k,name,min=0,max=100){
 const l=document.createElement('label');l.innerHTML='<span>'+name+'</span><input type="range" min="'+min+'" max="'+max+'" value="'+p[k]+'"><output>'+p[k]+'</output>'
 const input=l.children[1];input.oninput=()=>{p[k]=+input.value;l.lastChild.value=p[k]};panel.append(l)
}
function check(k,name){const l=document.createElement('label');l.innerHTML='<input type="checkbox">'+name;l.firstChild.checked=p[k];l.firstChild.onchange=()=>p[k]=l.firstChild.checked;panel.append(l)}
function ui(){
 panel.replaceChildren();$('tabs').replaceChildren()
 ;['表情','腕・指','全身','頭部'].forEach((n,i)=>button($('tabs'),n,()=>{tab=i;ui()},tab===i))
 if(tab===0){
  section('表情プリセット')
  const grid=row('grid')
  ;['通常','笑顔','驚き','ウインク','悲しい','怒り'].forEach((n,i)=>button(grid,n,()=>{p.leftEye=p.rightEye=100;p.mood=i;p.mouth=[72,95,100,65,0,27][i];p.lid=[100,100,100,100,70,86][i];ui()},p.mood===i))
  section('目と口');range('lid','目の開き');range('leftEye','画面左の目');range('rightEye','画面右の目');range('mouth','口の開き');check('blink','自動まばたき');check('talk','おしゃべり（自動口パク）')
  section('顔の向き');angles()
  const h=row('hint');h.textContent='ステージをドラッグして顔の向きを調整できます。'
 }else if(tab===1){
  section('操作する腕');const r=row()
  ;['L','R'].forEach((s,i)=>button(r,i?'画面右':'画面左',()=>{side=s;ui()},side===s))
  range('arm'+side,'肩',-15,85);range('elbow'+side,'ひじ',-12,155);range('wrist'+side,'手首',-62,62)
  section('手の形');const g=row('grid')
  ;['パー','グー','ピース','指さし','親指を立てる'].forEach((name,i)=>button(g,name,()=>{[ [0,0,0,0,0],[100,100,100,100,90],[100,100,0,0,80],[100,100,100,0,85],[100,100,100,100,0]][i].forEach((v,j)=>p['f'+j+side]=v);p['wrist'+side] ||= 1;ui()}))
  section('指の曲げ具合');['小指','薬指','中指','人差し指','親指'].forEach((n,i)=>range('f'+i+side,n))
 }else if(tab===2){
  section('動き');range('swing','髪の揺れ');range('breath','呼吸');range('speed','再生速度 %',20,180)
  section('姿勢');range('tilt','上体の傾き',-6,6);range('skirt','スカート',-6,6)
  range('legL','画面左の脚',-5,13);range('legR','画面右の脚',-5,13)
 }else{
  section('頭部リグ 03');angles();range('eye','目',80,120);range('chin','あご',80,120);range('hair','髪',80,120);range('curve','左あごの丸み',-5,5)
  section('顔の向き 9方向　±'+faceLimit+'°');const g=row('grid')
  ;['↖','↑','↗','←','正面','→','↙','↓','↘'].forEach((n,i)=>button(g,n,()=>{p.x=(i%3-1)*faceLimit;p.y=(1-Math.floor(i/3))*faceLimit;p.z=0;ui()}))
 }
}
function angles(){range('x','左右',-faceLimit,faceLimit);range('y','上下',-faceLimit,faceLimit);range('z','傾き',-15,15)}
motions.forEach((m,i)=>button(document.querySelector('footer'),m,()=>choose(i)).classList.add('move'))
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'▶ 再生':'Ⅱ 停止'}
$('reset').onclick=()=>{p={...defaults};choose(0)}
$('save').onclick=()=>{const a=document.createElement('a');a.download='KANON.png';a.href=C.toDataURL();a.click()}
$('zoom').onclick=()=>{portrait=false;closeup=!closeup;$('zoom').textContent=closeup?'全身表示':'上半身'}
$('bg').onchange=e=>$('stage').className=e.target.value
let mouthDrag=false,mouthStart=0,mouthBase=0
function drag(e){const b=C.getBoundingClientRect();
 if(mouthDrag){p.talk=false;p.mouth=clamp(Math.round(mouthBase+(e.clientY-mouthStart)*2),0,100);ui();return}
 p.x=clamp(Math.round(((e.clientX-b.left)/b.width-.5)*95*motionScale),-faceLimit,faceLimit);p.y=clamp(Math.round((.5-(e.clientY-b.top)/b.height)*80*motionScale),-faceLimit,faceLimit);ui()}
C.onpointerdown=e=>{
 C.setPointerCapture(e.pointerId)
 const b=C.getBoundingClientRect(),scale=Math.min(b.width/980,b.height/1400)*(portrait?2.75:closeup?1.62:1)
 const top=portrait?b.height*.02:closeup?b.height*.05:b.height*.94-1325*scale
 mouthDrag=Math.abs(e.clientX-b.left-b.width/2-p.x*scale)<32*scale&&Math.abs(e.clientY-b.top-top-(259-p.y*.55)*scale)<22*scale
 mouthBase=p.mouth;mouthStart=e.clientY;drag(e)
}
C.onpointermove=e=>{if(C.hasPointerCapture(e.pointerId))drag(e)}
for(let i=0;i<64;i++){const star=document.createElement('span');star.textContent=i%5?'·':'✦';star.style.cssText='position:absolute;left:'+i*37.2%99+'%;top:'+i*i*7.7%94+'%;font-size:'+(9+i%14)+'px;opacity:'+(i%6+2)/10;document.querySelector('.stars').append(star)}
function frame(now){
 if(now-last>=32){
  if(!paused)time+=Math.min(.07,(now-last)/1000)*p.speed/100
  last=now
  if(C.width!==Math.round(C.clientWidth*2)||C.height!==Math.round(C.clientHeight*2)){C.width=C.clientWidth*2;C.height=C.clientHeight*2}
  paint(time)
 }
 requestAnimationFrame(frame)
}
Promise.all(Object.values(parts).map(async a=>{const im=new Image();im.src=a[2];await im.decode();a[2]=im})).then(()=>{choose(0);requestAnimationFrame(frame)})






button(document.querySelector('.bar'),'アップ',()=>{portrait=true;closeup=true;$('zoom').textContent='全身表示'})
const review=document.createElement('dialog')
review.style.cssText='border:none;border-radius:16px;width:min(95vw,880px);padding:10px;background:#f8f5f7'
document.body.append(review)
function inspect(page){
 const old={p,motion,paused,from,closeup,portrait,time,lastPose,started,lastYaw,drift,velocity}
 const [w,h]=[C.width,C.height]
 review.replaceChildren()
 const bar=document.createElement('div');bar.className='line';review.append(bar);bar.style.cssText='position:sticky;top:0;background:#f8f5f7;z-index:1'
 ;['姿','顔・首','表情','腕','手','背景','切替'].forEach((n,i)=>button(bar,n,()=>inspect(i),page===i))
 bar.style.flexWrap='wrap';bar.style.gap='3px'
 for(const b of bar.children)b.style.cssText='padding:6px 3px;font-size:12px;white-space:nowrap'
 button(bar,'閉じる',()=>review.close())
 const grid=document.createElement('div');review.append(grid)
 grid.style.cssText='display:grid;gap:2px;margin-top:6px;grid-template-columns:repeat('+[2,3,3,2,2,2,3][page]+',1fr)'
 paused=true;portrait=closeup=false;lastPose={};C.width=980;C.height=1400
 function cell(img,box,bg='#fff'){
  const [x,y,w,h]=box,el=document.createElement('canvas')
  el.width=w;el.height=h;el.style.cssText='width:100%;height:auto;background:'+bg
  el.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h)
  const still=new Image();still.src=el.toDataURL();still.style.cssText=el.style.cssText;grid.append(still)
 }
 const bust=[110,0,760,610],faceBox=[305,12,370,322],hands=[110,130,760,450]
 function take(i,params={},box=bust,bg){
  p={...defaults,blink:false,breath:0,swing:0};choose(i);Object.assign(p,params);paint(0);cell(C,box,bg)
 }
 if(page===0){
  const ref=new Image();ref.style.cssText='width:100%;background:white';ref.src='ORIGINAL_ART';grid.append(ref)
  take(0,{mouth:100},[112,0,756,1344])
 }
 if(page===1)for(let y of [20,0,-20])for(let x of [-20,0,20])take(0,{x,y},faceBox,'#51ca87')
 if(page===2){
  for(let mood=0;mood<6;mood++)take(0,{mood,mouth:[72,95,100,65,0,27][mood],lid:[100,100,100,100,70,86][mood]},faceBox)
  for(let lid of [0,45,100])take(0,{leftEye:lid,rightEye:lid,mouth:lid},faceBox)
 }
 if(page===3)for(const [a,e,r] of [[-15,-12,-62],[85,0,62],[30,155,-62],[15,155,62],[0,0,0],[30,114,5]]){
  take(0,{armL:a,armR:a,elbowL:e,elbowR:e,wristL:r,wristR:r},[0,120,980,680],'#34cc87')
 }
 if(page===4){
  for(let i of [1,3,2,0])take(i,{},[180,85,480,450])
  take(4,{f0L:100,f1L:100,f2L:100,f3L:100,f0R:100,f1R:100,f2R:100,f3R:100},hands)
  take(4,{},hands)
 }
 if(page===5)for(let bg of ['white','#18bf77'])take(0,{},[112,0,756,1344],bg)
 if(page===6){
  p={...defaults};choose(0);paint(0);paused=false
  for(const i of [1,3,2]){choose(i);for(const ms of [80,260,560]){started=performance.now()-ms;paint(0);cell(C,[65,95,560,690])}}
 }
 C.width=w;C.height=h
 ;({p,motion,paused,from,closeup,portrait,time,lastPose,started,lastYaw,drift,velocity}=old)
 document.querySelectorAll('footer .move').forEach((el,j)=>el.classList.toggle('on',motion===j))
 ui();paint(time);if(!review.open)review.showModal()
}
button(document.querySelector('header'),'点検',()=>inspect(0))
