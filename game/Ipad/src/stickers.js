const ROND = Math.PI * 2;

function oogbol(ctx, rx, ry, pupil, kijkY = 0) {
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, ROND);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, kijkY, pupil, 0, ROND);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();
}

export const STICKERS = {
  oog_rond: {
    maat: 0.15,
    teken: (ctx) => oogbol(ctx, 0.14, 0.14, 0.055),
  },
  oog_slaperig: {
    maat: 0.17,
    teken: (ctx) => {
      oogbol(ctx, 0.16, 0.16, 0.05, 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, 0.16, Math.PI, ROND);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
    },
  },
  oog_boos: {
    maat: 0.3,
    teken: (ctx, zijde) => {
      oogbol(ctx, 0.14, 0.14, 0.055);
      ctx.lineWidth *= 1.6;
      ctx.beginPath();
      ctx.moveTo(-zijde * 0.2, -0.1);
      ctx.lineTo(zijde * 0.2, -0.27);
      ctx.stroke();
    },
  },
  oog_groot: {
    maat: 0.26,
    teken: (ctx) => {
      oogbol(ctx, 0.25, 0.25, 0.11);
      ctx.beginPath();
      ctx.arc(-0.04, -0.04, 0.03, 0, ROND);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    },
  },
  oog_cycloop: {
    maat: 0.37,
    teken: (ctx) => {
      oogbol(ctx, 0.36, 0.22, 0.11);
      ctx.beginPath();
      [-0.16, 0, 0.16].forEach((x) => {
        const y = -0.22 * Math.sqrt(1 - (x / 0.36) ** 2);
        ctx.moveTo(x, y);
        ctx.lineTo(x * 1.3, y - 0.1);
      });
      ctx.stroke();
    },
  },
  oog_cartoon: {
    maat: 0.3,
    knippert: true,
    teken: (ctx, zijde, open = 1) => {
      ctx.lineWidth *= 1.6;
      const dicht = 1 - open;
      const lid = -0.17 + 0.26 * dicht;
      [-0.12, 0.12].forEach((x) => {
        ctx.save();
        ctx.translate(x, 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.12, 0.17, 0, 0, ROND);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        ctx.ellipse(-0.03, 0.04, 0.06, 0.075, 0, 0, ROND);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-0.005, 0.005, 0.022, 0, ROND);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        if (dicht > 0) {
          ctx.beginPath();
          ctx.moveTo(-0.13, -0.18);
          ctx.lineTo(0.13, -0.18);
          ctx.lineTo(0.13, lid);
          ctx.quadraticCurveTo(0, lid + 0.06 * dicht, -0.13, lid);
          ctx.closePath();
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-0.13, lid);
          ctx.quadraticCurveTo(0, lid + 0.06 * dicht, 0.13, lid);
          ctx.stroke();
        }
        ctx.restore();
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.12, 0.17, 0, 0, ROND);
        ctx.stroke();
        ctx.restore();
      });
    },
  },
  mond_lach: {
    maat: 0.3,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.arc(0, -0.12, 0.3, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    },
  },
  mond_tanden: {
    maat: 0.35,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.moveTo(-0.34, -0.12);
      ctx.lineTo(0.34, -0.12);
      ctx.ellipse(0, -0.12, 0.34, 0.34, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-0.24, -0.12, 0.48, 0.13);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      [-0.08, 0.08].forEach((x) => {
        ctx.moveTo(x, -0.12);
        ctx.lineTo(x, 0.01);
      });
      ctx.stroke();
    },
  },
  mond_o: {
    maat: 0.25,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.2, 0.24, 0, 0, ROND);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0.01, 0.1, 0.13, 0, 0, ROND);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    },
  },
  extra_hoed: {
    maat: 0.5,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.rect(-0.28, -0.42, 0.56, 0.42);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.5, 0);
      ctx.lineTo(0.5, 0);
      ctx.moveTo(-0.28, -0.12);
      ctx.lineTo(0.28, -0.12);
      ctx.stroke();
    },
  },
  extra_strik: {
    maat: 0.35,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(kant * 0.34, -0.2);
        ctx.lineTo(kant * 0.34, 0.2);
        ctx.closePath();
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(0, 0, 0.07, 0, ROND);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    },
  },
  extra_antenne: {
    maat: 0.4,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(kant * 0.08, 0.25);
        ctx.quadraticCurveTo(kant * 0.1, -0.1, kant * 0.3, -0.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(kant * 0.3, -0.25, 0.07, 0, ROND);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
      });
    },
  },
  extra_staart: {
    maat: 0.4,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.moveTo(-0.3, 0.15);
      ctx.bezierCurveTo(0, 0.25, 0.35, 0.05, 0.25, -0.2);
      ctx.bezierCurveTo(0.18, -0.38, -0.08, -0.3, 0, -0.14);
      ctx.bezierCurveTo(0.04, -0.06, 0.14, -0.1, 0.12, -0.17);
      ctx.stroke();
    },
  },
  armen_kort: {
    maat: 1.45,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(kant, 0.05);
        ctx.lineTo(kant * 1.35, 0.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(kant * 1.35, 0.4, 0.06, 0, ROND);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.stroke();
      });
    },
  },
  armen_lang: {
    maat: 1.55,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(kant, 0);
        ctx.lineTo(kant * 1.4, 0.35);
        ctx.lineTo(kant * 1.45, 0.9);
        ctx.stroke();
        ctx.beginPath();
        [-0.08, 0, 0.08].forEach((vinger) => {
          ctx.moveTo(kant * 1.45, 0.9);
          ctx.lineTo(kant * 1.45 + vinger, 1);
        });
        ctx.stroke();
      });
    },
  },
};
