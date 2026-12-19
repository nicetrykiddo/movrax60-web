import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {random,paint} from './material';

export function keep(scene:T.Scene){
 const rng=random(989);
 const grain=paint(512,512,c=>{
 c.fillStyle='#888';c.fillRect(0,0,512,512);
 for(let n=2;n<=512;n*=2){
 const s=512/n;
 for(let i=0;i<n*n;i++){
 c.fillStyle=rng()>.5?'#fff1':'#0001';
 c.fillRect(i%n*s,Math.floor(i/n)*s,s,s);
 }
 }
 });
 grain.colorSpace=T.NoColorSpace;
 const stone=new T.MeshStandardMaterial({color:0x687587,roughness:.94,map:grain,bumpMap:grain,bumpScale:.031});
 const brass=new T.MeshStandardMaterial({color:0xc8a06b,roughness:.38,metalness:.4});
 const lamp=new T.MeshBasicMaterial({color:0xffdb9a});
 const batches=new Map<T.Material,T.Matrix4[]>();
 const pivot=new T.Object3D();
 function block(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material=stone,angle=0){
 pivot.position.set(x,y,z);pivot.rotation.set(0,0,angle);pivot.scale.set(w,h,d);pivot.updateMatrix();
 if(!batches.has(m))batches.set(m,[]);
 batches.get(m)!.push(pivot.matrix.clone());
 }
 function pier(x:number,z:number,h:number,width:number){
 block(x,h/2-5,z,width,h,width);
 for(let i=0;i<5;i++){
 const y=h-5-i*.17;
 block(x,y,z,width*(1.32-i*.069),.15,width*(1.32-i*.069),i===2?brass:stone);
 }
 for(const s of [-1,1])block(x+width*.38*s,(h-5)/2-1,z+width*.48,.115,h-4,.19);
 }
 for(const side of [-1,1]){
 for(let i=0;i<15;i++){
 const z=-7-i*3.45;
 const x=side*4.36;
 pier(x,z,9.8,1.02);
 block(side*4.08,-1.82,z,1,.29,3.5);
 block(side*4,-1.56,z,.68,.2,3.5,brass);
 block(side*3.865,.56,z,.11,1.6,.114,lamp);
 block(side*3.84,.56,z,.09,1.92,.075,brass);
 for(let k=0;k<13;k++){
 const a=Math.PI/2*k/12;
 block(side*(4.35*Math.cos(a)),4.76+4.35*Math.sin(a),z,.51,.57,.94,stone,side*a);
 }
 if(i%3===0){
 const fire=new T.PointLight(0xffb065,10,6);
 fire.position.set(side*3.46,.48,z+.34);scene.add(fire);
 }
 }
 for(let i=0;i<22;i++){
 const x=side*(6.6+rng()*34),z=-11-rng()*62;
 const h=6+rng()*13,w=1.5+2*rng();
 pier(x,z,h,w);
 const spire=new T.Mesh(new T.ConeGeometry(w*.81,5.4,8),stone);
 spire.position.set(x,h-2.31,z);scene.add(spire);
 for(let j=0;j<6;j++)block(x,h-6.5-j*1.67,z+w*.503,.14,.76,.06,rng()<.62?lamp:brass);
 }
 }
 for(let n=0;n<49;n++){
 for(let k=0;k<7;k++)block((k-3)*1.17,-2.53-rng()*.029,7-n*1.51,1.168,.49,1.5);
 for(const side of [-1,1])block(side*2.84,-2.281,7-n*1.51,.04,.015,1.51,brass);
 }
 for(const [material,matrices] of batches){
 const batch=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.016),material,matrices.length);
 matrices.forEach((m,i)=>batch.setMatrixAt(i,m));scene.add(batch);
 }
 return {brass};
}
