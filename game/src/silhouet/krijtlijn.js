const LAGEN = [
  { breedte: 7, dekking: 0.85, ruw: 0 },
  { breedte: 3.5, dekking: 0.5, ruw: 1.2 },
];

export function tekenKrijtlijn(g, punten, deel, dekking, k) {
  const n = Math.max(2, Math.floor(deel * (punten.length - 1)) + 1);
  g.save();
  g.globalAlpha = dekking;
  g.lineCap = g.lineJoin = "round";
  for (const laag of LAGEN) {
    g.strokeStyle = `rgba(52, 52, 58, ${laag.dekking})`;
    g.lineWidth = laag.breedte * k;
    g.beginPath();
    punten.slice(0, n).forEach(([x, y], i) => {
      const ruis = Math.sin(i * 1.7) * laag.ruw * k;
      if (i) g.lineTo(x + ruis, y - ruis);
      else g.moveTo(x, y);
    });
    g.stroke();
  }
  g.restore();
}
