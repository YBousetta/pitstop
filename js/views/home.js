// Home: fuel pump, odometer, coming up, oil jug.
import { esc, fmt, fdRel, fdS } from '../util.js';
import { OIL_KM, typeName } from '../visits.js';
import { ic, I, pathIcon, FIX_ICON } from '../icons.js';
import { pump, speedGauge, oilJug, carWash } from '../art.js';
import { whenIn, inDays } from '../predict.js';
import { warnBox } from './parts.js';

const odometer = (km) =>
  String(km)
    .split('')
    .map((t, i) => {
      const d = +t;
      const strip = '0123456789' + '0123456789'.slice(0, d + 1);
      return `<span class="odo"><span class="odo-col" style="--to:-${(10 + d) * 30}px;animation-duration:${(0.9 + i * 0.16).toFixed(2)}s;animation-delay:.25s">${strip}</span></span>`;
    })
    .join('');

export function needsBanner(c) {
  if (!c.need.count) return '';
  return `<button class="banner" data-key="needs" data-act="opensetup" style="background:var(--s2b);color:var(--s2f)">
    ${warnBox(ic('bell'), 'var(--s2)', 'var(--onac)')}
    <span class="col grow" style="gap:2px"><span style="font-weight:500">${esc(c.need.title)}</span><span style="font-size:13px;font-weight:400;opacity:.85">${esc(c.need.sub)}</span></span>
    <span class="bsm" style="background:var(--s2);color:var(--onac)">Add info</span>
  </button>`;
}

function washCard(c) {
  const w = c.wash;
  const n = !w.last ? 'Not yet' : !w.on ? String(w.age) : w.left === 0 ? 'Today' : String(Math.abs(w.left));
  const days = Math.abs(w.left) === 1 ? 'day' : 'days';
  const unit = !w.last ? '' : !w.on ? (w.age === 1 ? 'day ago' : 'days ago') : w.left === 0 ? '' : `${days} ${w.late ? 'late' : 'left'}`;
  const foot = w.last ? `Last wash ${w.age === 0 ? 'today' : fdS(w.last.date)}` : 'No wash logged yet';
  const aria = `Car wash, ${!w.last ? 'none logged yet' : w.on ? inDays(w.left) : `${w.age} ${unit}`}`;
  return `<div class="card glow" data-key="washcard" style="padding:16px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;align-items:center;gap:16px">
        <div role="img" aria-label="${aria}" style="width:96px;height:104px;flex-shrink:0">
          ${carWash({ dirt: w.dirt.toFixed(2), foam: w.foam })}
        </div>
        <div class="col grow" style="gap:8px">
          <span style="display:flex;align-items:baseline;gap:6px"><span class="val" style="font-size:28px;line-height:1;color:${w.late ? 'var(--wf)' : 'var(--tx)'}">${n}</span><span class="unit">${unit}</span></span>
          <span class="cap">${w.on ? `Car wash every ${w.everyText}` : 'Since your last car wash'}</span>
        </div>
      </div>
      <div class="sep" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:12px">
        <span class="cap">${esc(foot)}</span>
        <button class="bsm ${w.now ? 'bp' : 'bs'}" data-act="openwash">Add wash</button>
      </div>
    </div>`;
}

export function homeView(c) {
  const { car, oil, perDay, fuel, lastFill } = c;
  const tone = oil.overdue ? 'overdue' : c.oilRow.tone;
  const oilColor = oil.overdue ? '#C9473A' : '#C98A2E';
  const frac = oil.overdue ? 0.04 : Math.max(0.04, Math.min(1, (oil.due - car.km) / OIL_KM));
  const jugH = 108 * frac;
  const price = lastFill?.price ? String(lastFill.price) : '–';
  const gaugeRot = `rotate(${-120 + 2 * Math.max(0, Math.min(120, perDay || 0))}deg)`;
  const oilSub = oil.overdue
    ? `${typeName(oil.type)} · was due at ${fmt(oil.due)} km`
    : perDay ? `${typeName(oil.type)} · in about ${whenIn(oil.left, perDay)}` : `${typeName(oil.type)} oil change`;

  return `<div data-key="home" class="${c.navClass}" style="display:flex;flex-direction:column;gap:16px">
    <div style="display:flex;align-items:center;gap:8px;padding-top:4px">
      <h1 class="brand" style="flex-grow:1">Pitstop<span style="color:var(--ac)">.</span></h1>
      <button class="ibtn" data-act="go" data-to="settings" data-nav="push" aria-label="Settings">${ic('settings')}</button>
    </div>

    ${oil.overdue ? `<div role="alert" class="banner rowin" data-key="overdue" style="background:var(--db);color:var(--df)">
      ${warnBox(ic('warn'), 'var(--dbar)', 'var(--onink)')}
      <span class="grow">${fmt(oil.over)} km overdue</span>
      <button class="bsm" data-act="logoil" style="background:var(--dbar);color:var(--onink)">Log oil change</button>
    </div>` : ''}

    ${c.openSoon.length ? `<button class="card rowin" data-key="urgent" data-act="go" data-to="fix" data-nav="tab" aria-label="Urgent fix: ${esc(c.openSoon[0].t)}" style="border:0;width:100%;text-align:left;padding:12px 16px;display:flex;align-items:center;gap:12px;background:var(--db);box-shadow:var(--sh)">
      ${warnBox(ic('warn', { join: true }), 'var(--dbar)', 'var(--onink)')}
      <span class="col grow" style="gap:2px"><span style="font-size:13px;font-weight:500;color:var(--df)">Urgent</span><span style="font-size:16px;font-weight:500">${esc(c.openSoon[0].t)}</span>${c.openSoon.length > 1 || c.openSoon[0].note ? `<span class="cap ell">${c.openSoon.length > 1 ? `And ${c.openSoon.length - 1} more urgent` : esc(c.openSoon[0].note)}</span>` : ''}</span>
      ${I.chev()}
    </button>` : ''}

    ${needsBanner(c)}

    <div class="card glow" data-key="fuelcard" style="padding:16px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;align-items:center;gap:16px">
        <div role="img" aria-label="${price === '–' ? 'No diesel price yet' : `Diesel ${price} MAD per litre`}" style="width:96px;height:104px;flex-shrink:0;position:relative">
          ${pump({ value: price, unit: 'MAD/L', bar: (52 * Math.min(1, (lastFill?.l || 0) / 50)).toFixed(1) })}
        </div>
        <div class="col grow" style="gap:8px">
          <span style="display:flex;align-items:baseline;gap:6px"><span class="val" style="font-size:28px;line-height:1">${fuel.avg ? fmt(fuel.avg, 1) : '–'}</span><span class="unit">L/100 km</span></span>
          <span class="cap"><span class="num">${fmt(c.monthFuel)}</span> MAD this month</span>
        </div>
      </div>
      <div class="sep" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:12px">
        <span class="cap">${lastFill ? `Last fill-up ${esc(fdRel(lastFill.date, c.today))} · ${fmt(lastFill.l, 1)} L` : 'No fill-ups yet'}</span>
        <button class="bsm bs" data-act="openfuel">Add fill-up</button>
      </div>
    </div>

    <div class="card glow" data-key="kmcard" style="padding:16px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;align-items:center;gap:16px">
        <div role="img" aria-label="${perDay ? `You drive about ${perDay} km a day` : 'Daily distance not known yet'}" style="width:96px;height:104px;flex-shrink:0;position:relative">
          ${speedGauge({ rot: gaugeRot })}
        </div>
        <div class="col grow" style="gap:8px">
          <span style="display:flex;align-items:center;gap:2px" role="img" aria-label="Odometer ${fmt(car.km)} km">${odometer(car.km)}<span class="unit" style="margin-left:6px">km</span></span>
          <span class="cap">${perDay ? `${perDay} km a day on average` : 'Daily average shows after a week'}</span>
        </div>
      </div>
      <div class="sep" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:12px">
        <span class="cap" style="display:flex;align-items:center;gap:6px;color:${c.kmOld ? 'var(--wf)' : 'var(--mu)'};font-weight:${c.kmOld ? 500 : 400}">${c.kmOld ? ic('clock', { size: 16, sw: 2, join: true }) : ''}${esc(c.kmUpdated)}</span>
        <button class="bsm ${c.kmOld ? 'bp' : 'bs'}" data-act="openkm">Update km</button>
      </div>
    </div>

    ${washCard(c)}

    <div style="display:flex;align-items:center;justify-content:space-between;margin:4px 0 -8px">
      <span class="lbl">Coming up</span>
      <button class="link" data-act="go" data-to="reminders" data-nav="push">See all</button>
    </div>

    ${!c.showOilCard && !c.soonRows.length ? `<div class="card glow" style="padding:16px;display:flex;align-items:center;gap:12px">${ic('check', { size: 18, extra: 'style="flex-shrink:0;color:var(--s2)"' })}<span class="cap" style="font-size:15px;color:var(--t2)">Nothing due within ${esc(c.dev.lead)} or ${esc(c.dev.leadKm)}</span></div>` : ''}

    ${c.showOilCard ? `<div class="card glow" style="padding:16px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;align-items:center;gap:16px">
        <div role="img" aria-label="${oil.overdue ? 'Oil change overdue' : `Oil life about ${Math.round(oil.pct * 100)} percent`}" style="width:96px;height:104px;flex-shrink:0">
          ${oilJug({ color: oilColor, y: (178 - jugH).toFixed(2), h: jugH.toFixed(2) })}
        </div>
        <div class="col grow" style="gap:8px">
          <span style="display:flex;align-items:baseline;gap:6px"><span class="val" style="font-size:28px;line-height:1;color:${oil.overdue ? 'var(--df)' : 'var(--tx)'}">${fmt(oil.overdue ? oil.over : oil.left)}</span><span class="unit">${oil.overdue ? 'km over' : 'km left'}</span></span>
          <span class="cap">${esc(oilSub)}</span>
        </div>
      </div>
      ${c.openOil.length ? `<button class="sep" data-act="go" data-to="fix" data-nav="tab" style="border-left:0;border-right:0;border-bottom:0;background:transparent;padding:12px 0 0;display:flex;flex-direction:column;gap:8px;text-align:left;width:100%">
        ${c.openOil.map((f) => `<span style="display:flex;align-items:center;gap:8px;font-size:15px">${pathIcon(f.when === 'soon' ? FIX_ICON.soon : FIX_ICON.oil, f.when === 'soon' ? 'var(--dbar)' : 'var(--wbar)')}${esc(f.t)}</span>`).join('')}
      </button>` : ''}
      <div class="sep" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:12px">
        <span class="cap">${oil.overdue ? `Every ${fmt(OIL_KM)} km` : `Due at ${fmt(oil.due)} km`}</span>
        <button class="bsm bs" data-act="logoil">Log oil change</button>
      </div>
    </div>` : ''}

    ${c.soonRows.map((r) => `<button class="card row" data-act="openrow" data-id="${esc(r.id)}" style="padding:12px 16px 12px 12px">
      <span class="tile" style="width:44px;height:48px;flex-direction:column"><span style="font-size:11px;font-weight:500;color:var(--mu)">${esc(r.mon)}</span><span class="val" style="font-size:17px;line-height:1.1">${esc(r.day)}</span></span>
      <span class="col grow"><span style="font-weight:500">${esc(r.n)}</span><span class="cap">${esc(r.r)}</span></span>
      <span class="pill" style="background:${r.tone === 'overdue' ? 'var(--db)' : 'var(--wb)'};color:${r.tone === 'overdue' ? 'var(--df)' : 'var(--wf)'}">${esc(r.pill)}</span>
    </button>`).join('')}
  </div>`;
}
