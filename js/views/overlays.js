// Things drawn on top of everything: the delete question and the receipt check.
import { esc } from '../util.js';
import { I } from '../icons.js';

export function confirmView(ui) {
  const q = ui.confirm;
  if (!q) return '';
  return `<div class="scrim fade top${q.closing ? ' out' : ''}" data-key="confirm" data-act="confirmscrim" style="z-index:32;background:rgba(0,0,0,.55)">
    <div role="alertdialog" aria-label="${esc(q.t)}" class="sh sheet">
      <span class="grab"></span>
      <div class="col" style="gap:4px"><span class="sht">${esc(q.t)}</span><span class="cap" style="font-size:15px">${esc(q.sub)}</span></div>
      <div class="g2" style="margin-top:4px"><button class="btn bs" data-act="confirmkeep">Keep</button><button class="btn bd" data-act="confirmyes">${esc(q.yes)}</button></div>
    </div>
  </div>`;
}

const FIELDS = {
  svc: [['amt', 'Total (MAD)', 'text', 'decimal', 'span 1'], ['date', 'Date', 'date', '', 'span 1'], ['place', 'Garage', 'text', 'text', 'span 2']],
  fuel: [['amt', 'Amount (MAD)', 'text', 'decimal', 'span 2'], ['date', 'Date', 'date', '', 'span 1'], ['price', 'Price per litre', 'text', 'decimal', 'span 1']],
  pay: [['amt', 'Amount (MAD)', 'text', 'decimal', 'span 1'], ['date', 'Paid on', 'date', '', 'span 1'], ['place', 'Company', 'text', 'text', 'span 2']],
};

export function receiptView(ui) {
  const r = ui.rcpt;
  if (!r) return '';
  const reading = r.stage === 'read';
  const title = reading ? 'Reading the receipt' : 'Check the receipt';
  const fields = FIELDS[r.kind].filter((f) => f[0] !== 'place' || r.place);
  return `<div class="scrim fade" data-key="receipt" style="z-index:28">
    <div role="dialog" aria-label="${title}" class="sh sheet">
      <span class="grab"></span>
      <div class="shh"><span class="sht">${title}</span><button class="x" data-act="rcptclose" aria-label="Close">${I.close}</button></div>
      <div style="background:var(--sf2);padding:16px 0;display:flex;justify-content:center">
        <a class="rphoto" href="${r.url}" target="_blank" rel="noopener" aria-label="Open the photo of the receipt"><img src="${r.url}" alt="Photo of the receipt">${reading ? '<span class="rscan" aria-hidden="true"></span>' : ''}</a>
      </div>
      ${reading ? '<span class="cap" role="status" style="font-size:15px;text-align:center">This takes a few seconds</span>' : `
      <div class="g2">${fields.map(([k, label, type, mode, span]) => {
        const unsure = r.unsure.includes(k);
        return `<label class="fld" style="grid-column:${span}">${label}<input class="inp" type="${type}" ${mode ? `inputmode="${mode}"` : ''} value="${esc(r.f[k] || '')}" data-in="rcptf" data-k="${k}"${unsure ? ' style="box-shadow:inset 0 0 0 1.5px var(--wbar)"' : ''}>${unsure ? '<span style="font-size:13px;font-weight:500;color:var(--wf)">Hard to read, check this one</span>' : ''}</label>`;
      }).join('')}</div>
      <button class="btn bp" data-act="rcptuse">Use these details</button>`}
    </div>
  </div>`;
}
