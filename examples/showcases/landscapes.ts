function landscape(offset: number, palette: string) {
  const [sky, horizon, sun, ...layers] = palette.split(' ')
  const hills = layers.map((fill, layer) => {
    const points = []
    for (let x = 0; x <= 1200; x += 10) {
      const y =
        220 +
        55 * layer +
        55 * Math.sin(x / 132 + offset + 2 * layer) +
        22 * Math.sin(x / 55 + offset * layer) +
        7 * Math.sin(x / 13 + layer) +
        4 * Math.sin(x * 3)
      points.push(x + ',' + Math.round(y))
    }
    return `<polygon fill="${fill}" points="0,500 ${points.join(' ')} 1200,500"/>`
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 500" width="1200" height="500">
 <defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".65" stop-color="${horizon}"/></linearGradient></defs>
 <rect width="1200" height="500" fill="url(#a)"/>
 <circle cx="${425 + offset * 84}" cy="180" r="74" fill="${sun}"/>
 ${hills.join('')}</svg>`
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
}
export const landscapes = {
  Saltwater: landscape(0, '#77b6bc #ffdfae #fff5cd #659797 #337379 #155060 #103443'),
  Canyon: landscape(1, '#e99277 #ffe6aa #fff9ca #d28655 #b35336 #803639 #492c40'),
  Dusk: landscape(2, '#343766 #ec9c9d #ffdeae #846086 #534675 #33335c #151c36'),
  Glacier: landscape(3, '#aebec8 #f9e9ce #fffceb #789aae #49728b #29516b #152f45'),
  Evergreen: landscape(4, '#aedabb #f2e5a4 #ffffd3 #8bab74 #547b59 #275653 #143d38'),
}
