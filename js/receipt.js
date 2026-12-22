// Reading a receipt photo. No reading service is connected: until one is, the photo is shown next to the
// fields and the values are typed in by hand. A reader is
//   read(blob, kind) -> Promise<{ amt, date, place, price, unsure: ['place', ...] }>
// and nothing it returns is saved until the person has checked it.
export const receiptReader = { read: null };
