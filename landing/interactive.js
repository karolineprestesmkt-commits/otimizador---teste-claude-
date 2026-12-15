(()=>{
const q=s=>document.querySelector(s), motion=matchMedia('(prefers-reduced-motion: reduce)'), mark=q('#mark'), c=q('#prisms'),g=c.getContext('2d')
let x=0,y=0,rx=0,ry=0,open=false,gap=0,active=true
function aim(e){let r=mark.getBoundingClientRect();x=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));y=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1))}
mark.onpointermove=aim;mark.onpointerleave=()=>x=y=0
mark.onclick=()=>{open=!open;mark.setAttribute('aria-pressed',open);q('#hint').textContent=open?'Juntar os blocos':'Separar os blocos';if(motion.matches)draw(0)}
function draw(t){
let k=motion.matches?1:.085
rx+=(x-rx)*k;ry+=(y-ry)*k;gap+=(Number(open)-gap)*k
g.clearRect(0,0,1200,960);g.setTransform(2,0,0,2,0,0)
let a=.59+rx*.29,b=.49+ry*.21,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
for(let i=2;i>=0;i--){
let h=27+83*i,u=(i-1)*(108+gap*48),v=110+(motion.matches?0:Math.sin(t*.0016+i*.8)*7)-gap*(i-1)*24
function p(dx,dy,z){let X=u+dx,Y=v+dy,Z=X*sa+z*ca;return [300+X*ca-z*sa,238+Y*cb+Z*sb]}
let A=p(-48,0,92),B=p(48,0,92),C=p(48,-h,92),D=p(-48,-h,92),E=p(48,0,-92),F=p(48,-h,-92),G=p(-48,-h,-92)
// A câmera olha as faces de cima dos blocos.
function face(points,colors,start,end){
let grad=g.createLinearGradient(...start,...end);colors.forEach((v,j)=>grad.addColorStop(j/(colors.length-1),v))
g.beginPath();points.forEach(pt=>g.lineTo(...pt));g.closePath();g.fillStyle=grad;g.fill();g.lineJoin='round';g.lineWidth=1.6;g.strokeStyle='#f4afffb0';g.stroke()}
face([A,B,C,D],['#300650','#8404ce','#e763ff'],A,C)
face([B,E,F,C],['#420083','#8a0be2','#ef8bff'],B,F)
face([D,C,F,G],['#a01bfa','#f48dff','#fff1ff','#c94cff','#8012ec'],D,F)
}
if(active&&!motion.matches)requestAnimationFrame(draw)
}
new IntersectionObserver(([r])=>{let prev=active;active=r.isIntersecting;if(active&&!prev)draw(performance.now())}).observe(mark)
motion.onchange=()=>draw(0);draw(0)
const swipe=q('#swipe'),reveal=q('#reveal')
function setSplit(v){
 const score=Math.round(42+54*v/100)
 swipe.value=v
 reveal.style.setProperty('--tilt',(3.6*v-9).toFixed(3)+'deg')
 reveal.style.setProperty('--cut',v+'%')
 q('#points').textContent=score
 q('#points').style.color='hsl('+(34+120*v/100)+' 92% 74%)'
 q('#phase').textContent=v===0?'ANTES':v===100?'DEPOIS':'COMPARANDO'
 swipe.setAttribute('aria-valuetext',score+' de 100 em SEO, '+Math.round(v)+'% otimizado')
}
function followPointer(e){
 const bounds=swipe.getBoundingClientRect()
 const margin=parseFloat(getComputedStyle(reveal).getPropertyValue("--grip"))
 setSplit(Math.min(100,Math.max(0,e.clientX-bounds.left<=margin?0:bounds.right-e.clientX<=margin?100:100*(e.clientX-bounds.left)/bounds.width)))
}
swipe.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 e.preventDefault()
 swipe.focus({preventScroll:true})
 swipe.setPointerCapture(e.pointerId)
 followPointer(e)
}
swipe.onpointermove=e=>{if(swipe.hasPointerCapture(e.pointerId))followPointer(e)}
swipe.onpointerup=e=>{if(swipe.hasPointerCapture(e.pointerId)){followPointer(e);swipe.releasePointerCapture(e.pointerId)}}
swipe.oninput=()=>setSplit(Number(swipe.value))
setSplit(0)
})()
