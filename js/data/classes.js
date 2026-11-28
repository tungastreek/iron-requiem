// Machine skill trees. Class node IDs stay with a pilot when their frame changes.
'use strict';
const CLASSES = (() => {
  const costs = [2, 3, 6, 8, 12];
  const deedLabels = { hits:'landed attacks', longHits:'hits from 4+ tiles', guards:'interceptions', repairs:'field repairs or resupplies', moves:'tiles moved', counters:'counterattacks', spirits:'Spirit commands cast', kills:'enemies defeated' };
  const data = {
    aurora: ['Aurora', '#6feaff', {resonance:1}, 'Gaining Will charges the Aurora Core. A full core pierces barriers on its next attack.', [
      ['Capacitor', 'Build the core, then decide who gets the energy.', 'hits', 18,
        ['Pulse Reservoir',{en:12}], ['Signal Attunement',{will:3}],
        [['Break the Seal',{coreEdge:.16}],['Signal Under Fire',{exposed:.12}]],
        ['Redline Circuit',{finisherWill:6}],
        [['Closed Circuit',{coreRefund:26}],['Shared Current',{coreRelay:6}]]],
      ['Flight Line', 'Strike from a new angle, then leave before the answer.', 'moves', 65,
        ['Flight Check',{mob:4}], ['Low Approach',{hit:4}],
        [['Vector Exit',{hitrun:1}],['Diving Pass',{advance:.14}]],
        ['Wing Locks',{statusResist:.15}],
        [['Escape Vector',{hitrun:1,reposition:1}],['Morning Star',{pincerEdge:.16}]]],
      ['Rescue Screen', 'Keep a fragile wing together and hold the front.', 'guards', 7,
        ['Interpose',{guard:1}], ['Thermal Mesh',{hp:260}],
        [['Shepherd Wing',{guardAura:.07}],['Catch the Blow',{interceptReduction:.15}]],
        ['Cover Radius',{guardRange:1}],
        [['Clear the Lane',{fieldOrders:1}],['One More Voice',{lastStand:1}]]],
    ]],
    titan: ['Titan', '#ff885e', {willStride:1}, 'Advancing toward a hostile builds Will. Reach the front to bring heavy finishers online.', [
      ['Breach', 'Commit to the approach and move enemies out of cover.', 'moves', 70,
        ['Assault Bearings',{will:4}], ['Ramming Collar',{melee:.035}],
        [['Breach Step',{advance:.16}],['Kiln Ram',{meleePush:1}]],
        ['Overheat Governor',{finisherWill:6}],
        [['Drive the Line',{meleePush:1,pushDistance:1}],['Furnace Crown',{exposed:.19}]]],
      ['Ironclad', 'Take the first hit and trade back without losing ground.', 'counters', 8,
        ['Cast Plates',{arm:65}], ['Crush Cage',{hp:400}],
        [['Ground Anchors',{steady:1}],['Return Stroke',{defendCounter:.35}]],
        ['Sealed Core',{statusResist:.20}],
        [['Emergency Bulkhead',{lastStand:1}],['Temper the Steel',{counterDamage:.18,reduction:.03}]]],
      ['Oath', 'Protect a partner, or draw an attack before it starts.', 'guards', 7,
        ['Stand In',{guard:1}], ['Protect the Crew',{guardAura:.04}],
        [['Challenge Signal',{taunt:1}],['Bodyguard Screen',{guardRange:1}]],
        ['Reposition the Line',{fieldOrders:1}],
        [['Titan Oath',{guard:1,interceptReduction:.10}],['Steel Witness',{guardWill:2}]]],
    ]],
    interceptor: ['Interceptor', '#65f3cc', {hitrun:1}, 'Main attacks after moving at most three tiles allow one reposition after firing.', [
      ['Flight Wing', 'Choose a safer exit or a more aggressive pass.', 'moves', 85,
        ['Throttle Link',{move:1}], ['Folded Vanes',{mob:4}],
        [['Slipstream',{moveAura:1}],['Hot Approach',{advance:.12}]],
        ['Flight Memory',{reposition:1}],
        [['Ace of Skies',{reposition:1}],['Dogfighter',{flyCounter:1,counterDamage:.08}]]],
      ['Harrier', 'Pin an enemy for the squad, then finish disabled targets.', 'hits', 18,
        ['Swept Sights',{postRange:1}], ['Snap Feed',{ammo:.15}],
        [['Sunder Comms',{statusChance:12}],['Cut the Route',{slow:16}]],
        ['Hunt the Mark',{exposed:.12}],
        [['Blackout',{purge:1}],['Relay Interference',{statusDuration:1}]]],
      ['Wingman', 'Trade a solo firing lane for coordinated volleys.', 'hits', 20,
        ['Support Attack I',{support:1}], ['Wingman Correction',{supportAim:5}],
        [['Escort',{guardAura:.06}],['Rolling Screen',{guard:1}]],
        ['Support Attack II',{support:1}],
        [['Wingman Ace',{supportCrit:1}],['Tight Formation',{supportAim:10,moveAura:1}]]],
    ]],
    duelist: ['Duelist', '#ef849b', {sureCounter:1}, 'The first counterattack each enemy phase hits unless the target has Alert.', [
      ['Draw Cut', 'Enter striking distance before the enemy can use its reach.', 'moves', 60,
        ['Keen Edge',{melee:.035}], ['Step Inside',{move:1}],
        [['Closing Cut',{advance:.16}],['Knee Breaker',{meleePush:1}]],
        ['Edge Alignment',{finisherWill:6}],
        [['Crosscut',{critPower:.18}],['Second Step',{hitrun:1,reposition:1}]]],
      ['Riposte', 'Invite a shot and choose whether to absorb it or trade at full strength.', 'counters', 8,
        ['Quiet Poise',{evade:4}], ['Read the Arm',{hit:4}],
        [['Split Second',{counterDamage:.12}],['Parry Return',{defendCounter:.45}]],
        ['Locked Footwork',{steady:1}],
        [['Cut the Wings',{flyCounter:1}],['End the Exchange',{counterDamage:.14}]]],
      ['Hunter', 'Pick an exposed target or set up an execution from both sides.', 'kills', 10,
        ['Cold Start',{will:4}], ['Open Nerve',{en:12}],
        [['Split Their Attention',{pincerEdge:.16}],['Hunt the Limp',{exposed:.14}]],
        ['Feral Nerve',{willCap:10}],
        [['Clean Break',{purge:1}],['Target of Choice',{taunt:1}]]],
    ]],
    artillery: ['Artillery', '#ffd084', {stationary:.12,moveLimit:2}, 'Stationary attacks deal 12% more damage. Post-move shots require advancing at most two tiles.', [
      ['Barrage', 'Bring a second gun to fights already taking place in your lane.', 'longHits', 10,
        ['Support Attack I',{support:1}], ['Crew Drill',{ammo:.15}],
        [['Crossfire',{supportAim:10}],['Counterbattery',{counterDamage:.12}]],
        ['Support Attack II',{support:1}],
        [['Battery Marshal',{supportCrit:1}],['Deep Magazines',{ammo:.25}]]],
      ['Siege', 'Give up the close fight to punish targets in a firing lane.', 'longHits', 10,
        ['Survey Shot',{hit:4}], ['Long Chamber',{range:1}],
        [['Rubble Maker',{slow:16}],['Bunker Buster',{farEdge:.17}]],
        ['Fuse Calibration',{statusChance:8}],
        [['No Safe Angle',{exposed:.16}],['Bore the Shield',{critPower:.18}]]],
      ['Mobile Battery', 'Shift the gun with the formation at the cost of rooted firepower.', 'moves', 55,
        ['Traverse Gears',{postRange:1}], ['Recoil Braces',{arm:65}],
        [['Tactical Haul',{stationary:-.12,moveLimit:1,move:1}],['Fixed Emplacement',{steady:1}]],
        ['Supply Cage',{en:20}],
        [['Field Depot',{fieldService:1}],['Emplaced Screen',{guardAura:.10}]]],
    ]],
    sniper: ['Sniper', '#b8f096', {overwatch:1}, 'When stationary, Overwatch fires once at an enemy crossing into range and spends the weapon’s ammo or energy.', [
      ['Sightline', 'Hold a firing lane and take the long shot.', 'longHits', 10,
        ['Zero the Scope',{hit:5}], ['High Magnification',{range:1}],
        [['Patient Shot',{farEdge:.17}],['Second Watch',{overwatch:1}]],
        ['Counterwind',{crit:6}],
        [['Cold Bore',{critPower:.20}],['Lane Denial',{slow:16,overwatch:1}]]],
      ['Spotter', 'Make the rest of the line hit harder from your perch.', 'hits', 14,
        ['Support Attack I',{support:1}], ['Call Range',{supportAim:5}],
        [['Marked Crossing',{slow:14}],['Coordinated Lane',{supportAim:12}]],
        ['Support Attack II',{support:1}],
        [['Sight Picture',{supportCrit:1}],['Open the Angle',{pincerEdge:.16}]]],
      ['Ghost', 'Trade holding a lane for a point-blank reposition.', 'moves', 60,
        ['Low Profile',{evade:4}], ['Fast Sight',{postRange:1}],
        [['Break Contact',{overwatch:-1,hitrun:1}],['Ghost Perch',{soloEvade:11}]],
        ['Loose Harness',{move:1}],
        [['Vanish',{reposition:1,hitrun:1}],['Watch the Sky',{flyCounter:1}]]],
    ]],
    bulwark: ['Bulwark', '#84bfff', {guardAura:.12}, 'Adjacent allies take 12% less damage. The frame does not get its own aura.', [
      ['Wall', 'Anchor two turns of the fight around your position.', 'moves', 45,
        ['Tank Plate',{arm:85}], ['Crew Cage',{hp:380}],
        [['Immovable',{steady:1}],['Rear Armor',{rearGuard:.16}]],
        ['Seal Integrity',{statusResist:.22}],
        [['Last Stand',{lastStand:1}],['Bastion Field',{wideGuard:.10}]]],
      ['Guardian', 'Take hits for allies and decide how wide to stretch the screen.', 'guards', 8,
        ['Support Defend I',{guard:1}], ['Armed Guard',{defendCounter:.30}],
        [['Interpose',{guardRange:1}],['Shatter Plate',{interceptReduction:.18}]],
        ['Support Defend II',{guard:1}],
        [['Aegis',{interceptReduction:.20}],['Defiant Cover',{guardWill:3}]]],
      ['Control', 'Stop enemies beside you or force them off important tiles.', 'hits', 15,
        ['Catch the Foot',{slow:12}], ['Hold the Line',{zone:1}],
        [['Taunt',{taunt:1}],['Shield Bash',{meleePush:1}]],
        ['Steeled Bearings',{steady:1}],
        [['Lock the Gate',{zone:1}],['Breakwater',{meleePush:1,pushDistance:1}]]],
    ]],
    engineer: ['Engineer', '#ffb677', {fieldService:1}, 'Repair or resupply a nearby ally by spending your action.', [
      ['Recovery', 'Choose how close you can get to the frames that need repairs.', 'repairs', 7,
        ['Field Kit',{repair:.045}], ['Emergency Braces',{hp:220}],
        [['Patch Receiver',{serviceRange:1}],['Deep Weld',{repair:.115}]],
        ['Clean Work',{statusResist:.16}],
        [['Dry Dock',{repair:.15}],['Long Arm',{serviceRange:1}]]],
      ['Supply', 'Keep heavy guns fed and maintain squad Will.', 'repairs', 7,
        ['Battery Case',{en:15}], ['Resupply Line',{resupply:.10}],
        [['Deep Magazine',{ammo:.22}],['Medical Drill',{spirit:'mend'}]],
        ['Preload',{resupply:.10}],
        [['Forward Supply',{serviceRange:1}],['Flight Plan',{fieldOrders:1,orderPower:2}]]],
      ['Pressure Hull', 'Hold the middle instead of spending every turn as a tender.', 'hits', 12,
        ['Dive Plate',{arm:70}], ['Compensators',{mob:6}],
        [['Anchor Deep',{steady:1}],['Cripple the Target',{exposed:.15}]],
        ['Ballast Vent',{reduction:.06}],
        [['Hull Breaker',{meleePush:1,pushDistance:1}],['Emergency Screen',{guard:1}]]],
    ]],
    resonant: ['Resonant', '#d7a4ff', {spDiscount:.10}, 'Spirit commands start at a 10% discount, subject to the minimum cost.', [
      ['Choir', 'Share modest commands with nearby allies or finance longer fights.', 'spirits', 9,
        ['Common Tone',{sp:8}], ['Cheaper Cadence',{spDiscount:.05}],
        [['Echo',{echo:1}],['Solo',{spDiscount:.10}]],
        ['Common Frequencies',{spirit:'rally'}],
        [['Resonance Cascade',{cascade:2}],['Long Breath',{sp:14}]]],
      ['Interference', 'Strip buffs or lengthen the squad’s opening for a second attack.', 'hits', 18,
        ['Harmonic Pressure',{statusChance:7}], ['Violet Charge',{spiritDamage:.04}],
        [['Persistent Hex',{statusDuration:1}],['Cut the Signal',{purge:1}]],
        ['Fracture Note',{exposed:.12}],
        [['Lunar Mastery',{finisherStatus:1}],['Quiet Aftershock',{statusChance:12,slow:14}]]],
      ['Veil', 'Screen the line against statuses or build a fighter that can stay outside it.', 'spirits', 9,
        ['Clear Frequency',{statusResist:.12}], ['Quiet Alert',{alertDiscount:3}],
        [['Return Echo',{reflect:.15}],['Clear Channel',{selfCleanse:1}]],
        ['Still Nerve',{rangedEvade:7}],
        [['Sanctuary',{statusAura:1}],['Turn Aside',{phaseVeil:1}]]],
    ]],
    command: ['Command', '#ffe08e', {commandAura:4,fieldOrders:1}, 'Issue one field order each player phase. Allies within three tiles gain +4 hit and evasion.', [
      ['Formation', 'Cover allies from a flagship or rally the squad when you intercept.', 'guards', 7,
        ['Support Defend I',{guard:1}], ['Signal Line',{commandAura:1}],
        [['Fleet Screen',{guardAura:.06}],['Interdiction Cover',{guardRange:1}]],
        ['Support Defend II',{guard:1}],
        [['All Stations',{guardWill:3}],['Deflection Net',{wideGuard:.10}]]],
      ['Fire Control', 'Direct an ally’s first shot and follow it with your own.', 'longHits', 9,
        ['Support Attack I',{support:1}], ['Gunnery Plan',{hit:4}],
        [['Aimed Salvo',{supportAim:9}],['Synchronised Fire',{pincerEdge:.15}]],
        ['Support Attack II',{support:1}],
        [['Fire Director',{supportCrit:1}],['Concentrated Broadside',{farEdge:.15}]]],
      ['Bridge', 'Turn the flagship into a field repair station or a mobile rally point.', 'spirits', 8,
        ['Signal Battery',{sp:8}], ['Medical Deck',{spirit:'cleanse'}],
        [['Fleet Tender',{fieldService:1}],['Stand Ready',{orderPower:3,moveAura:1}]],
        ['Flew Together',{commandAura:1}],
        [['Halcyon Answer',{cascade:3}],['Duty of Care',{hp:640,guardAura:.06}]]],
    ]],
    starborn: ['Starborn', '#e2c1ff', {regenHP:.025,regenEN:.035,gravityPull:1}, 'Regenerates on friendly phases. Gravity attacks draw a grounded target one tile closer.', [
      ['Tides', 'Pull foes out of position or reverse gravity to shove them away.', 'hits', 13,
        ['Falling Arc',{hit:4}], ['Low Orbit',{en:16}],
        [['Apogee',{gravityPush:1}],['Event Horizon',{pincerEdge:.17}]],
        ['Folded Light',{finisherWill:6}],
        [['Perihelion',{exposed:.19}],['Unbound Flight',{hitrun:1}]]],
      ['Carapace', 'Take pressure on your hull or screen smaller allies.', 'guards', 6,
        ['Interpose',{guard:1}], ['Starlight Coat',{arm:75}],
        [['Gentle Orbit',{interceptReduction:.15}],['Unbroken Shape',{steady:1}]],
        ['Second Horizon',{hp:380}],
        [['Shaped Horizon',{regenHP:.06}],['Seraph’s Mantle',{wideGuard:.09}]]],
      ['Voice', 'Use Resonance to support a nearby wing.', 'spirits', 7,
        ['Breath Between',{sp:8}], ['Different Key',{spDiscount:.05}],
        [['Let Them Answer',{cascade:2}],['Bright Silence',{statusResist:.20}]],
        ['A Shared Measure',{spirit:'rally'}],
        [['Requiem of Stars',{echo:1}],['Quiet Station',{statusAura:1}]]],
    ]],
  };
  // Frame maneuvers are available once per deployment, independently of the pilot's skill tree.
  const maneuvers = {
    aurora: { id:'coreSync', name:'Core Sync', cost:15, text:'Charge the Aurora Core by 60%. At full charge, your next attack pierces barriers.' },
    titan: { id:'anchorStance', name:'Anchor Stance', cost:20, afterMove:true, text:'After advancing, gain 8 Will and reduce the next hit by 30% until your next turn.' },
    interceptor: { id:'burnVector', name:'Burn Vector', cost:15, stationary:true, text:'Before moving, gain 3 movement this turn. Move at most 3 tiles to keep hit-and-run.' },
    sniper: { id:'rangeLock', name:'Range Lock', cost:15, stationary:true, text:'Before moving, prepare +25 hit and +15 critical chance for your next main shot this turn cycle.' },
    bulwark: { id:'shieldRelay', name:'Shield Relay', cost:25, needsAlly:true, text:'Screen adjacent friendly units. Each takes 30% less damage on its next hit this turn cycle.' },
    engineer: { id:'fieldReset', name:'Field Reset', cost:25, needsAlly:true, text:'Clear status effects and restore 20 EN to adjacent friendly units.' },
  };
  function maneuver(mid) { return maneuvers[classOf(mid)] || null; }
  const frameClass = {
    alteon:'aurora', alteonz:'aurora', alteon_s:'titan', alteonz_s:'titan', kaiser:'titan', trinity:'titan', cinder:'titan',
    sylph:'interceptor', kestrel:'interceptor', carmine:'duelist', orpheus:'duelist', bastion:'artillery', mastodon:'artillery', palisade:'artillery',
    talos:'sniper', aegis:'bulwark', nautilus:'engineer', noctis:'resonant', vesper:'resonant', halcyon:'command', seraphyne:'starborn',
  };
  const labels = {
    hit:'Hit', evade:'Evasion', crit:'Critical chance', critPower:'Critical damage', hp:'HP', en:'EN', arm:'Armor', mob:'Mobility',
    move:'Move', range:'Ranged attack reach', postRange:'Mobile weapon reach', finisherWill:'Finisher Will reduction', will:'Starting Will',
    willCap:'Maximum Will', sp:'SP', regenSP:'SP regenerated per phase', statusChance:'Status chance', statusDuration:'Status duration',
    ammo:'Ammo capacity', resistance:'Resistance', statusResist:'Status resistance', reduction:'Damage reduction', melee:'Melee damage',
    ranged:'Ranged damage', spiritDamage:'Spirit weapon damage', regenHP:'HP refreshed per phase', regenEN:'EN refreshed per phase',
    stationary:'Stationary damage', afterburn:'Damage per two tiles moved (up to 30%)', guardAura:'Adjacent ally damage reduction',
    support:'Support Attack rank', guard:'Support Defend rank', supportAim:'Support opening hit bonus', supportCrit:'Supports can crit',
    guardRange:'Support Defend range', guardWill:'Squad Will gained on interception', fieldService:'Field service', repair:'Repair fraction',
    resupply:'Extra EN restored', serviceRange:'Field service range', overwatch:'Overwatch uses per phase', moveLimit:'Artillery movement limit',
    hitrun:'Hit-and-run enabled', reposition:'Extra tiles when repositioning', commandAura:'Command aura hit and evasion',
    spDiscount:'Spirit cost reduction', counterDamage:'Counter damage', lightDamage:'Light weapon damage', soloEvade:'Evasion while alone',
    moveAura:'Adjacent allies’ move', flyCounter:'Counters against flyers can’t miss', formation:'Formation evasion multiplier bonus',
    slow:'Chance to inflict Slow', steady:'Immune to displacement', rearGuard:'Protect allies behind the frame', wideGuard:'Protection within 2 tiles',
    lastStand:'Survive a lethal hit once per mission', defendCounter:'Counter while defending', interceptReduction:'Intercept damage reduction',
    zone:'Zone of control radius', taunt:'Taunt command', meleePush:'Melee hits push the target', pushDistance:'Knockback distance bonus',
    guardPenalty:'Adjacent enemy hit penalty', echo:'Focus, Guts, Mend, Cleanse and Ardor also affect one adjacent pilot', cascade:'Adjacent ally Will on cast',
    purge:'Remove enemy spirit effects on hit', finisherStatus:'Finishers apply Jam and Break', openingHit:'First attack each phase cannot be evaded',
    alertDiscount:'Alert SP discount', phaseVeil:'Negate one hit per phase above half HP', reflect:'Reflect missed damage', selfCleanse:'Cleanse at phase start',
    rangedEvade:'Evasion versus ranged attacks', statusAura:'Adjacent allies resist statuses', orderPower:'Extra Will from orders',
    gravityPush:'Gravity attacks push instead of pull', bait:'Draw enemy fire',
    fieldOrders:'Unlock Command Order once per player phase', coreRefund:'EN restored on a landed full core attack',
    coreRelay:'Will for each adjacent ally on a landed full core attack', coreEdge:'Full core attack damage',
    advance:'Main attack damage at range 1–2 after moving', exposed:'Damage against enemies with any status',
    pincerEdge:'Damage from a pincer', farEdge:'Stationary ranged damage at 4+ tiles',
  };
  const fractions = new Set(['critPower','ammo','statusResist','reduction','melee','ranged','spiritDamage','regenHP','regenEN','stationary','afterburn','guardAura','repair','resupply','spDiscount','counterDamage','lightDamage','rearGuard','wideGuard','defendCounter','interceptReduction','reflect','coreEdge','advance','exposed','pincerEdge','farEdge']);
  const switches = new Set(['supportCrit','fieldService','hitrun','flyCounter','steady','lastStand','taunt','meleePush','echo','purge','finisherStatus','openingHit','phaseVeil','selfCleanse','statusAura','gravityPush','bait','fieldOrders']);
  function description(fx) {
    return Object.entries(fx).map(([key, value]) => {
      if (key === 'spirit') return 'Learn ' + SPIRITS[value].name;
      if (key === 'skill') return null;
      const label = labels[key] || key;
      if (key === 'coreRefund') return 'A full core hit refunds ' + value + ' EN';
      if (key === 'coreRelay') return 'A full core hit gives adjacent allies +' + value + ' Will';
      const amount = fractions.has(key) ? Math.round(Math.abs(value) * 100) + '%' : Math.abs(value);
      return switches.has(key) ? label : label + ' ' + (value < 0 ? '−' : '+') + amount;
    }).filter(Boolean).join(' · ');
  }
  const byId = {};
  const branches = {};
  const empty = new Proxy({}, {get: () => 0});
  for (const [id, [, color,,, paths]] of Object.entries(data)) {
    branches[id] = paths.map(([path, summary, deed, target, ...tiers], index) => ({
      id:id + ':' + index, classId:id, name:path, summary, color,
      tiers: tiers.map((choice, tier) => (Array.isArray(choice[0]) ? choice : [choice]).map(([label, fx], option) => {
        const key = id + ':' + index + ':' + tier + ':' + option;
        const node = { id:key, name:label, fx, cost:costs[tier], desc:description(fx), deed:tier === 4 ? {key:deed,target} : null };
        byId[key] = node;
        return node;
      })),
    }));
  }
  const personal = Object.fromEntries(Object.entries(PILOTS).map(([id,p]) => {
    const command = [BRANCH_SPIRIT[id]?.[1], 'cleanse', 'mend'].find(key => key && !p.spirits.some(([known]) => known === key));
    const tracks = [
      [[p.branches[0] + ' drills',{will:3}]],
      [['Fast Check',{hit:4,en:10}],['Buckle In',{hp:250,reduction:.025}]],
      [[SPIRITS[command].name + ' Training',{spirit:command}]],
      [[TYPE_NAMES[p.mastery] + ' Mastery',{mastery:p.mastery}],['Wing Training',{guard:1}]],
      [[p.cap.name,{skill:p.cap.id},p.cap.desc]],
    ];
    const tiers = tracks.map((options,i) => options.map(([name,fx,desc],choice) => {
      const key = 'pilot:' + id + ':' + i + (choice ? ':' + choice : '');
      const node = {id:key, name, fx, cost:costs[i], desc:desc || (fx.mastery ? TYPE_NAMES[fx.mastery] + ' attacks deal 15% more damage' : description(fx))};
      byId[key] = node;
      return node;
    }));
    return [id,{id:'pilot:' + id, name:'Pilot discipline', color:'#f6cc84', summary:'Train the pilot’s own commands and strengths. These skills follow them into another frame.', tiers}];
  }));
  const roleClass = { artillery:'artillery', support:'engineer', guardian:'bulwark', scout:'interceptor', sniper:'sniper', melee:'duelist' };
  function classOf(mid) {
    const m = MECHS[mid];
    return frameClass[mid] || roleClass[m?.role] || (m?.ship ? 'command' : m?.fly ? 'interceptor' : m?.size === 'XL' ? 'titan' : 'duelist');
  }
  function get(mid) {
    const id = classOf(mid), [name,color,,intro] = data[id];
    return { id, name, color, intro, branches: branches[id] };
  }
  function owned(unit, save, visit) {
    if (unit.team !== 'player') return;
    const id = classOf(unit.mech), pilot = save.pilots[unit.pilot];
    for (const key of Object.keys(pilot?.nodes || {})) {
      if (pilot.nodes[key] && (key.startsWith(id + ':') || key.startsWith('pilot:' + unit.pilot + ':')) && byId[key]) visit(byId[key]);
    }
  }
  const cached = new WeakMap();
  function effects(u, save) {
    if (u.team !== 'player') return empty;
    const id = classOf(u.mech), nodes = save.pilots[u.pilot]?.nodes;
    let entry = nodes && cached.get(nodes);
    if (entry?.id === id) return entry.fx;
    const out = {...data[id][2]};
    owned(u, save, node => {
      for (const [key,value] of Object.entries(node.fx)) if (typeof value === 'number') out[key] = (out[key] || 0) + value;
    });
    const fx = new Proxy(out, {get: (o,k) => o[k] || 0});
    if (nodes) cached.set(nodes, {id,fx});
    return fx;
  }
  function deed(pilot,key) { return key === 'kills' ? (pilot.kills || 0) : (pilot.deeds?.[key] || 0); }
  function doctrine(pilot,classId) {
    return branches[classId]?.find(path => path.tiers[2].some(node => pilot.nodes[node.id])) || null;
  }
  function lockReason(pilot,branch,tier,node) {
    if (!branch.tiers[tier]?.includes(node)) return 'Unknown skill';
    const learned = branch.tiers[tier].find(n => pilot.nodes[n.id]);
    if (learned) return learned === node ? 'Learned' : 'Chose ' + learned.name;
    const selected = doctrine(pilot,branch.classId);
    if (tier >= 2 && selected && selected !== branch) return 'Specialized in ' + selected.name;
    if (tier && !branch.tiers[tier-1].some(n => pilot.nodes[n.id])) return 'Complete rank ' + tier + ' first';
    if (node.deed && deed(pilot,node.deed.key) < node.deed.target) return 'Deed incomplete';
    if (pilot.pp < node.cost) return 'Need ' + (node.cost - pilot.pp) + ' more PP';
    return '';
  }
  function canBuy(pilot,branch,tier,node) { return !lockReason(pilot,branch,tier,node); }
  function learn(pilot,branch,tier,node) {
    if (!canBuy(pilot,branch,tier,node)) return false;
    pilot.nodes = {...pilot.nodes, [node.id]:true};
    pilot.pp -= node.cost;
    return true;
  }
  function spent(pilot) { return Object.keys(pilot.nodes).reduce((sum,key) => sum + (pilot.nodes[key] ? byId[key]?.cost || 0 : 0),0); }
  function spentV3(pilot,pid) {
    const previousCosts = [2,4,7,10,15];
    let pp = 0;
    for (const id of Object.keys(data)) {
      for (let path=0; path<3; path++) {
        previousCosts.forEach((cost,tier) => {
          if (pilot.nodes[id + ':' + path + ':' + tier + ':0']) pp += cost;
          if ((tier === 2 || tier === 4) && pilot.nodes[id + ':' + path + ':' + tier + ':1']) pp += cost;
        });
      }
    }
    previousCosts.forEach((cost,tier) => {
      if (pilot.nodes['pilot:' + pid + ':' + tier]) pp += cost;
    });
    return pp;
  }
  function spiritCost(u,id,save) {
    const fx = effects(u,save), list = SPIRITS[id].cost;
    const discount = id === 'alert' ? fx.alertDiscount : 0;
    return Math.max(1, Math.ceil(list * .60), Math.ceil(list * (1 - Math.min(.4,fx.spDiscount))) - discount);
  }
  function attackEdge(a,d,w,save) {
    if (a.team !== 'player' || w.support) return 0;
    const fx = effects(a,save);
    const distance = Math.abs(a.x-d.x) + Math.abs(a.y-d.y);
    let edge = 0;
    // Take the strongest opening. A status, a pincer and a charge do not all stack.
    if (fx.coreEdge && a.resonance >= 100) edge = Math.max(edge,fx.coreEdge);
    if (fx.advance && !w.counter && a.moveDistance > 0 && distance <= 2) edge = Math.max(edge,fx.advance);
    if (fx.exposed && Object.values(d.status || {}).some(value => value > 0)) edge = Math.max(edge,fx.exposed);
    if (fx.farEdge && w.cat === 'R' && !a.moveDistance && distance >= 4) edge = Math.max(edge,fx.farEdge);
    if (fx.pincerEdge && CB.flank(a,d).pincer) edge = Math.max(edge,fx.pincerEdge);
    return edge;
  }
  function coreRelease(u,save) {
    const fx = effects(u,save);
    if (fx.coreRefund) u.en = Math.min(CB.mstats(u).en,u.en+fx.coreRefund);
    if (fx.coreRelay) for (const ally of G.map?.units || []) {
      if (ally !== u && ally.team === u.team && ally.hp > 0 && CB.dist(u,ally) === 1) CB.addWill(ally,fx.coreRelay);
    }
  }
  return {maneuver, get, classOf, personal, effects, owned, byId, deed, deedLabels, doctrine, lockReason, canBuy, learn, spent, spentV3, spiritCost, attackEdge, coreRelease};
})();
