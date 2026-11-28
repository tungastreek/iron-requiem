"""Bake Iron Requiem's original combat foley into an offline 24 kHz PCM bank.

Every cue is built from timed excitations, damped resonators and band-shaped
friction. Nothing is sampled from a third-party recording. Run with Python 3.
"""
from argparse import ArgumentParser
from array import array
from base64 import b64encode
from math import exp, pi, sin, tanh
from pathlib import Path
from random import Random
from sys import byteorder
import json
import wave


RATE = 24000
TAU = 2 * pi
ROOT = Path(__file__).resolve().parents[1]

# Texture recipes set material identity. Each weapon also has its own
# pitch, mass and release rhythm. Charge and launch are separate from armor.
#                         charge texture   launch texture  contact type  Hz    mass  rhythm
WEAPONS = {
    'bolt':        ('ratchet',   'crack',    'plate',     161, .68, (0,)),
    'repeat':      ('motor',     'crack',    'rivets',    193, .55, (0,.035,.069)),
    'shell':       ('latch',     'pressure', 'fracture',   74, 1.3, (0,)),
    'salvo':       ('ratchet',   'rocket',   'fracture',  104, 1.0, (0,.045,.098)),
    'beam':        ('induction', 'arc',     'ceramic',   237, .70, (0,)),
    'lance':       ('induction', 'pressure','ceramic',   109, 1.3, (0,.088)),
    'edge':        ('servo',     'edge',    'shear',     312, .64, (0,)),
    'crosscut':    ('servo',     'edge',    'shear',     401, .79, (0,.048)),
    'knuckle':     ('hydraulic', 'rocket',  'crush',      93, 1.3, (0,.067)),
    'auger':       ('motor',     'grind',   'rivets',    134, 1.05, (0,.028,.064)),
    'drone':       ('servo',     'arc',     'ceramic',   498, .62, (0,.062,.107)),
    'plasma':      ('induction', 'plasma',  'ceramic',   173, 1.02, (0,)),
    'singularity': ('collapse',  'collapse','implosion',  79, 1.28, (0,)),
    'chorus':      ('chord',     'resonance','resonance', 184, .85, (0,.078)),
    'breath':      ('hydraulic', 'plasma',  'pressure',  111, .92, (0,.052)),
    'rail':        ('induction', 'rail',    'penetrate',  96, 1.18, (0,)),
    'fork':        ('induction', 'arc',     'ceramic',   344, .73, (0,.021,.055)),
    'tether':      ('ratchet',   'cable',   'latch',     208, .74, (0,)),
    'scan':        ('chord',     'resonance','glass',    267, .66, (0,.064)),
    'shield':      ('latch',     'arc',     'glass',     167, 1.02, (0,)),
    'bloom':       ('hydraulic', 'pop',     'pulp',      117, .72, (0,.044,.092)),
    'null':        ('collapse',  'collapse','implosion',  60, 1.15, (0,.081)),
    'crest':       ('collapse',  'pressure','pressure',  80, 1.01, (0,)),
}


def stabilize(signal, peak):
    """Block DC, round the transients with saturation, and taper the tail."""
    memory = 0.
    previous = 0.
    tail_start = len(signal) - round(.013 * RATE)
    for i, v in enumerate(signal):
        memory = v - previous + .996 * memory
        previous = v
        edge = min(1., i / 8, (len(signal)-i-1) / (len(signal)-tail_start))
        signal[i] = tanh(memory * 1.13) * edge
    gain = peak / max(.001, max(abs(v) for v in signal))
    return [v * gain for v in signal]


class Foley:
    def __init__(self, duration, seed):
        self.signal = [0.] * round(RATE * duration)
        self.random = Random(seed)

    def grain(self, at, duration, low, high, gain, swell=False):
        """White friction through staggered one-pole filters, with an attack."""
        start, n = round(at * RATE), round(duration * RATE)
        lo, hi = exp(-TAU * low / RATE), exp(-TAU * high / RATE)
        slow, fast = 0., 0.
        for i in range(min(n, len(self.signal)-start)):
            grain = self.random.uniform(-1., 1.)
            slow = slow * lo + grain * (1-lo)
            fast = fast * hi + grain * (1-hi)
            x = i / n
            env = x**1.35 * (1-x)**.78 if swell else min(i/18, 1.) * exp(-5.5*x)
            self.signal[start+i] += (fast - slow) * env * gain

    def motor(self, at, duration, f0, f1, gain, attack=.007, grit=0., reverse=False):
        """Swept, slightly uneven angular speed and cross-modulated harmonics."""
        start, n, phase = round(at*RATE), round(duration*RATE), 0.
        for i in range(min(n,len(self.signal)-start)):
            x = i/n
            f = f0 * (f1/f0)**x * (1 + .009*sin(i/RATE*TAU*13))
            phase += f * TAU / RATE
            env = x**.52*(1-x)**.8 if reverse else min(i/max(1,attack*RATE),1.)*exp(-5*x)
            sound = sin(phase + grit*sin(phase*2.047)) + .22*sin(phase*2.016) + .09*sin(phase*3.07)
            self.signal[start+i] += sound * env * gain

    def ring(self, at, root, modes, gain):
        """Modal response of a struck object. Each mode has its own ring time."""
        start = round(at*RATE)
        for ratio, decay, level in modes:
            f = root * ratio
            if f >= RATE / 2:
                continue
            phase = self.random.uniform(-.31,.31)
            n = min(round(decay*RATE*5.7),len(self.signal)-start)
            for i in range(n):
                time = i/RATE
                env = min(i/8,1.)*exp(-time/decay)
                self.signal[start+i] += sin(TAU*f*time+phase)*env*level*gain


PLATE = [(1,.085,.75),(1.57,.052,.48),(2.36,.041,.34),(3.82,.065,.23),(5.26,.034,.19),(9.8,.021,.17),(17.1,.008,.12)]
GLASS = [(1,.086,.39),(2.76,.074,.36),(5.41,.064,.52),(7.08,.028,.39),(12.17,.019,.29),(17.44,.013,.12)]
ENGINE = [(1,.12,.71),(1.39,.083,.43),(2.11,.067,.55),(2.53,.034,.33),(4.37,.018,.25),(6.15,.012,.16),(8.31,.010,.19)]


def charge(seed, body, f, mass):
    q = Foley(.39+mass*.15, seed)
    if body in ('ratchet','latch','servo','hydraulic','motor'):
        pitch = {'ratchet':2.3,'latch':1.5,'servo':3.6,'hydraulic':.66,'motor':1.34}[body]
        q.motor(.015,.36,f*pitch*.55,f*pitch,.85,grit=.8,reverse=True)
        q.grain(.005,.38,310,3000,.8,True)
        clicks = (.026,.137,.258,.334) if body in ('ratchet','motor') else (.017,.254)
        for i, at in enumerate(clicks):
            q.ring(at,f*(1.5+i*.22),PLATE,.22)
            q.grain(at,.041,560,5700,.36)
    elif body == 'collapse':
        q.motor(.002,.45,330,61,.84,grit=2.1,reverse=True)
        q.grain(.008,.44,120,1850,1.44,True)
        q.ring(.281,91,ENGINE,.33)
    elif body == 'chord':
        for i, ratio in enumerate((1,1.492,2.016)):
            q.motor(.017+i*.034,.32,f*ratio*.965,f*ratio,.34,grit=.4,reverse=True)
            q.ring(.19+i*.059,f*ratio,GLASS,.14)
        q.grain(.02,.42,970,4500,.48,True)
    else:
        q.motor(.019,.42,f*.81,f*4.2,.87,grit=1.8,reverse=True)
        q.motor(.031,.39,f*.402,f*.99,.58,grit=.68,reverse=True)
        q.grain(.013,.47,275,4400,1.68,True)
        q.ring(.294,f*3.12,GLASS,.24)
    return stabilize(q.signal,.54)


def release(seed, body, f, mass, strikes):
    q = Foley(.28+mass*.15, seed)
    for j, at in enumerate(strikes):
        pitch = f * (1 + j*.037)
        hit = .85**j
        if body in ('crack','rail','pressure'):
            # Quick mechanical crack against the slower expansion of the air.
            q.grain(at,.032,880,10800,2.2*hit)
            q.ring(at,pitch,ENGINE,.78*hit)
            q.motor(at+.005,.23,pitch*2.3,pitch*.54,.66*hit,grit=.48)
            q.grain(at+.014,.32,74,1300,1.45*hit)
            if body=='rail':
                q.ring(at+.015,pitch*7.03,GLASS,.52*hit)
                q.grain(at+.052,.063,4400,9500,.68*hit)
            if body=='pressure':
                q.motor(at+.008,.27,pitch*.89,pitch*.49,.86*hit,grit=.82)
        elif body in ('rocket','plasma','pop'):
            q.grain(at,.038,480,7500,1.8*hit)
            q.grain(at+.012,.30,110,1750,1.3*hit)
            q.motor(at,.27,pitch*1.18,pitch*.63,.69*hit,grit=1.4)
            for k in range(4):
                q.ring(at+.023+k*.025,pitch*(1.4+k*.24),ENGINE,hit*(.44-.065*k))
            if body=='plasma':
                q.grain(at+.029,.23,820,3350,1.62*hit,True)
                q.motor(at+.041,.16,pitch*3.06,pitch*1.43,.55*hit,grit=2.1,reverse=True)
            if body=='pop':
                for tap in (.016,.058):
                    q.motor(at+tap,.069,pitch*2.95,pitch*.87,.70*hit,grit=1.5)
        elif body in ('edge','grind','cable'):
            # Tensioned steel leading into a short rasp instead of an explosion.
            q.grain(at,.074,1500,10500,1.65*hit)
            q.motor(at,.145,pitch*2.9,pitch*1.29,.67*hit,grit=1.6)
            q.ring(at+.017,pitch*1.44,GLASS,.44*hit)
            if body=='grind':
                q.grain(at+.028,.124,540,2900,1.9*hit)
            if body=='cable':
                q.ring(at+.088,pitch*.79,PLATE,.63*hit)
        elif body == 'collapse':
            q.motor(at,.30,pitch*3.1,pitch*.51,.83*hit,grit=2.4)
            q.grain(at,.14,110,1450,1.55*hit)
            q.ring(at+.039,pitch,ENGINE,.75*hit)
        elif body == 'arc':
            q.grain(at,.021,2300,10000,1.74*hit)
            q.motor(at+.002,.229,pitch*3.01,pitch*1.45,.88*hit,grit=2.4)
            q.motor(at+.016,.244,pitch*.88,pitch*1.20,.51*hit,grit=1.6,reverse=True)
            for k, tap in enumerate((.023,.051,.096,.134)):
                q.grain(at+tap,.026,2230-k*335,8420-k*1000,(.94-k*.17)*hit)
            q.ring(at+.053,pitch*2.49,GLASS,.58*hit)
        else:
            q.grain(at,.027,1100,9100,1.17*hit)
            q.motor(at,.26,pitch*1.22,pitch*.89,.81*hit,grit=.65)
            q.ring(at+.019,pitch*.95,GLASS,.83*hit)
            q.ring(at+.053,pitch*1.498,GLASS,.58*hit)
            q.ring(at+.071,pitch*2.014,GLASS,.40*hit)
    return stabilize(q.signal,.75)


def contact(seed, body, f, mass, strikes=(0,)):
    q = Foley(.27+mass*.16, seed)
    for j, at in enumerate(strikes):
        pitch = f*(1 + .04*j)
        strength = .78**j
        if body in ('plate','rivets','crush','penetrate','fracture','latch'):
            q.grain(at,.018,1450,11000,2.1*strength)
            modes = ENGINE if body in ('crush','fracture') else PLATE
            q.ring(at+.002,pitch,modes,1.12*strength)
            q.motor(at+.003,.23,pitch*1.58,pitch*.54,.73*strength,grit=.79)
            q.grain(at+.011,.27,120,890,1.32*strength)
            if body in ('fracture','rivets','crush'):
                sparks = (.032,.053,.087,.128) if body=='fracture' else (.019,.043,.074)
                for i, tap in enumerate(sparks):
                    q.ring(at+tap,pitch*(2.85+i*.63),PLATE,(.23-i*.039)*strength)
                    q.grain(at+tap,.043,850,5900,(.55-i*.09)*strength)
            if body=='penetrate':
                q.ring(at+.010,pitch*7.46,GLASS,.55*strength)
        elif body in ('ceramic','glass','shear','resonance'):
            q.grain(at,.031,1880,8900,1.98*strength)
            q.ring(at+.001,pitch*.63,ENGINE,.86*strength)
            q.ring(at+.004,pitch*(2.30 if body=='shear' else 1.41),GLASS,.9*strength)
            q.motor(at+.001,.12,pitch*3.7,pitch*.97,.5*strength,grit=1.56)
            if body=='resonance':
                for i, ratio in enumerate((1.49,1.994,2.71)):
                    q.ring(at+.011+i*.007,pitch*ratio,GLASS,(.47-i*.075)*strength)
        else:
            q.grain(at,.018,700,6450,1.54*strength)
            q.motor(at+.002,.25,pitch*1.83,pitch*.47,1.06*strength,grit=1.38)
            q.ring(at+.005,pitch,ENGINE,.89*strength)
            q.grain(at+.019,.25,95,1160,1.35*strength)
            if body=='pulp':
                for tap in (.029,.046,.074):
                    q.motor(at+tap,.075,pitch*4.2,pitch*1.35,.31*strength,grit=1.3)
            if body=='implosion':
                q.motor(at+.017,.29,pitch*3.9,pitch*.91,.44*strength,grit=2.15)
    return stabilize(q.signal,.86)


def outcomes():
    miss=Foley(.21,527)
    miss.grain(0,.18,620,4700,2.3,True)
    miss.motor(.008,.18,670,162,.54,grit=1.5,reverse=True)
    guard=Foley(.27,448)
    guard.grain(0,.027,1450,11400,1.9)
    guard.ring(.002,396,GLASS,1.37)
    guard.motor(.003,.18,159,71,.38)
    guard.ring(.061,294,PLATE,.42)
    armor=Foley(.22,474)
    armor.grain(0,.017,760,9500,1.8)
    armor.ring(.002,184,PLATE,1.16)
    armor.ring(.056,476,GLASS,.37)
    down=Foley(.66,407)
    down.grain(0,.033,510,7630,2.4)
    down.ring(.003,68,ENGINE,1.30)
    down.motor(.006,.44,178,38,1.18,grit=1.6)
    down.grain(.014,.42,80,1900,2.0)
    for i, t in enumerate((.039,.088,.137,.198,.267,.323)):
        down.grain(t,.081,470,4900,.91-i*.105)
        down.ring(t,128+i*39,PLATE,.39-i*.055)
    return {'miss':stabilize(miss.signal,.53),'guard':stabilize(guard.signal,.78),
            'armor':stabilize(armor.signal,.70),'down':stabilize(down.signal,.93)}


def bake():
    cues = {}
    for i, (family, (before, launch, hit, freq, mass, pattern)) in enumerate(WEAPONS.items()):
        seed = 1103 + i*4943
        cues[family+'_charge'] = charge(seed, before, freq, mass)
        cues[family+'_release'] = release(seed+1, launch, freq, mass, pattern)
        collision = (.0,.025) if family in ('repeat','auger','crosscut') else (.0,)
        cues[family+'_hit'] = contact(seed+2, hit, freq, mass, collision)
    return {**cues,**outcomes()}


def pcm(samples):
    signed = array('h',(round(s * 32767) for s in samples))
    if byteorder != 'little':
        signed.byteswap()
    return signed.tobytes()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--reel', type=Path, help='Write a short WAV of representative cues')
    args = parser.parse_args()
    cues = bake()
    bank = {'rate':RATE,'samples':{name:b64encode(pcm(samples)).decode()
                                        for name,samples in cues.items()}}
    out = ROOT / 'assets/music/combat-bank.js'
    out.write_text('// Generated by tools/build_combat_audio.py\n'
                   'const IRON_COMBAT_PCM = ' + json.dumps(bank, indent=2) + ';\n',
                   encoding='utf-8')
    if args.reel:
        families = ('knuckle','rail','edge','salvo','beam','singularity')
        reel = []
        for family in families:
            for beat in ('charge','release','hit'):
                reel += cues[family+'_'+beat] + [0.] * round(.08*RATE)
            reel += [0.] * round(.37*RATE)
        for outcome in ('guard','armor','miss','down'):
            reel += cues[outcome] + [0.] * round(.45*RATE)
        with wave.open(str(args.reel),'wb') as wf:
            wf.setparams((1,2,RATE,0,'NONE','not compressed'))
            wf.writeframes(pcm(reel))
    print(f'{len(cues)} original cues, {out.stat().st_size / 1e6:.2f} MB PCM bank')


if __name__ == '__main__':
    main()
