precision highp float;
in vec4 bed, banks, depth;
uniform sampler2D uSpring;

uniform float uTime;
uniform float uIce, uSurge, uGold;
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
    float x=bed.x, s=bed.y, fall=bed.z, ford=bed.w;
    float split=banks.x, roll=banks.y, gate=banks.z, spill=banks.w;
    float h=depth.x*(1.+uSurge), wet=depth.z, back=max(0.,-depth.w);
    if (wet<=0.) { finalColor=vec4(0.); return; }
    float t=uTime;
    float deep=smoothstep(.9,2.9,h);
    float dam=back*(1.-smoothstep(-.12,.16,gate));
    float pool=dam*smoothstep(-4.8,-1.2,gate);
    // Use the painted curls as relief. Separate long undulations, fine
    // ripples and the standing eddy so individual motifs don't march in step.
    float phase=s*.023;
    float speed=clamp(sqrt(h),.28,1.85);
    float cycle=fract(t*.83);
    float slip=(speed-1.)*430./.83;
    float a=s-slip*(cycle-.5), b=s-slip*(fract(cycle+.5)-.5);
    float crossfade=smoothstep(.15,.85,abs(cycle*2.-1.));
    float bend=sin(phase*.72-t*2.35+sin(phase*.31+t*.73));
    float swell=sin(x*4.+phase-t*3.7+.75*bend);
    float eddy=sin(x*5.+swell+gate*4.+t*3.);
    float u=x*.42+.5+.044*bend+.064*swell+dam*.13*eddy;
    float drift=.035*sin(t*1.2+phase*.19);
    float shift=t*.801-drift;
    vec3 longwave=mix(texture(uSpring,vec2(u,a*.00182-shift)).rgb,
                       texture(uSpring,vec2(u,b*.00182-shift)).rgb,crossfade);
    vec3 shortwave=texture(uSpring,vec2(u*1.37+.24*swell,s*.0039-t*1.63+.23*longwave.r)).rgb;
    vec3 still=texture(uSpring,vec2(u+.1*eddy,phase*.1+t*.065)).rgb;
    float held=max(dam,smoothstep(.8,1.,back));
    vec3 relief=mix(mix(longwave,shortwave,.34),still,max(held,1.-smoothstep(.04,.72,h)));
    float rough=shortwave.g-.64;
    float nose=smoothstep(.10,.52,depth.w)*smoothstep(.015,.14,h)*(1.-smoothstep(.46,2.4,h));
    float steep=fall*(1.-held);
    float width=min(1.,pow(h,.68)*1.02)+.47*deep*(1.-split)+.033*rough-.062*steep+.093*pool;
    width+=uSurge*(.13+.06*swell)*(1.-split);
    width+=nose*(rough*.44+.09)+ford*(rough*.35+.06*swell);
    width=min(width,1.61-.095*ford);
    // Exposed ledge stones retain separate, tapering threads between drips.
    float drip=(1.-smoothstep(.02,.26,h))*fall*wet*(.5+.5*sin(t*6.+s*.09));
    width+=drip*.125;
    float lane=mix(x,sign(x)*(2.*abs(x)-1.),split);
    float river=lane+(1.-min(1.,width))*(.22*bend+.13*swell);
    float d=width-abs(river);
    float inside=split*smoothstep(.0,.35,abs(x));
    float water=smoothstep(-.04,.045,d)*max(drip,smoothstep(.003,.054,h));
    float leak=smoothstep(.79,.96,shortwave.g)*drip*smoothstep(.0,.22,.46-abs(river));
    water=max(water,leak);
    float shore=(1.-smoothstep(.0,.52,d))*(1.-ford);
    float wall=(.88-.26*x)*shore+.39*(split-inside);
    float glint=relief.r+.32*rough+.065*split+.15*ford;

    float bright=clamp(.25+.94*(relief.g-.42)+.108*swell+.36*steep+.15*ford+.12*pool,0.,1.);
    vec3 sea=mix(vec3(.012,.215,.267),vec3(.18,.837,.837),bright);
    sea=mix(sea,vec3(.045,.125,.184),clamp(.82*wall,0.,.92));
    // Long, intermittent broken reflections of the sunset, stretched
    // horizontally across flatter pieces of water.
    float sky=sin(phase*.49+.53*bend+.41*t);
    float fleck=sin(phase*4.7+x*2.+rough*2.6+2.*swell+t*1.67);
    float mirror=smoothstep(.59,.99,fleck)*(1.-steep)*smoothstep(.25,.85,d);
    sea=mix(sea,vec3(.53,.49,.64),mirror*.40);
    sea=mix(sea,vec3(1.,.714,.413),mirror*.47*smoothstep(.72,.98,sky));
    float crest=clamp(uSurge*.31+roll*.79+pool*(1.13+.57*eddy)+nose*1.06+deep*.32+steep*.4,0.,1.);
    float foam=smoothstep(.31,.79,glint+.08*swell+.46*crest);
    foam=max(foam,crest*smoothstep(.60,.92,shortwave.g+.14*bend));
    foam=max(foam,nose*smoothstep(.46,.86,shortwave.g+rough)*.88);
    foam*=.98-.55*wall;
    sea=mix(sea,vec3(.81,.975,.94),foam);
    // A trapped leaf and small grains are carried at the foot of the bore.
    if (nose>.04) {
        float lip=h-.23+.061*swell;
        float dx=x-.43*sin(t*3.6+phase*.15);
        float leaf=1.-smoothstep(.75,1.,abs(dx*5.)+abs((lip-.24*dx)*13.));
        float grit=smoothstep(.86,.96,shortwave.r)*smoothstep(.0,.23,.27-abs(lip));
        sea=mix(sea,vec3(.44,.24,.09),grit*nose);
        sea=mix(sea,vec3(.92,.53,.12),leaf*min(1.,nose*2.));
    }
    float ice=0.;
    if (depth.y>.001 || uIce>0.) {
        // Snow rafts catch on the banks. Keep moving dark water in the gaps.
        float clump=smoothstep(.46,.76,longwave.g+.42*rough+.09*bend);
        float slush=clamp(depth.y,0.,1.)*(.18+.77*clump);
        vec3 snow=mix(vec3(.29,.56,.69),vec3(.86,.95,.96),clamp(.42+glint+.27*swell-.44*wall,0.,1.));
        sea=mix(sea,snow,slush);
        if (uIce>0.) {
            vec2 p=vec2(x*1.42,s*.015);
            p+=.11*(still.gb-.5);
            float cut=crack(p);
            float sheen=smoothstep(.73,.92,sin(dot(p,vec2(2.3,3.4))+.48*bend));
            vec3 frost=mix(vec3(.05,.28,.41),vec3(.72,.91,.97),
                clamp(.24+.52*still.g+.20*sheen-.55*wall+.16*swell,0.,1.));
            frost=mix(frost,vec3(.91,.98,1.),cut*(.48+.44*still.g));
            ice=smoothstep(0.,.35,uIce*1.39-.28*rough-.76*max(0.,1.-abs(x)));
            sea=mix(sea,frost,ice);
        }
    }
    // Sunset flashes on the broken faces of ripples near either bank.
    if (uGold > 0.) {
        float bank = d+.09*swell+.14*rough;
        float rim = smoothstep(-.03,.09,d)*(1.-smoothstep(.18,.54,bank));
        float ripple = .47*longwave.g+.27*shortwave.r+.23*swell+.14*fleck+.18*glint;
        float catchLight = smoothstep(.34,.55,ripple)*rim*smoothstep(.09,.54,h);
        vec3 amber = mix(vec3(.85,.36,.055),vec3(1.,.79,.25),smoothstep(.30,.59,ripple));
        amber = mix(amber,vec3(1.,.96,.71),smoothstep(.65,.87,ripple));
        sea = mix(sea,amber,catchLight*(1.-.21*depth.y));
    }
    float plume=1.-smoothstep(.24,.98,spill+.19*rough+.09*swell);
    float alpha=water*(.68+.32*smoothstep(.09,.69,h))*(1.-ford*max(0.,.70-.38*foam-.44*deep-.13*pool)*(1.-ice))*plume;
    float stain=wet*(1.-smoothstep(.84*wet,1.13*wet+.003,abs(lane)))*.55*(1.-.81*ford)*(1.-step(.001,spill));
    vec3 slate=vec3(.018,.065,.102);
    finalColor=vec4(sea*alpha+slate*stain*(1.-alpha),alpha+stain*(1.-alpha));
}
