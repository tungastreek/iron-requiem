// Unit forms: one resolver for every place that draws a machine (map avatar, battle
// sprite, unit panels). A form is either a mode on the same chassis (Sylph fighter /
// robot) or a separate chassis id reached by an upgrade (Alteon -> Alteon Zero).
// Every reachable (mech, form) pair needs its own map-avatar sheet; tests/forms.cjs
// enforces it, and a missing sheet falls back to the base form with a badge.
'use strict';
const UNIT_FORMS = (() => {
  const modes = {
    sylph: {
      field: 'mode', fallback: 'robot',
      forms: {
        robot:   { avatar: 'sylph_robot', battle: 'sylph', label: 'Robot Mode', badge: 'R' },
        fighter: { avatar: 'sylph',       battle: 'sylph', label: 'Fighter Mode', badge: 'F' },
      },
    },
  };
  // Chassis that replace another one mid-campaign keep a link to their base for fallbacks.
  const upgrades = { alteonz: 'alteon', alteonz_s: 'alteon_s' };
  // Same silhouette, different allegiance or paint: these intentionally share a sheet.
  const shared = { carmine_e: 'carmine' };

  function formOf(u) {
    const entry = modes[u?.mech];
    if (!entry) return null;
    const value = u[entry.field];
    return entry.forms[value] ? value : entry.fallback;
  }
  function resolve(u) {
    const entry = modes[u?.mech], form = formOf(u);
    const pick = entry ? entry.forms[form] : null;
    const avatar = pick?.avatar || shared[u.mech] || u.mech;
    return {
      form, label: pick?.label || null, badge: pick?.badge || null,
      avatar, battle: pick?.battle || u.mech,
      fallbackAvatar: upgrades[u.mech] || shared[u.mech] || (pick ? entry.forms[entry.fallback].avatar : null),
    };
  }
  // Every avatar key the data can reach for a chassis (used for preloads and checks).
  function avatarKeys(mech) {
    const entry = modes[mech];
    if (entry) return Object.values(entry.forms).map(f => f.avatar);
    return [shared[mech] || mech];
  }
  function key(u) { return resolve(u).avatar + '|' + (formOf(u) || ''); }
  return { resolve, formOf, avatarKeys, key, modes, upgrades, shared };
})();
