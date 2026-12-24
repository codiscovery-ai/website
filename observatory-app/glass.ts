import * as T from "three";
import { shared, sunDirection } from "./model";

// A solid glass ball, traced per pixel: light bends in, crosses the glass and
// bends out to the room behind. A ball gathers light at its far side, so a lamp
// shows as a bright spot that moves with it. No light leaves the glass.
const vertex = `
attribute vec2 look;
uniform vec3 lampAt;
varying vec3 vN,vV,vL;
varying vec2 vLook;
void main(){
 mat4 m=modelMatrix*instanceMatrix;
 vec4 p=m*vec4(position,1.);
 vN=mat3(m)*position;
 vV=cameraPosition-p.xyz;
 vL=normalize(lampAt-(m*vec4(0.,0.,0.,1.)).xyz);
 vLook=look;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragment = `
varying vec3 vN,vV,vL;
const vec3 dye=vec3(.55,1.6,2.35);
varying vec2 vLook;
uniform float day,on;
uniform vec3 lamp,sun;
vec3 room(vec3 d){
 vec3 wall=mix(vec3(.66,.55,.47),vec3(.36,.28,.22),smoothstep(-.3,.9,d.x*.7+d.y*.6));
 vec3 bench=mix(vec3(.80,.62,.46),vec3(.42,.29,.19),smoothstep(0.,1.,-d.y));
 return mix(bench,wall,smoothstep(-.1,.08,d.y))*day;
}
float window(vec3 d){
 vec3 a=normalize(cross(vec3(0.,1.,0.),sun)),b=cross(sun,a);
 vec2 p=vec2(dot(d,a),dot(d,b));
 vec2 e=smoothstep(vec2(.27,.32),vec2(.23,.28),abs(p));
 return e.x*e.y*smoothstep(.012,.03,abs(p.x))*step(0.,dot(d,sun));
}
void main(){
 vec3 N=normalize(vN),V=normalize(vV);
 vec3 d=refract(-V,N,1./1.46);
 float chord=-2.*dot(N,d),thick=.5*chord;
 vec3 away=refract(d,-(N+d*chord),1.46);
 float glow=vLook.x,real=vLook.y,open=smoothstep(.5,1.,day);
 #define gather(l,k) exp(-k*dot(cross(N+.6*(l),d),cross(N+.6*(l),d)))
 vec3 tint=exp(-dye*thick*1.15);
 vec3 body=room(away)*vec3(.93,.96,.95)*(1.-.62*smoothstep(.45,.95,1.-dot(N,V)));
 body=mix(body,vec3(.58,.51,.45)*day,.15*(1.-open));
 body=mix(body,body*tint+tint*tint*.16*thick,real*open);
 body+=mix(vec3(1.,.96,.9),exp(-dye*.55)*1.5,real)*.42*gather(sun,9.)*open;
 float spot=gather(vL,7.);
 body+=lamp*on*.16*gather(vL,16.);
 vec3 lit_=lamp*(.2+.55*thick*thick*thick)+(lamp*.85+.2)*spot*.8;
 body=mix(body,lit_+body*.35,glow*mix(.5,.97,smoothstep(.15,.85,thick)));
 vec3 r=reflect(-V,N);
 float rim=.04+.96*pow(1.-max(dot(N,V),0.),5.);
 vec3 c=mix(body,room(r)*1.15,rim*.85)+window(r)*(.12+.75*open);
 c+=(lamp*.5+.5)*on*.8*smoothstep(.988,.996,dot(r,vL));
 float clear=(1.-min(1.,glow*1.6))*(1.-real*open)*smoothstep(.25,.85,thick);
 float shine=max(max(c.r,c.g),c.b);
 gl_FragColor=vec4(c,1.-.3*clear*(1.-smoothstep(.75,1.1,shine)));
}`;
export const lampOn = { value: 0 },
  lampColor = { value: new T.Color() },
  lampAt = { value: new T.Vector3() };
export function balls(count: number) {
  const g = new T.SphereGeometry(1, 40, 28);
  const look = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  g.setAttribute("look", look);
  const mesh = new T.InstancedMesh(
    g,
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      uniforms: {
        day: shared.day,
        lamp: lampColor,
        on: lampOn,
        lampAt,
        sun: { value: sunDirection },
      },
    }),
    count,
  );
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.renderOrder = 4;
  return { mesh, look };
}
