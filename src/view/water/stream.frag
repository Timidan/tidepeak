precision highp float;
in vec2 vUV;
in vec4 vFlow;
uniform float uTime;
uniform float uIce;
out vec4 finalColor;

// Irregular seams between neighbouring facets in solid ice.
float crack(vec2 p) {
    vec2 base = floor(p);
    vec2 best = vec2(8.);
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) {
        vec2 cell = base + vec2(float(i),float(j));
        vec2 r = fract(sin(vec2(dot(cell,vec2(42.,17.)),dot(cell,vec2(5.,23.))))*157.5);
        vec2 offset = cell + .16 + .68*r - p;
        float d = dot(offset,offset);
        best = vec2(min(d,best.x),min(best.y,max(best.x,d)));
    }
    return 1.-smoothstep(.015,.097,best.y-best.x);
}

void main() {
    float h = max(0.,vFlow.x);
    float ford = vFlow.z;
    float s = vUV.y;
    float t = uTime * (1.-uIce);
    float y = (s-vFlow.w)*.046;
    float curl = sin(y+sin(y*.6)+t*1.7);
    float width = min(53.,32.*sqrt(min(1.,h)) + 8.*max(0.,h-1.) + ford*5.);
    float a = vUV.x + 2.2*curl + 1.4*sin(y*1.7+2.*t) + 6.*(1.-min(h,1.))*sin(s*.024);
    float edge = width - abs(a) + 1.6*sin(y*2.8+a*.1);
    float wet = (1.-smoothstep(26.,33.,abs(vUV.x))) * .46 * (1.-ford);
    vec3 ink = vec3(.013,.122,.19);
    float cover = smoothstep(-2.5,0.,edge) * smoothstep(.002,.055,h);
    float x = a/max(width,1.);
    float ripple = sin(x*9.+1.3*curl+sin(y*.56-x*2.));
    float glint = sin(y*1.34+x*5.+sin(y*.66)*2.)*.5+.5;
    float ribbon = sin(6.*x+2.*sin(y*.45)+ripple*.4);
    vec3 sea = mix(vec3(.0,.34,.54),vec3(.01,.94,.95),
                   .51+.23*ribbon+.15*ripple+.11*glint-.18*x);
    sea += vec3(.0,.15,.14)*smoothstep(.72,.8,ribbon);
    float white = smoothstep(.88,.97,ripple)*smoothstep(.48,.75,glint);
    float foam = (1.-smoothstep(3.,5.5,edge))*(.62+.38*curl);
    foam += smoothstep(.7,.9,glint)*smoothstep(.55,.78,abs(x))*smoothstep(-.6,.3,ripple);
    sea = mix(sea,vec3(.86,1.,1.),min(1.,foam+white));
    float slush = clamp(vFlow.y,0.,1.);
    sea = mix(sea,vec3(.65,.91,1.)+.28*smoothstep(.15,.5,ripple+glint-.6),slush*.91);
    if (uIce>.5) {
        vec2 p = vec2(vUV.x,s)*.032;
        float cut = crack(p);
        float sheen = smoothstep(.73,.8,sin(dot(p,vec2(2.3,3.4))));
        sea = mix(vec3(.22,.69,.95),vec3(.82,.99,1.),.55-.27*x+.22*sheen);
        sea = mix(sea,vec3(1.),cut);
    }
    sea = mix(ink,sea,smoothstep(.4,2.6,edge));
    float alpha = cover * (1.-ford*.46*(1.-uIce));
    finalColor = vec4(sea*alpha+ink*wet*(1.-alpha),alpha+wet*(1.-alpha));
}
