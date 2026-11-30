// Original score and foley. Event times are seconds on the exported film clock.
const sampleRate = 48000;
const tau = 2 * Math.PI;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

export function createSoundtrack(seconds, { foley = true } = {}) {
  const count = Math.round(seconds * sampleRate);
  const left = new Float32Array(count), right = new Float32Array(count);
  let seed = 32917;
  const noise = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2147483648 - 1);

  function sound(start, length, pan, voice) {
    const first = Math.round(start * sampleRate);
    const size = Math.min(count - first, Math.round(length * sampleRate));
    const l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
    for (let i=0; i<size; i++) {
      const t=i/sampleRate, x=voice(t, t/length);
      left[first+i] += x*l; right[first+i] += x*r;
    }
  }
  function pluck(start, midi, gain, pan, decay=.23, bell=false) {
    const f = hz(midi), length = decay*5.8;
    sound(start,length,pan,(t,u)=>{
      const attack=1-Math.exp(-t/.005), a=tau*f*t;
      const body=Math.sin(a+.34*Math.sin(a*2)*Math.exp(-t/.06)) +
        .26*Math.sin(a*(bell?3.99:2.002))*Math.exp(-t/.16) +
        .12*Math.sin(a*(bell?6.06:3.005))*Math.exp(-t/.075);
      return gain*attack*Math.exp(-t/decay)*(1-u)*body;
    });
  }

  // The mallets answer the catch, then leave space around the paper exchange.
  const beat=.395;
  const bars=[
    [48,55,64,67], [45,52,60,64], [50,57,65,69], [43,55,62,65],
    [48,55,64,67], [53,57,60,65], [45,52,60,64], [43,55,62,65], [50,57,65,69], [43,55,62,65], [48,55,64,67]
  ];
  for (const [bar, notes] of bars.entries()) {
    const t=.12 + bar*4*beat;
    pluck(t,notes[0],.24,-.04,.27);
    pluck(t+2*beat,notes[1]-12,.18,.05,.24);
    for (const off of [.63,1.68,2.63,3.67]) {
      notes.slice(1).forEach((note,i)=>pluck(t+off*beat+i*.014,note,.055,.24-i*.2,.145));
    }
  }
  for (const [t,n,v] of [
    [.22,72,.15],[.51,76,.13],[.94,79,.17],[1.26,81,.13],[1.80,79,.16],
    [2.64,76,.16],[3.20,74,.14],[3.56,76,.17],[4.24,79,.16],[4.78,77,.15],
    [5.47,74,.11],[6.25,76,.17],[6.57,79,.17],[6.96,84,.21],[7.45,81,.14],
    [8.12,79,.13],[8.74,76,.17],[9.14,72,.15],[9.86,77,.16],[10.36,79,.15],
    [11.05,81,.12],[11.71,79,.10],[12.19,76,.15],[12.86,77,.13],[13.40,79,.15],
    [14.09,84,.18],[14.48,83,.15],[15.03,81,.14],[15.73,79,.13],
    [16.33,76,.16],[16.74,79,.17],[17.14,81,.15],[17.60,84,.23]
  ]) pluck(t,n,v,-.13,.22,true);
  [48,55,64,67,72].forEach((n,i)=>pluck(17.58+i*.026,n,.15,.16-i*.08,.37));

  function rustle(start,length,gain,pan,pulse=0) {
    let air=0,mid=0,last=0;
    sound(start,length,pan,(t,u)=>{
      const n=noise(); air+=.105*(n-air); mid+=.52*(n-mid);
      const fibre=(mid-air)*.60+(n-last)*.14; last=n;
      const env=Math.sin(Math.PI*u)**1.7;
      return gain*env*(1+pulse*Math.sin(tau*(17*t+27*t*t)))*fibre;
    });
  }
  function knock(start,frequency,gain,pan) {
    let skin=0;
    sound(start,.13,pan,(t,u)=>{
      skin+=.56*(noise()-skin);
      return gain*(1-Math.exp(-t/.0015))*(1-u)*
        (.46*skin*Math.exp(-t/.025)+Math.sin(tau*frequency*t+1.9*(1-Math.exp(-t/.012)))*Math.exp(-t/.029));
    });
  }
  // Every paper sound is a contact event. The airborne sequence has only score.
  if (foley) {
    knock(1.03,470,.27,-.20);
    for(const [start,length,gain,pan] of [[1.25,.12,.33,-.23],[1.46,.13,.37,-.19],
      [6.32,.14,.24,-.22],[6.55,.21,.33,-.22],[6.84,.17,.27,-.18],[11.63,.13,.22,.04],[12.06,.18,.23,.07]])
      rustle(start,length,gain,pan,.30);
    knock(7.38,106,.21,-.18);
    [8.49,8.96,9.43,9.90,10.37,10.75].forEach((t,i)=>knock(t,112+i%2*15,.13,i%2?.06:-.10));
    // Low stove sizzle, ceramic and a spoon against the pan.
    let last=0;
    sound(13.74,4.60,.43,(t,u)=>{
      const n=noise(), hiss=n-last; last=n;
      return .023*hiss*Math.min(1,t/1.3,(1-u)*16)*(.74+.26*Math.cos(7*t)**2);
    });
    [14.77,15.61,16.39,17.22].forEach((t,i)=>{
      knock(t,590,.14,.54); pluck(t+.006,i===1?91:94,.083,.52,.093,true);
    });

  }

  const pcm=new Uint8Array(44+count*4), view=new DataView(pcm.buffer);
  const tag=(pos,txt)=>{for(let i=0;i<txt.length;i++) pcm[pos+i]=txt.charCodeAt(i);};
  tag(0,'RIFF'); view.setUint32(4,pcm.length-8,true); tag(8,'WAVE'); tag(12,'fmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,2,true);
  view.setUint32(24,sampleRate,true); view.setUint32(28,sampleRate*4,true);
  view.setUint16(32,4,true); view.setUint16(34,16,true); tag(36,'data'); view.setUint32(40,count*4,true);
  for (let i=0;i<count;i++) {
    const fade=Math.min(1,i/480,(count-i)/9600);
    // Two short room reflections preserve transients on phone speakers.
    const l=left[i]+.13*(right[i-1493]||0)+.057*(left[i-3541]||0);
    const r=right[i]+.11*(left[i-1871]||0)+.061*(right[i-2953]||0);
    view.setInt16(44+i*4,Math.round(30700*fade*Math.tanh(2.35*l)),true);
    view.setInt16(46+i*4,Math.round(30700*fade*Math.tanh(2.35*r)),true);
  }
  return pcm;
}
