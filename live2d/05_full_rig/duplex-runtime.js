// Render only after every texture is ready. Leave the fallback in place on failure.
const fallback = document.getElementById('character-image')
C.width = C.height = 768
C.setAttribute('role','img')
C.setAttribute('aria-label','AIアイドルKANON')
portrait = true
p.mouth = 0
p.breath = 55
let target = 0
function animate(now){
 if (!C.isConnected) return
 if (now-last>=32) {
  last=now
  p.mouth=Math.round(target*50)*2
  paint(now/1000)
 }
 requestAnimationFrame(animate)
}
Promise.all(Object.values(parts).map(async part=>{
 const img=new Image()
 img.src=part[2]
 await img.decode()
 part[2]=img
})).then(()=>{
 paint(0)
 C.id=fallback.id
 fallback.replaceWith(C)
  window.kanonAvatar={
  setMouth(value){target=clamp(value,0,1)},
  setExpression(choice){
   const index=['normal','smile','surprise','wink','sad','angry'].indexOf(choice)
   p.mood=Math.max(0,index)
   p.lid=[100,100,100,100,70,86][p.mood]
  }
 }
 requestAnimationFrame(animate)
}).catch(error=>console.warn('KANON avatar fallback',error))

