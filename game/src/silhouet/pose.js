export const maakPose = (waarden) => ({
  b: 0,
  n: 0,
  sR: 0,
  eR: 0,
  sL: 0,
  eL: 0,
  hR: 0,
  kR: 0,
  hL: 0,
  kL: 0,
  lift: 0,
  ...waarden,
});

export const STAND = maakPose({
  sR: -65,
  eR: -10,
  sL: 65,
  eL: 10,
  hR: 10,
  hL: -10,
});
