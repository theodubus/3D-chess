// Les images du salon que l'on dessine : le parquet, le papier peint, le tapis, la vue de la fenêtre, et les lueurs.
// Elles ne disent que des écarts : leur moyenne est presque blanche, la couleur vient de la cuisson.
import { launchChromium } from '../chromium.ts';

/** Chaque image, en WebP, par son nom. Exécutée par un navigateur : elle ne connaît rien hors d'elle-même. */
function draw(): Record<string, string> {
  /** Des nombres qui ont l'air tirés au sort, toujours les mêmes. */
  const dice = (seed: number) => {
    let state = seed;
    return (from: number, to: number) => {
      state = (state * 16807) % 2147483647;
      return from + ((to - from) * state) / 2147483647;
    };
  };
  const picture = (width: number, height: number, paint: (pen: CanvasRenderingContext2D) => void) => {
    const sheet = document.createElement('canvas');
    Object.assign(sheet, { width, height });
    const pen = sheet.getContext('2d');
    if (!pen) throw new Error('ce navigateur ne dessine pas');
    paint(pen);
    return sheet.toDataURL('image/webp', 0.9);
  };
  const planks = () => {
    const roll = dice(11);
    return picture(1024, 1024, (pen) => {
      for (let row = 0; row < 10; row += 1) {
        const [y0, tall] = [row * 102.4, 102.4];
        const seams: number[] = [];
        for (let x = roll(0, 300); x < 1024; x += roll(330, 560)) seams.push(x);
        const edges = [(seams.at(-1) ?? 0) - 1024, ...seams];
        for (const [n, x] of edges.entries()) {
          const long = (edges[n + 1] ?? 1024) - x;
          const tone = n === 0 || n === edges.length - 1 ? 0.96 : roll(0.86, 1.06);
          pen.fillStyle = `rgb(${[236, 232, 226].map((v) => Math.round(Math.min(255, v * tone))).join()})`;
          pen.fillRect(x, y0, long, tall);
          pen.save();
          pen.beginPath(); pen.rect(x, y0, long, tall); pen.clip();
          for (let k = 0; k < 15; k += 1) {
            pen.strokeStyle = `rgba(70,42,24,${String(roll(0.03, 0.13))})`;
            pen.lineWidth = roll(0.6, 2.2);
            const y = y0 + roll(4, tall - 4);
            pen.beginPath(); pen.moveTo(x, y);
            pen.bezierCurveTo(x + long * 0.3, y + roll(-6, 6), x + long * 0.6, y + roll(-6, 6), x + long, y + roll(-3, 3));
            pen.stroke();
          }
          pen.restore();
          pen.fillStyle = 'rgba(30,16,8,0.62)';
          pen.fillRect(x, y0, 2, tall);
        }
        pen.fillStyle = 'rgba(30,16,8,0.62)';
        pen.fillRect(0, y0, 1024, 2.4);
      }
    });
  };


  const paper = () => picture(256, 256, (pen) => {
    pen.fillStyle = '#f2f2f2';
    pen.fillRect(0, 0, 256, 256);
    for (const [x, y] of [[64, 64], [192, 192]] as const) for (let k = 0; k < 4; k += 1) {
      pen.save();
      pen.translate(x, y);
      pen.rotate((k * Math.PI) / 2);
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(26, -22, 0, -54);
      pen.quadraticCurveTo(-26, -22, 0, 0);
      pen.fillStyle = 'rgba(255,255,255,0.75)';
      pen.fill();
      pen.strokeStyle = 'rgba(120,120,120,0.18)';
      pen.lineWidth = 2;
      pen.stroke();
      pen.restore();
    }
  });


  const rug = () => picture(700, 1014, (pen) => {
    const [ground, field, line] = ['#4f4236', '#54473a', '#65574a'];
    const frame = (inset: number, color: string) => { pen.fillStyle = color; pen.fillRect(inset, inset, 700 - 2 * inset, 1014 - 2 * inset); };
    frame(0, ground);
    frame(46, line);
    frame(50, field);
    const roll = dice(5);
    for (let y = 0; y < 1014; y += 3) { pen.fillStyle = `rgba(0,0,0,${String(roll(0.01, 0.06))})`; pen.fillRect(0, y, 700, 1.3); }
    for (let n = 0; n < 9000; n += 1) { pen.fillStyle = `rgba(${n % 2 ? '255,240,215' : '15,8,4'},${String(roll(0.02, 0.06))})`; pen.fillRect(roll(0, 700), roll(0, 1014), 4, 1.4); }
  });


  const outside = () => picture(512, 512, (pen) => {
    const { top, middle, low, roofs, stars, lit } = { top: '#0b1530', middle: '#22375c', low: '#3a4c6b', roofs: '#0d1526', stars: 60, lit: 0.3 };
    const sky = pen.createLinearGradient(0, 0, 0, 380);
    for (const [at, color] of [[0, top], [0.5, middle], [1, low]] as const) sky.addColorStop(at, color);
    pen.fillStyle = sky; pen.fillRect(0, 0, 512, 512);
    const roll = dice(9);
    for (let n = 0; n < stars; n += 1) { pen.fillStyle = `rgba(230,238,255,${String(roll(0.2, 0.8))})`; pen.fillRect(roll(0, 512), roll(0, 260), 2, 2); }
      const halo = pen.createRadialGradient(140, 118, 8, 140, 118, 110);
      halo.addColorStop(0, 'rgba(240,240,220,0.42)'); halo.addColorStop(0.4, 'rgba(240,240,220,0.12)'); halo.addColorStop(1, 'rgba(240,240,220,0)');
      pen.fillStyle = halo; pen.fillRect(0, 0, 512, 512);
      pen.fillStyle = '#f4efd8'; pen.beginPath(); pen.arc(140, 118, 19, 0, 7); pen.fill();
    // Deux rangs de toits : le plus loin se perd dans la brume du ciel, et seul l'autre a des fenêtres allumées.
    const row = (color: string, low_: number, high: number, wide: number, windows: number) => {
      const town = new Path2D();
      const lights: [number, number][] = [];
      for (let x = -roll(0, 30); x < 512;) {
        const [w, tall] = [roll(0.7, 1.3) * wide, roll(low_, high)];
        const [y, peak] = [512 - tall, roll(0.2, 0.38) * wide];
        town.rect(x, y, w + 1, tall);
        town.moveTo(x - 3, y); town.lineTo(x + w * 0.5, y - peak); town.lineTo(x + w + 3, y); town.closePath();
        town.rect(x + w * roll(0.6, 0.78), y - peak * 0.95, 7, peak);
        for (let v = y + 14; v < 500; v += 24) for (let u = x + 9; u < x + w - 12; u += 17) if (roll(0, 1) < windows) lights.push([u, v]);
        x += w;
      }
      // D'un seul trait : là où deux maisons se couvrent, une brume ne se voit pas double.
      pen.fillStyle = color;
      pen.fill(town);
      for (const [u, v] of lights) { pen.fillStyle = `rgba(255,${String(Math.round(roll(176, 212)))},120,${String(roll(0.45, 0.9))})`; pen.fillRect(u, v, 6, 9); }
    };
    pen.globalAlpha = 0.45; row(roofs, 120, 165, 58, 0);
    pen.globalAlpha = 1; row(roofs, 58, 112, 84, lit * 0.6);
  });


  const shade = () => picture(4, 64, (pen) => {
    const cloth = pen.createLinearGradient(0, 0, 0, 64);
    for (const [at, color] of [[0, '#d9a066'], [0.25, '#f4cf9a'], [0.55, '#ffefd2'], [0.8, '#f6d3a0'], [1, '#dba56c']] as const) cloth.addColorStop(at, color);
    pen.fillStyle = cloth; pen.fillRect(0, 0, 4, 64);
  });

  const glare = () => picture(128, 128, (pen) => {
    const air = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, light] of [[0, 1], [0.12, 0.62], [0.3, 0.27], [0.55, 0.08], [0.8, 0.015], [1, 0]] as const) air.addColorStop(at, `rgba(255,255,255,${String(light)})`);
    pen.fillStyle = '#000'; pen.fillRect(0, 0, 128, 128);
    pen.fillStyle = air; pen.fillRect(0, 0, 128, 128);
  });

  return { planks: planks(), paper: paper(), rug: rug(), outside: outside(), shade: shade(), glare: glare() };
}

/** Dessine toutes les images du salon. */
export async function drawPictures(): Promise<Record<string, string>> {
  const browser = await launchChromium();
  try {
    return await (await browser.newPage()).evaluate(draw);
  } finally {
    await browser.close();
  }
}
