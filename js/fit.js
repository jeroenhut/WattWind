// Fietsgeometrie en afstelling. Alles in meters, x = rijrichting, y = omhoog, z = rechts (kettingzijde).
// De oorsprong van een fiets ligt in het hart van de trapas; de grond ligt op y = -bbHoogte.
export const RAD = Math.PI / 180;
export const WIEL_R = 0.341; // 622 mm velg met een band van 30 mm

export function framePunten(m, R = WIEL_R) {
  const mm = v => v / 1000, ha = m.hoekBalhoofd * RAD, sa = m.hoekZitbuis * RAD;
  const top = [mm(m.reach), mm(m.stack)], ht = mm(m.balhoofd);
  const onder = [top[0] + ht * Math.cos(ha), top[1] - ht * Math.sin(ha)];
  const drop = mm(m.bbDrop), cs = mm(m.liggend);
  const achteras = [-Math.sqrt(cs * cs - drop * drop), drop];
  const vooras = [achteras[0] + mm(m.wielbasis), drop];
  const zitas = [-Math.cos(sa), Math.sin(sa)];
  const zitTop = [zitas[0] * mm(m.zitbuis), zitas[1] * mm(m.zitbuis)];
  return { top, onder, achteras, vooras, zitas, zitTop, bbHoogte: R - drop, R, stuurpen: mm(m.stuurpen), crank: mm(m.crank), ha, sa };
}

// Framemaat volgens de lengtetabel van de winkel; bij overlap de maat waarvan het midden het dichtst bij ligt.
export function kiesMaat(fiets, lengteCm) {
  let best = null, d = 1e9;
  for (const [k, m] of Object.entries(fiets.maten)) {
    const mid = (m.lengte[0] + m.lengte[1]) / 2, e = Math.abs(lengteCm - mid);
    if (e < d) { d = e; best = k; }
  }
  return best;
}
