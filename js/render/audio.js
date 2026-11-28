// ===== Original sampled combat foley, synthesized fallback, and adaptive score =====
'use strict';
const SFX = (() => {
  let ac = null, master = null, noiseBuf = null, musicGain = null, musicKey = null, currentTrack = null;
  let scoreDuck = null, effectsGain = null, weaponBed = null, ambienceGain = null, room = null;
  let pendingMusic = null, currentChapter = null, inBattle = false, battleMuted = false, battleSpeed = 1;
  const scoreEnvelope = { until: 0, depth: 1, attack: .012, release: .16 };
  const weaponEnvelope = { until: 0, depth: 1, attack: .004, release: .075 };
  let effectsLevel = 0, musicLevel = 0;
  const battleVoices = new Set();
  const lastPlay = new Map();
  const samples = new Map();

  function ensure() {
    if (ac) { resume(); return true; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = .78;
      const compressor = ac.createDynamicsCompressor?.();
      if (compressor) {
        compressor.threshold.value = -13;
        compressor.knee.value = 17;
        compressor.ratio.value = 4;
        compressor.attack.value = .003;
        compressor.release.value = .13;
        master.connect(compressor).connect(ac.destination);
      } else master.connect(ac.destination);
      scoreDuck = ac.createGain();
      scoreDuck.connect(master);
      effectsGain = ac.createGain();
      effectsGain.gain.value = effectsLevel = vol();
      effectsGain.connect(master);
      weaponBed = ac.createGain();
      weaponBed.connect(effectsGain);
      ambienceGain = ac.createGain();
      ambienceGain.gain.value = effectsLevel;
      ambienceGain.connect(scoreDuck);
      musicGain = ac.createGain();
      musicLevel = musicVolume();
      musicGain.gain.value = musicLevel * .42;
      musicGain.connect(scoreDuck);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
      const samples = noiseBuf.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
        if (document.hidden) { clearBattleVoices(); ac.suspend?.().catch(() => {}); }
        else resume();
      });
      resume();
      if (pendingMusic) {
        const wanted = pendingMusic;
        pendingMusic = null;
        startMusic(wanted.key, wanted.chapter);
      }
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (ac.state === 'suspended' && (typeof document === 'undefined' || !document.hidden)) ac.resume().catch(() => {});
  }

  function vol() { return typeof SAVE === 'undefined' ? .7 : SAVE?.settings?.sfx ?? .7; }

  function setEffectsVol(volume) {
    if (!ac || !effectsGain) return;
    const level = Math.max(0, Math.min(1, volume));
    if (level === effectsLevel) return;
    effectsLevel = level;
    const t = ac.currentTime;
    effectsGain.gain.setTargetAtTime(level, t, .018);
    ambienceGain.gain.setTargetAtTime(level, t, .08);
  }

  function env(node, t, attack, decay, peak) {
    node.gain.setValueAtTime(.0001, t);
    node.gain.linearRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
  }

  // The game preloads the PCM data as a classic script so local-file mode works
  // even on browsers that disallow fetch() against a folder on disk.
  function combatSample(name) {
    if (samples.has(name)) return samples.get(name);
    const bank = typeof IRON_COMBAT_PCM === 'undefined' ? null : IRON_COMBAT_PCM;
    const packed = bank?.samples[name];
    if (!packed || typeof atob !== 'function') return null;
    const raw = atob(packed);
    const sample = ac.createBuffer(1, raw.length / 2, bank.rate);
    const channel = sample.getChannelData(0);
    for (let i=0; i<channel.length; i++) {
      const low = raw.charCodeAt(i * 2), high = raw.charCodeAt(i * 2 + 1);
      channel[i] = ((low | high << 8) << 16 >> 16) / 32768;
    }
    samples.set(name, sample);
    return sample;
  }

  // Each cue has its own gain and pan, so related layers move and fade together.
  function cue({ gain = 1, pan = 0, weapons = false } = {}) {
    const bus = ac.createGain();
    const position = ac.createStereoPanner?.();
    const output = weapons ? weaponBed : effectsGain;
    bus.gain.value = gain;
    if (position) {
      position.pan.value = Math.max(-1, Math.min(1, pan)) * .64;
      bus.connect(position).connect(output);
    } else bus.connect(output);
    const handle = { bus, sources: new Set() };
    if (inBattle) battleVoices.add(handle);
    const at = ac.currentTime;
    const pitch = .95 + Math.random() * .1;
    const pace = inBattle ? Math.sqrt(battleSpeed) : 1;
    const schedule = (source, end, start, offset, ...nodes) => {
      handle.sources.add(source);
      source.onended = () => {
        handle.sources.delete(source);
        source.disconnect();
        nodes.forEach(node => node.disconnect());
        if (!handle.sources.size) {
          bus.disconnect();
          position?.disconnect();
          battleVoices.delete(handle);
        }
      };
      source.start(start, offset);
      source.stop(end);
    };
    return {
      sample(buffer, gain, fit = 0, weight = 1) {
        const source = ac.createBufferSource(), shape = ac.createGain();
        const samplePace = fit && inBattle ? battleSpeed : pace;
        const pitchRate = weight * pitch;
        const speed = Math.max(.55, Math.min(3.2, samplePace * (fit ? buffer.duration / fit : pitchRate)));
        const length = Math.min(buffer.duration / speed, fit ? fit / samplePace : Infinity);
        const stop = at + length;
        source.buffer = buffer;
        source.playbackRate.value = speed;
        shape.gain.setValueAtTime(gain, at);
        // When a lightweight cue must finish before the visual release, taper
        // the final samples instead of cutting a sounding node mid-cycle.
        if (length < buffer.duration / speed - .002) {
          shape.gain.setValueAtTime(gain, stop - Math.min(.018, length * .30));
          shape.gain.linearRampToValueAtTime(0, stop);
        }
        source.connect(shape).connect(bus);
        schedule(source, stop, at, 0, shape);
      },
      tone(wave, from, to, decay, peak, delay = 0, attack = .003, cutoff = 0) {
        const source = ac.createOscillator(), shape = ac.createGain();
        const t = at + delay / pace, tail = decay / pace, rise = attack / pace;
        source.type = wave;
        source.frequency.setValueAtTime(from * pitch, t);
        source.frequency.exponentialRampToValueAtTime(Math.max(20, to * pitch), t + rise + tail);
        env(shape, t, rise, tail, peak);
        shape.connect(bus);
        if (cutoff) {
          const low = ac.createBiquadFilter();
          low.type = 'lowpass';
          low.frequency.value = cutoff;
          low.Q.value = .5;
          source.connect(low).connect(shape);
          schedule(source, t + rise + tail + .018, t, undefined, shape, low);
        } else {
          source.connect(shape);
          schedule(source, t + rise + tail + .018, t, undefined, shape);
        }
      },
      grit(from, to, decay, peak, delay = 0, attack = .002, q = 1.2, type = 'bandpass') {
        const source = ac.createBufferSource(), band = ac.createBiquadFilter(), shape = ac.createGain();
        const t = at + delay / pace, tail = decay / pace, rise = attack / pace;
        source.buffer = noiseBuf;
        band.type = type;
        band.Q.value = q;
        band.frequency.setValueAtTime(from * pitch, t);
        band.frequency.exponentialRampToValueAtTime(Math.max(30, to * pitch), t + rise + tail);
        env(shape, t, rise, tail, peak);
        source.connect(band).connect(shape).connect(bus);
        schedule(source, t + rise + tail + .018, t, Math.random() * 1.4, band, shape);
      },
    };
  }

  function clearBattleVoices() {
    if (!ac) return;
    const t = ac.currentTime;
    for (const { bus, sources } of battleVoices) {
      bus.gain.setTargetAtTime(0, t, .006);
      for (const source of sources) {
        // Stop also cancels delayed layers which have not started yet.
        try { source.stop(t + .03); } catch {}
      }
    }
    battleVoices.clear();
  }

  function clearBattle() {
    clearBattleVoices();
    if (inBattle) battleMuted = true;
  }

  function battleRate(rate) {
    battleSpeed = Number.isFinite(rate) ? Math.max(1, Math.min(3, rate)) : 1;
  }

  function applyDucking(gain, envelope, depth, hold) {
    const t = ac.currentTime;
    if (t < envelope.until) depth = Math.min(depth, envelope.depth);
    envelope.until = Math.max(envelope.until, t + hold);
    envelope.depth = depth;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
    else {
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(gain.value, t);
    }
    gain.linearRampToValueAtTime(depth, t + envelope.attack);
    gain.setValueAtTime(depth, envelope.until);
    gain.setTargetAtTime(1, envelope.until, envelope.release);
  }

  function duck(depth, hold) { applyDucking(scoreDuck.gain, scoreEnvelope, depth, hold); }
  function duckWeapons(depth, hold) { applyDucking(weaponBed.gain, weaponEnvelope, depth, hold); }

  function plate(s, size = 1, delay = 0) {
    s.tone('sine', 166 / size, 70 / size, .19 * size, .34, delay);
    s.tone('triangle', 400 / size, 320 / size, .10 * size, .21, delay + .004);
    s.grit(3600 / size, 950 / size, .09 * size, .61, delay);
    s.tone('sine', 875 / size, 824 / size, .10, .14, delay + .011);
  }

  function blast(s, size = 1) {
    s.grit(2300, 530, .10, .49);
    s.tone('sine', 160 / size, 51 / size, .23 * size, .50);
    s.grit(1100, 85, .33 * size, .54, .016, .016, .5, 'lowpass');
    s.grit(1900, 650, .15, .15, .11 * size, .019);
    s.grit(3200, 800, .09, .13, .19 * size, .012);
  }

  function deflect(s) {
    s.tone('triangle', 740, 480, .115, .24);
    s.tone('sine', 1380, 880, .18, .23, .012);
    s.grit(4700, 1300, .14, .22);
  }

  // Launch and wind-up cues share no contact transient with impact().
  const cues = {
    shot(s) {
      s.grit(3500, 870, .062, .61);
      s.tone('triangle', 222, 88, .10, .36);
      s.grit(4800, 2300, .045, .13, .039);
    },
    laser(s) {
      s.tone('sine', 2550, 337, .125, .33);
      s.tone('sawtooth', 654, 110, .171, .16, .013, .007, 1750);
      s.grit(4900, 1250, .12, .23);
    },
    cannon(s) {
      s.tone('sine', 146, 55, .21, .41);
      s.grit(2400, 345, .27, .57, 0, .001, .6, 'lowpass');
      s.tone('triangle', 520, 180, .12, .17, .032);
      s.grit(3450, 1720, .065, .24, .068);
    },
    boom: s => blast(s, .89),
    bigboom: s => blast(s, 1.38),
    missile(s) {
      s.grit(2800, 690, .21, .32, 0, .012);
      s.grit(910, 3200, .25, .24, .015, .041, 2.8);
      s.tone('triangle', 143, 810, .22, .14, .018, .023);
    },
    hit: s => plate(s),
    slash(s) {
      s.grit(1850, 5580, .12, .44, 0, .013, 1.7);
      s.tone('sine', 870, 392, .16, .16);
      s.grit(5100, 1800, .13, .10, .048, .012);
    },
    whoosh(s) {
      s.grit(860, 3050, .15, .22, 0, .021, 1.8);
      s.grit(1860, 540, .09, .10, .055, .018);
    },
    dash(s) {
      s.tone('triangle', 108, 412, .24, .17, 0, .014);
      s.grit(420, 2600, .25, .35, .009, .024, 1.1);
      s.grit(3600, 2200, .061, .12);
    },
    charge(s) {
      s.tone('sawtooth', 86, 570, .32, .24, 0, .23, 1130);
      s.tone('sine', 166, 1190, .22, .14, .16, .16);
      s.grit(545, 4050, .28, .15, .065, .18, 2.1);
    },
    beam(s) {
      s.tone('sawtooth', 281, 132, .44, .27, 0, .009, 1490);
      s.tone('sine', 1240, 392, .24, .21);
      s.grit(3200, 750, .41, .25, .012, .016);
    },
    megabeam(s) {
      s.tone('sawtooth', 184, 66, .63, .29, 0, .01, 1010);
      s.tone('triangle', 97, 43, .62, .43);
      s.tone('sine', 1680, 460, .31, .20, .008);
      s.grit(1700, 430, .61, .34, .019, .028, 1.4);
    },
    rocket(s) {
      s.grit(1550, 420, .30, .52, 0, .013, .6, 'lowpass');
      s.tone('triangle', 115, 62, .25, .28);
      s.grit(1400, 4600, .24, .32, .026, .033, 2.4);
    },
    drill(s) {
      for (let i = 0; i < 6; i++) {
        s.tone('sawtooth', 244 + i * 29, 141 + i * 18, .072, .18, i * .058, .004, 1310);
        s.grit(2200 + i * 175, 960, .04, .22, i * .058);
      }
    },
    fireball(s) {
      s.grit(790, 290, .45, .55, 0, .015, .65, 'lowpass');
      s.grit(1300, 3160, .29, .24, .014, .054);
      s.tone('sine', 154, 59, .33, .31);
    },
    rail(s) {
      s.grit(6800, 970, .09, .56, 0, .001);
      s.tone('sine', 119, 51, .25, .48);
      s.tone('triangle', 1600, 420, .12, .19, .005);
      s.tone('sine', 860, 842, .25, .12, .052, .023);
    },
    zap(s) {
      for (let i = 0; i < 3; i++) s.grit(6100 - i * 1300, 1430, .058, .34, i * .024, .001, 2.2);
      s.tone('triangle', 1340, 158, .09, .26);
    },
    shriek(s) {
      s.tone('sawtooth', 407, 677, .41, .24, 0, .045, 1360);
      s.tone('triangle', 950, 1657, .44, .18, .04, .037);
      s.grit(840, 2530, .40, .21, .015, .038, 3);
    },
    choir(s) {
      [196, 294, 392, 466].forEach((f, i) => {
        s.tone('sine', f, f * 1.006, .63, .15, .016 * i, .13);
        s.tone('triangle', f * 2.003, f * 2, .56, .071, .023 * i, .18);
      });
      s.grit(650, 1780, .53, .105, .04, .17, 2.5);
    },
    barrier: deflect,
    alarm(s) {
      for (let i = 0; i < 3; i++) {
        s.tone('triangle', 562, 542, .11, .19, i * .135);
        s.tone('sine', 981, 1017, .08, .08, i * .135 + .014);
      }
    },
    cutin(s) {
      s.grit(450, 3450, .26, .30, 0, .026);
      s.tone('triangle', 126, 92, .21, .24, .046);
      s.tone('sine', 348, 510, .27, .14, .072, .021);
    },
    select(s) {
      s.grit(1550, 850, .025, .17);
      s.tone('sine', 734, 696, .048, .15);
    },
    confirm(s) {
      s.grit(2250, 930, .032, .18);
      s.tone('triangle', 366, 318, .08, .18);
      s.tone('sine', 733, 734, .12, .17, .029);
      s.tone('sine', 1098, 1098, .11, .096, .043);
    },
    cancel(s) {
      s.tone('triangle', 468, 328, .10, .20);
      s.grit(1330, 500, .057, .13);
    },
    spirit(s) {
      [392, 588, 784].forEach((f, i) => s.tone('triangle', f, f * 1.005, .28, .20, i * .047, .012));
      s.grit(850, 2040, .30, .19, 0, .058, 1.7);
    },
    levelup(s) {
      [294, 440, 587, 740].forEach((f, i) => s.tone('triangle', f, f, .34, .21, i * .061, .008));
      s.tone('sine', 147, 147, .36, .20, .13);
      s.grit(4500, 1500, .16, .17, .22);
    },
    step(s) {
      s.tone('sine', 167, 79, .115, .25);
      s.grit(910, 200, .13, .30, .006, .005);
      s.tone('triangle', 430, 260, .07, .12, .018);
    },
    text(s) {
      s.tone('sine', 982, 850, .042, .11, 0, .002);
    },
    sonar(s) {
      for (let i = 0; i < 3; i++) {
        s.tone('sine', 542 + i * 104, 500 + i * 104, .24, .24, .083 * i, .008);
        s.tone('sine', 1073 + i * 208, 1000 + i * 208, .14, .094, .083 * i, .01);
      }
    },
    spores(s) {
      s.grit(390, 810, .45, .26, 0, .04, 2.6);
      for (let i = 0; i < 4; i++) s.grit(2100 + i * 690, 540, .095, .20, i * .071, .013, 1.7);
      s.tone('triangle', 146, 67, .32, .19, .014);
    },
    nullring(s) {
      s.tone('sine', 126, 32, .42, .41, 0, .029);
      s.tone('triangle', 422, 48, .46, .18, .014, .05);
      s.grit(3100, 220, .43, .26, 0, .034, 2.8);
      s.tone('sine', 57, 39, .34, .27, .13, .036);
    },
  };
  const cueCooldown = { text: .055, select: .036, step: .055, boom: .065, bigboom: .12 };
  const cueLevel = { text: .21, select: .42, cancel: .49, confirm: .57, step: .61, cutin: .65, alarm: .69, whoosh: .60, hit: .78, bigboom: 1.08 };
  function canPlay() {
    return !battleMuted && (typeof document === 'undefined' || !document.hidden) && vol() > 0 && ensure();
  }

  function play(name, v = 1, { x = 0 } = {}) {
    if (!Object.prototype.hasOwnProperty.call(cues, name) || !canPlay() || !Number.isFinite(v) || v <= 0) return;
    const t = ac.currentTime;
    if (t - (lastPlay.get(name) ?? -Infinity) < (cueCooldown[name] ?? .028)) return;
    lastPlay.set(name, t);
    setEffectsVol(vol());
    if (name === 'bigboom') {
      duck(.28, .30);
      duckWeapons(.27, .22);
      const sample = combatSample('down');
      if (sample) {
        cue({ gain: Math.min(1.22, v * 1.04), pan: x }).sample(sample, 1);
        return;
      }
    }
    if (name === 'levelup') duck(.64, .31);
    cues[name](cue({ gain: (cueLevel[name] ?? .76) * Math.min(2, v), pan: x }));
  }

  // Charge signatures and release signatures belong to the same timelines
  // as the muzzle and projectile. Frequencies are voice design, in Hertz.
  const signatures = {
    bolt:        {charge:[218,490,.115], release:[190,62, .11, 4500, 920], waves:2},
    repeat:      {charge:[92,510,.13],   release:[148,72, .075,3300,1240], waves:3},
    shell:       {charge:[79,122,.24],   release:[139,36, .24, 2800, 260], waves:1},
    salvo:       {charge:[300,617,.21],  release:[125,53, .36, 1840, 450], waves:4},
    beam:        {charge:[272,1090,.39], release:[847,129,.29, 3900,1190], waves:1},
    lance:       {charge:[120,940,.6],   release:[391,42, .47, 2660, 550], waves:2},
    edge:        {charge:[540,770,.09],  release:[487,180,.11, 8200,1700], waves:1},
    crosscut:    {charge:[410,680,.12],  release:[612,201,.13, 7400,1950], waves:2},
    knuckle:     {charge:[181,359,.20],  release:[220,59, .24, 2470, 445], waves:2},
    auger:       {charge:[115,260,.18],  release:[252,173,.22, 1320, 700], waves:4},
    drone:       {charge:[510,788,.21],  release:[840,191,.27, 2350,1260], waves:3},
    plasma:      {charge:[199,610,.34],  release:[312,66, .32, 2050, 630], waves:2},
    singularity: {charge:[194,43,.46],   release:[57,29,  .32, 1130, 210], waves:1},
    chorus:      {charge:[256,384,.45],  release:[520,288,.38, 2480,1540], waves:3},
    breath:      {charge:[114,176,.25],  release:[165,74, .49, 3010, 410], waves:2},
    rail:        {charge:[183,2035,.54], release:[1220,42,.16, 7500,1090], waves:1},
    fork:        {charge:[498,1216,.24], release:[980,118,.17, 5520,2200], waves:3},
    tether:      {charge:[220,176,.17],  release:[625,155,.24, 4400,1210], waves:2},
    scan:        {charge:[285,330,.21],  release:[710,195,.24, 2390,1310], waves:3},
    shield:      {charge:[260,515,.24],  release:[1020,166,.18,4680,1710], waves:1},
    bloom:       {charge:[134,362,.24],  release:[724,102,.25, 1540, 730], waves:5},
    null:        {charge:[418,59,.42],   release:[71,30,  .34,  790, 160], waves:2},
    crest:       {charge:[101,208,.23],  release:[301,45, .30,  860, 250], waves:3},
  };
  const metallic = new Set(['bolt','repeat','shell','salvo','edge','crosscut','knuckle','auger','rail','tether']);
  function weapon(stage,profile,x=0) {
    const signature = signatures[profile.family];
    if (!signature || !canPlay()) return;
    setEffectsVol(vol());
    const launch = stage !== 'charge';
    const sample = combatSample(profile.family + (launch ? '_release' : '_charge'));
    if (sample) {
      const level = profile.power * (launch ? .81 : .55);
      const fit = !launch && Number.isFinite(profile.charge) ? Math.max(.075, profile.charge / 1000 - .042) : 0;
      cue({ pan: x, gain: level, weapons: true }).sample(sample, 1, fit);
      if (launch && profile.heavy) duck(.70, .12);
      return;
    }
    const energy = profile.energy || profile.family==='beam'||profile.family==='lance';
    const metal = metallic.has(profile.family) && !energy;
    const s = cue({pan:x,gain:profile.power*(stage==='charge'?.57:.83),weapons:true});
    if (stage==='charge') {
      const [from,to,length]=signature.charge;
      const texture=Math.max(90,Math.min(3800,to*2.4));
      s.tone(metal?'triangle':'sine',from,to,length,.27,0,length*.45);
      s.tone('sine',from*.5,to*.5,length*.74,.22,length*.08,length*.30);
      s.grit(980,texture,length*.88,.20,0,length*.35,1.8);
      if (profile.family==='rail') s.tone('sawtooth',123,540,.23,.21,.18,.080,1550);
      if (profile.family==='singularity'||profile.family==='null') s.grit(560,140,length*.89,.25,0,.09,2.6);
      if (profile.family==='chorus') s.tone('sine',from*1.5,to*1.5,length*.85,.18,.04,.14);
      return;
    }

    const [from,to,length,noise,settle]=signature.release;
    const waves=signature.waves;
    const textureGain=metal?.42:.33;
    s.grit(noise,settle,length*.67,textureGain,0,.0016,metal?.57:1.68);
    s.tone(metal?'triangle':'sine',from,to,length,.33,0,.002);
    s.tone('sine',from*.46,Math.max(23,to*.67),length*.80,.24,.007,.005);
    // The timing differences run from a single rail transient through the
    // rotating teeth of rotary weapons to the delayed chatter of missiles.
    for(let i=1;i<waves;i++){
      const beat=length*i/(waves+1)*.7;
      const pitch=(.7+.125*i);
      s.grit(noise*pitch,settle*pitch,length*.45,.15,beat,.002,metal?1.15:2.4);
      s.tone(metal?'triangle':'sine',from*pitch,to*pitch,length*.52,.14,beat);
    }
    if (energy) s.tone('sawtooth',from*.59,to*.54,length*.83,.22,.006,.010,1900);
    if (profile.heavy) {
      s.grit(370,75,length*1.19,.24,.02,.012,.6,'lowpass');
      duck(.63,Math.min(.14,length*.43));
    }
  }

  const impactTypes = {
    rifle:'bolt', vulcan:'repeat', cannon:'shell', missile:'salvo', beam:'beam', megabeam:'lance',
    slash:'edge', multislash:'crosscut', punch:'knuckle', drill:'auger', funnel:'drone', plasma:'plasma',
    gravity:'singularity', spirit:'chorus', breath:'breath', railgun:'rail', lightning:'fork', harpoon:'tether',
    sonar:'scan', shieldburst:'shield', spores:'bloom', nullring:'null', wave:'crest',
  };
  function impact({family,kind,type,power=1,critical=false,guard=false,barrier=false,miss=false,final=true,x=0}={}) {
    if (!canPlay()) return;
    const t = ac.currentTime;
    if (!final && t-(lastPlay.get('partial-impact')??-Infinity)<.043) return;
    if (!final) lastPlay.set('partial-impact',t);
    setEffectsVol(vol());
    family ||= impactTypes[kind] || 'bolt';
    const strength=Number.isFinite(power)?Math.max(.44,Math.min(1.60,power)):1;
    const sample = combatSample(miss ? 'miss' : barrier ? 'guard' : guard ? 'armor' : family + '_hit');
    if (sample) {
      const blocked = guard || barrier;
      const hardHit = critical && !blocked;
      const contactLevel = blocked ? .80 : hardHit ? 1.13 : .96;
      const level = miss ? .36 : strength * (final ? contactLevel : .42);
      cue({ gain: level, pan: x }).sample(sample, 1, 0, hardHit ? .94 : 1);
      // The armor transient wins the mix over an ongoing launch and the bed.
      if (final && !miss) {
        duckWeapons(blocked ? .52 : hardHit ? .23 : .39, hardHit ? .102 : .069);
        duck(blocked ? .63 : hardHit ? .32 : .46, hardHit ? .15 : .113);
      }
      return;
    }
    const s=cue({gain:miss?.56:strength*(final?critical?1.09:.87:.28),pan:x});
    if (miss) {
      s.grit(1700,410,.16,.26,0,.014,3.0);
      s.tone('sine',940,238,.13,.21,.005,.017);
      return;
    }
    if (guard || barrier) {
      deflect(s);
      s.tone('sine',116,64,.13,.24);
      if (final) duck(.82,.075);
      return;
    }
    switch(family){
      case 'rail':
        s.grit(7950,1540,.071,.61,0,.001,1.9);
        s.tone('triangle',480,115,.10,.39);
        s.tone('sine',61,29,.25,.60,.005,.004);
        s.tone('sine',1810,1600,.25,.17,.038,.007);
        break;
      case 'edge':
      case 'crosscut':
        s.grit(6700,2540,.090,.57,0,.001,.7);
        s.tone('sine',1431,605,.15,.22,.003,.008);
        s.tone('triangle',197,87,.12,.31);
        if(family==='crosscut') s.grit(8600,2500,.109,.23,.035,.0016,1.8);
        break;
      case 'auger':
      case 'knuckle':
      case 'tether':
        plate(s,1.13);
        s.tone('sine',93,35,.20,.48,.01,.004);
        if(family==='auger') for(let i=1;i<4;i++) s.grit(2100-i*120,490,.04,.26,i*.025,.002,1.9);
        if(family==='tether') s.tone('triangle',480,269,.21,.24,.021,.017);
        break;
      case 'shell':
      case 'salvo':
        blast(s,family==='shell'?1.23:.93);
        if(family==='salvo') s.grit(2840,620,.22,.30,.049,.002,.8);
        else s.tone('sine',125,38,.26,.42,.013,.008);
        break;
      case 'plasma':
      case 'breath':
        s.grit(5100,1220,.18,.54,0,.002,1.4);
        s.tone('sawtooth',215,70,.24,.34,.001,.004,1420);
        s.tone('sine',107,43,.30,.36,.010,.011);
        if(family==='plasma') s.grit(6500,2140,.25,.18,.069,.016,2.9);
        break;
      case 'singularity':
      case 'null':
        s.tone('sine',178,29,.34,.69,0,.008);
        s.tone('triangle',414,89,.27,.25,.002,.019);
        s.grit(family==='null'?860:2600,220,.25,.40,0,.003,2.7);
        if(family==='null') s.tone('sine',1100,520,.18,.18,.024);
        break;
      case 'chorus':
        for(const [i,f] of [196,293,464,696].entries()) s.tone('sine',f*1.12,f,.3+i*.025,.23,.004*i,.006);
        s.grit(3530,1250,.14,.40,0,.002,1.2);
        break;
      case 'fork':
      case 'shield':
      case 'drone':
        s.grit(family==='fork'?6600:3400,1200,.13,.54,0,.001,.64);
        s.tone('triangle',family==='shield'?1340:680,211,.16,.38);
        if(family==='drone') s.tone('sine',1830,1280,.16,.23,.05,.003);
        if(family==='fork') s.grit(7200,1790,.083,.26,.04,.001,1.4);
        break;
      case 'scan':
      case 'crest':
      case 'bloom':
        s.tone('triangle',family==='scan'?560:230,74,.23,.34);
        s.grit(family==='bloom'?1800:2910,440,.13,.52,0,.005,1.6);
        if(family==='bloom') s.grit(940,290,.23,.26,.027,.016,2.1);
        if(family==='crest') s.tone('sine',86,34,.29,.38,.014,.008);
        break;
      default:
        if(type==='BEAM'||family==='beam'||family==='lance'){
          s.grit(family==='lance'?5100:6600,930,.16,.48,0,.0017,1.1);
          s.tone('sine',family==='lance'?124:204,41,.23,.56);
          s.tone('triangle',1344,745,.12,.22,.017);
        } else plate(s,1+(strength-1)*.35);
    }
    if (final && critical) {
      s.grit(7880,3000,.095,.43,.004,.0018,1);
      s.tone('sine',1515,1037,.17,.17,.021,.008);
      s.tone('sine',110,42,.21,.38,.012);
    }
    if (final) duck(critical?.39:.64,critical?.14:.082);
  }

  function move({ fly = false, heavy = false, terrain } = {}) {
    if (!canPlay()) return;
    if (fly) { play('dash', .36); return; }
    setEffectsVol(vol());
    const s = cue({ gain: heavy ? .65 : .53 });
    const metal = ['b', 'c', 'v'].includes(terrain);
    const grit = ['f', 'm', 'r', 'a'].includes(terrain);
    s.tone('sine', heavy ? 131 : 196, heavy ? 57 : 89, .145, .34);
    s.grit(grit ? 2900 : 840, grit ? 650 : 230, .14, .31, .006);
    s.tone(metal ? 'triangle' : 'sine', metal ? 803 : 360, metal ? 558 : 261, .093, .14, .02);
    if (heavy) s.grit(1100, 310, .11, .19, .063);
  }

  const rooms = {
    hull: [58, 117, 150, .075, .11],
    gale: [41, 86, 360, .035, .19],
    deep: [47, 141, 260, .051, .15],
    vacuum: [67, 134, 92, .077, .06],
  };
  function ambience(profile) {
    if (!ac || room?.profile === profile) return;
    const t = ac.currentTime, old = room;
    room = null;
    if (old) {
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setTargetAtTime(0, t, .15);
      old.sources.forEach(s => s.stop(t + .8));
    }
    if (!rooms[profile]) return;
    const [floor, fan, filter, hum, air] = rooms[profile];
    const gain = ac.createGain(), source = ac.createBufferSource(), low = ac.createBiquadFilter(), wind = ac.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, t, .23);
    gain.connect(ambienceGain);
    source.buffer = noiseBuf;
    source.loop = true;
    low.type = 'lowpass';
    low.frequency.value = filter;
    wind.gain.value = air;
    source.connect(low).connect(wind).connect(gain);
    source.start();
    const sources = [source];
    const nodes = [low, wind, gain];
    for (const [frequency, level] of [[floor, hum], [fan, hum * .24]]) {
      const drone = ac.createOscillator(), mix = ac.createGain(), wobble = ac.createOscillator(), depth = ac.createGain();
      drone.frequency.value = frequency;
      mix.gain.value = level;
      wobble.frequency.value = .31 + Math.random() * .26;
      depth.gain.value = level * .28;
      wobble.connect(depth).connect(mix.gain);
      drone.connect(mix).connect(gain);
      drone.start();
      wobble.start();
      sources.push(drone, wobble);
      nodes.push(mix, depth);
    }
    source.onended = () => [...sources, ...nodes].forEach(node => node.disconnect());
    room = { profile, gain, sources };
  }

  function roomFor(key, chapter) {
    const theme = chapter?.map?.theme;
    if (key === 'calm' || key === 'title') return 'hull';
    if (chapter?.map?.space || ['space', 'colony', 'vael'].includes(theme) || key === 'vael' || key === 'final_boss') return 'vacuum';
    if (key === 'ourobor' || ['hive', 'cave', 'ruin'].includes(theme)) return 'deep';
    if (theme || ['tense', 'player', 'enemy'].includes(key)) return 'gale';
    return 'hull';
  }
  // Sixteen steps per bar. Melodies are scale degrees; nulls leave breathing room.
  const THEMES={
    title:{name:'Iron and Light',bpm:92,root:57,major:false,chords:[0,5,3,4],lead:[0,null,2,4,7,null,6,4,2,null,0,2,3,2,0,null],wave:'triangle',pad:true,bass:true,kick:[0,8],snare:[4,12],hat:4},
    calm:{name:'Forty Hands Aboard',bpm:76,root:60,major:true,chords:[0,5,3,4],lead:[0,null,null,2,4,null,2,null,5,null,4,2,1,null,0,null],wave:'sine',pad:true,bass:true,kick:[],snare:[],hat:0},
    tense:{name:'The Redacted Line',bpm:100,root:50,major:false,chords:[0,0,5,4],lead:[0,null,1,null,0,null,4,null,0,null,1,2,1,null,0,null],wave:'triangle',pad:false,bass:true,kick:[0,6,10],snare:[12],hat:4},
    sad:{name:'The Empty Channel',bpm:62,root:57,major:false,chords:[0,3,5,4],lead:[7,null,null,6,4,null,null,2,3,null,2,null,0,null,null,null],wave:'sine',pad:true,bass:false,kick:[],snare:[],hat:0},
    hope:{name:'Fourth Dawn',bpm:104,root:60,major:true,chords:[0,4,5,3],lead:[0,2,4,null,7,6,4,null,5,4,2,1,2,null,0,null],wave:'triangle',pad:true,bass:true,kick:[0,8],snare:[4,12],hat:4},
    player:{name:'Open Corridor',bpm:124,root:57,major:false,chords:[0,5,3,4],lead:[0,2,4,null,7,4,2,null,5,4,2,0,3,2,1,2],wave:'square',pad:false,bass:true,kick:[0,6,8,14],snare:[4,12],hat:2},
    enemy:{name:'Emergency Directive',bpm:116,root:50,major:false,chords:[0,1,0,4],lead:[0,null,0,1,4,null,3,1,0,null,0,1,6,4,3,1],wave:'sawtooth',pad:false,bass:true,kick:[0,3,8,11],snare:[4,12],hat:2},
    concord:{name:'Order Is Mercy',bpm:104,root:50,major:false,chords:[0,4,0,5],lead:[0,0,4,null,0,0,5,4,3,3,2,null,1,1,4,null],wave:'square',pad:false,bass:true,kick:[0,2,8,10],snare:[4,6,12,14],hat:4},
    free_states:{name:'A Free Sky',bpm:140,root:52,major:false,chords:[0,3,5,4],lead:[0,2,4,7,null,4,2,4,5,7,5,4,3,2,0,2],wave:'sawtooth',pad:false,bass:true,kick:[0,6,8,10],snare:[4,12],hat:1},
    ourobor:{name:'Under the Cradle',bpm:72,root:38,major:false,chords:[0,0,1,0],lead:[0,null,null,null,7,null,null,1,0,null,null,null,6,null,1,null],wave:'sine',pad:true,bass:true,kick:[0,7,10],snare:[5,13],hat:0},
    vael:{name:'The Thousand-Year Choir',bpm:84,root:59,major:false,chords:[0,2,5,3],lead:[7,null,6,null,4,null,2,3,5,null,4,null,2,1,0,null],wave:'sine',pad:true,bass:false,kick:[0,10],snare:[],hat:8},
    final_boss:{name:'Answer the Silence',bpm:152,root:45,major:false,chords:[0,1,5,4],lead:[0,7,4,2,1,4,7,6,5,7,5,4,3,2,1,4],wave:'sawtooth',pad:true,bass:true,kick:[0,3,6,8,11,14],snare:[4,12],hat:1},
  };
  function musicVolume(){try{return Math.max(0,Math.min(1,SAVE.settings.music??.4));}catch{return .4;}}
  const midi=n=>440*2**((n-69)/12),normalKey=k=>k==='battle'?'player':k==='intermission'?'calm':k;
  function degree(theme,n){const scale=theme.major?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10],oct=Math.floor(n/7),i=((n%7)+7)%7;return theme.root+oct*12+scale[i];}
  function musicSource(track,source,end,start,offset,...nodes) {
    source.start(start,offset);
    source.stop(end);
    track.nodes.add(source);
    source.onended=()=>{
      track.nodes.delete(source);
      source.disconnect();
      nodes.forEach(node=>node.disconnect());
    };
  }
  function voice(track,n,t,dur,type,peak,attack=.012,shade=0) {
    const o=ac.createOscillator(),g=ac.createGain(),f=midi(n);
    o.type=type;
    o.frequency.value=f;
    if(shade) o.detune.value=shade;
    const end=t+Math.max(attack+.045,dur);
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(peak,t+attack);
    g.gain.exponentialRampToValueAtTime(peak*.42,t+attack+(end-t-attack)*.43);
    g.gain.exponentialRampToValueAtTime(.0001,end);
    o.connect(g).connect(track.synth);
    musicSource(track,o,end+.024,t,undefined,g);
  }
  function percussion(track,kind,t,accent) {
    const g=ac.createGain();
    if(kind==='kick'){
      const o=ac.createOscillator();
      o.frequency.setValueAtTime(142,t);
      o.frequency.exponentialRampToValueAtTime(37,t+.115);
      env(g,t,.002,.23,.31*accent);
      o.connect(g).connect(track.synth);
      musicSource(track,o,t+.27,t,undefined,g);
      return;
    }
    const metal=kind==='hat'||kind==='ratchet';
    const s=ac.createBufferSource(),f=ac.createBiquadFilter();
    s.buffer=noiseBuf;
    f.type='bandpass';
    f.frequency.value=kind==='hat'?6400:kind==='ratchet'?2550:1200;
    f.Q.value=metal?1.5:1.1;
    env(g,t,.002,metal?.065:.18,(metal?.085:.26)*accent);
    s.connect(f).connect(g).connect(track.synth);
    musicSource(track,s,t+(metal?.08:.21),t,(track.step%19)*.061,f,g);
    if(!metal) voice(track,39,t,.13,'triangle',.083*accent,.004);
  }
  // Longer phrases give each context room to breathe. The shared five-note
  // signal is answered by a different bass register and instrumentation.
  const signal = [0,null,4,null,2,null,null,1,0,null,null,null,3,2,null,null];
  const darkKeys = new Set(['enemy','concord','ourobor','final_boss','tense','vael']);
  function scheduleStep(track) {
    const th=track.theme,k=track.step%16,bar=Math.floor(track.step/16),phrase=bar%8;
    const ch=th.chords[bar%th.chords.length],step=60/th.bpm/4;
    const t=track.next+(k%2===1?step*.07:0),dark=darkKeys.has(track.key),full=th.hat>0;
    if(k===0||k===9) {
      if(th.pad||phrase>=4){
        for(const [i,n] of [ch,ch+4,ch+9].entries()){
          const duration=step*(k===0?14:10);
          voice(track,degree(th,n)-12,t+i*.019,duration, i===0?'triangle':'sine',(i===0?.067:.075)*(dark?.81:1),.14,i%2?-7:6);
        }
      }
    }
    if(th.bass && (full?[0,3,6,8,11,14]:[0,8]).includes(k)){
      const bass=[0,3,8,11].includes(k)?ch:ch+4;
      const duration=step*(full?(k%4===0?2.9:1.72):6.1);
      voice(track,degree(th,bass)-24,t,duration,'triangle',k%4===0?.21:.14,.009);
      if(full) voice(track,degree(th,bass)-12,t+.008,step*.82,'sine',.065,.015);
    }
    const notes=phrase<2&&['title','player','calm','hope'].includes(track.key)?signal:th.lead;
    const note=notes[(k+(phrase===3?2:0))%notes.length];
    if(note!=null && (!full||phrase>=2||k%2===0)){
      const n=degree(th,note)+(phrase===6?12:0);
      const linger=notes[(k+1)%16]==null;
      const duration=step*(linger?2.2:1.18);
      voice(track,n,t,duration,th.wave==='sine'?'sine':'triangle',full?.092:.12,.012,6);
      voice(track,n+12,t+.016,duration*.64,'sine',dark?.034:.047,.014,-7);
      if(linger&&!dark) voice(track,n,t+step*.78,duration*.49,'sine',.026,.02);
    }
    if(th.kick.includes(k)) percussion(track,'kick',t,k%4===0?1:.79);
    if(th.snare.includes(k)) percussion(track,dark&&k%4!==0?'ratchet':'snare',t,k%4===0?1:.6);
    if(th.hat&&k%th.hat===0) percussion(track,'hat',t,k%8===0?.85:k%4===2?.48:.68);
    if(phrase===7&&k===15&&full) percussion(track,'ratchet',t,.75);
    track.step++;
    track.next+=step;
  }
  function stopTrack(track, fade = .8) {
    if (!track || track.stopping) return;
    track.stopping = true;
    clearInterval(track.timer);
    const t = ac.currentTime, gain = track.gain.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
    else { gain.cancelScheduledValues(t); gain.setValueAtTime(gain.value, t); }
    gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => {
      for (const node of track.nodes) { try { node.stop(); } catch {} }
      if (track.audio) {
        track.audio.pause();
        track.audio.oncanplay = track.audio.onerror = null;
        track.audio.removeAttribute('src');
        track.audio.load();
        track.source?.disconnect();
      }
      track.synth.disconnect();
      track.color.disconnect();
      track.gain.disconnect();
    }, fade * 1000 + 80);
  }
  function optionalFile(track, key) {
    const recordings = typeof IRON_MUSIC_TRACKS === 'undefined' ? null : IRON_MUSIC_TRACKS[key];
    if (!recordings?.length || typeof Audio === 'undefined') return;
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    let index = 0;
    let tryingPlayback = false;
    const next = () => {
      if (track.stopping || track.fileActive) return;
      const filename = recordings[index++];
      if (!filename) {
        audio.onerror = audio.oncanplay = null;
        return;
      }
      audio.src = 'assets/music/' + filename;
      audio.load();
    };
    audio.onerror = next;
    audio.oncanplay = async () => {
      if (track.stopping || track.fileActive || tryingPlayback) return;
      tryingPlayback = true;
      try {
        if (!track.source) {
          track.source = ac.createMediaElementSource(audio);
          track.source.connect(track.gain);
        }
        await audio.play();
        if (track.stopping) { audio.pause(); return; }
        track.fileActive = true;
        track.synth.gain.linearRampToValueAtTime(0, ac.currentTime + .4);
        clearInterval(track.timer);
      } catch {
        // A blocked or unsupported recording leaves the procedural score running.
      } finally {
        tryingPlayback = false;
      }
    };
    track.audio = audio;
    next();
  }
  function startMusic(key, chapter) {
    key = normalKey(key);
    currentChapter = chapter;
    setMusicVol(musicVolume());
    setEffectsVol(vol());
    if (!key || !Object.prototype.hasOwnProperty.call(THEMES, key)) {
      stopTrack(currentTrack);
      currentTrack = null;
      musicKey = null;
      ambience(null);
      return;
    }
    ambience(roomFor(key, chapter));
    const chapterNum = Number.parseInt(chapter?.num || chapter || 0, 10) || 0;
    const identity = key + ':' + chapterNum;
    if (currentTrack?.identity === identity && !currentTrack.stopping) return;
    const gain = ac.createGain(), synth = ac.createGain(), color = ac.createBiquadFilter();
    const theme = { ...THEMES[key], root: THEMES[key].root + (chapterNum ? (chapterNum % 3 - 1) * 2 : 0) };
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime(1, ac.currentTime + .85);
    color.type = 'lowpass';
    color.frequency.value = theme.wave === 'sine' ? 4600 : 3250;
    color.Q.value = .35;
    synth.connect(color).connect(gain).connect(musicGain);
    const track = { identity, key, theme, gain, synth, color, nodes: new Set(), step: 0, next: ac.currentTime + .04, timer: null, stopping: false, fileActive: false };
    stopTrack(currentTrack);
    currentTrack = track;
    musicKey = key;
    const tick = () => {
      if (track.stopping || ac.state === 'suspended') return;
      if (track.next < ac.currentTime - .15) track.next = ac.currentTime + .025;
      while (track.next < ac.currentTime + .16) scheduleStep(track);
    };
    tick();
    track.timer = setInterval(tick, 35);
    optionalFile(track, key);
  }
  function music(key,chapter){pendingMusic={key,chapter};if(!ac)return;pendingMusic=null;startMusic(key,chapter);}
  function setMusicVol(volume) {
    if (!ac || !musicGain) return;
    const level = Math.max(0, Math.min(1, volume));
    if (level === musicLevel) return;
    musicLevel = level;
    const t = ac.currentTime;
    musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(level * .42, t, .08);
  }
  function phase(key,ch){music(key==='player'?'player':key==='enemy'?'enemy':'player',ch);}
  function faction(u){if(!u)return 'concord';const id=u.mech,m=MECHS[id];if(id==='hollow')return 'final_boss';if(m?.armor==='BIO')return 'ourobor';if(m?.armor==='VOID')return 'vael';if(['zephyr','tyrant','carmine_e','marauder','rigger','harpoon','breaker','gale'].includes(id))return 'free_states';return 'concord';}
  function battle(left, right, chapter) {
    const previous = musicKey || pendingMusic?.key || 'player';
    const previousChapter = currentChapter || pendingMusic?.chapter || chapter;
    const enemy = [left, right].find(u => u.team === 'enemy') || right;
    clearBattleVoices();
    inBattle = true;
    battleMuted = false;
    battleRate(1);
    music(faction(enemy), chapter);
    return () => {
      clearBattleVoices();
      inBattle = false;
      battleMuted = false;
      music(previous, previousChapter);
    };
  }
  function themeInfo(){return Object.fromEntries(Object.entries(THEMES).map(([key,t])=>[key,{name:t.name,bpm:t.bpm,lead:t.wave,pad:t.pad,percussion:t.kick.length+t.snare.length>0}]));}
  return {play,weapon,impact,move,music,ensure,setMusicVol,setEffectsVol,phase,battle,clearBattle,battleRate,faction,themeInfo,get musicKey(){return musicKey},get pendingMusic(){return pendingMusic?.key||null}};
})();
