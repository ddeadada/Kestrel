export function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 36 32" width="32" height="29" aria-hidden="true" fill="currentColor">
        <path d="M1 1 19 8l5 8 4-2q5-1 7 3l-4 .2-6 6-7 .5L4 31l6-9 7-3L5 12l12 3L3 7l12 4Z" />
        <path d="m22 9 10-7-6 11-1 .6Z" opacity=".66" />
      </svg>
      Kestrel
    </span>
  )
}

// The same ridgeline is used in the desktop app and on the documentation page.
export function Horizon() {
  const pattern = (i: number) => (Math.sin(i * 42.31) + 1) / 2;
  const tree = 'M0 0 -2 -1 -1 -1 -4 -2 -3 -2 -6 -3 -8 -5 -5 -5 -7 -8 -4 -7 -5 -9 -7 -10 -4 -10 -6 -13 -3 -12 -4 -16 -2 -15 0 -25 2 -16 3 -17 3 -14 5 -11 3 -12 6 -8 4 -9 7 -5 5 -6 9 -3 5 -3 7 -2 1 -1 1 1Z';
  return (
    <svg className="horizon" viewBox="0 0 680 205" aria-hidden="true">
      <defs>
        <radialGradient id="sky" cx="50%" cy="74%" r="66%">
          <stop stopColor="#ffba78" />
          <stop offset=".34" stopColor="#ed8462" />
          <stop offset=".65" stopColor="#a16369" stopOpacity=".62" />
          <stop offset="1" stopColor="#524d71" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#f29c72" />
          <stop offset="1" stopColor="#85616b" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="white" stopOpacity="0" />
          <stop stopColor="white" offset=".24" />
          <stop stopColor="white" offset=".76" />
          <stop stopColor="white" offset="1" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="fall" x2="0" y2="1">
          <stop stopColor="white" stopOpacity="0" />
          <stop stopColor="white" offset=".37" />
          <stop stopColor="white" offset=".76" />
          <stop stopColor="white" offset="1" stopOpacity="0" />
        </linearGradient>
        <mask id="sides"><rect width="680" height="205" fill="url(#edge)" /></mask>
        <mask id="mist"><rect width="680" height="205" fill="url(#fall)" /></mask>
      </defs>
      <g mask="url(#sides)">
        <g mask="url(#mist)">
          <rect y="0" width="680" height="147" fill="url(#sky)" />
          <circle cx="340" cy="104" r="52" fill="#ffdd9e" />
          <path fill="#ffe2b7" opacity=".57" d="M66 79h112l18-3 15 2 12-1 35 3H66zm142-17 26-2 17 2 27 1H167zm193 23 49-2 19-4 9 2 10-1 89 6H401zm-9-19 61-1-24-2-9-3-7 3zM174 103l89-3 76 3zm176 12 70-3 31 3z"/>
          <path fill="#bb6960" d="M0 140 74 75l55 36 78-22 60 17 18 11 14-1 18 8 24-8 12 3 26-12 11 3 22-13 33 8 40-12 79-2 116-21v95H0Z" />
          <path fill="#945967" d="M0 69l100 30 55-16 31 18 12 1 11 7 28-4 22 6 25 15 17-2 38 12 24-8 19 1 26-9 10 1 19-13 17 3 14-7 39-30 30 17 88-38 55 38v60H0Z"/>
          <path fill="#694d60" d="M0 94 98 62l48 32 17 4 25 22 19 2 12-6 28 8 8 6 55 18H0zm329 54 62-14 27 4 37-22 31-4 28-19 34-1 21-7 31-23 80 38v48Z" />
          <rect y="146" width="680" height="60" fill="url(#lake)" />
          {Array.from({ length: 42 }, (_,i) => {
            const w = 3 + pattern(i+6)*58;
            return <rect key={i} x={340-w/2+(pattern(i)-.5)*(i+30)} y={146+i*1.25} width={w} height={.45+pattern(i+4)} fill="#ffdc99" opacity={.88-i/52}/>;
          })}
          <path fill="#443949" d="M0 72 110 86 135 109 173 121 195 132 225 135 248 145 288 150 201 152l30 11L0 183Zm680 23-123 10-54 19-24 13-27 4-18 9-41 6 103 1 184 20Z"/>
          {[0,1].map(side => <g key={side} transform={side ? 'translate(680 8) scale(-1 1)' : ''} fill="var(--pine, #22232e)">
            <path d="M0 108 80 120 154 143 182 151 211 158 250 163 275 169 214 172 253 178 112 192 0 202Z"/>
            {Array.from({ length: 79 }, (_,i) => {
              const x=35+i*2.7;
              const h=(.32+pattern(i+side*35)*2.5)*Math.pow(1-i/85,1.48);
              return <path key={i} d={tree} transform={'translate('+x+' '+(106+x*.266)+') scale('+h+')'}/>;
            })}
          </g>)}
        </g>
      </g>
      <g fill="#292432" transform="translate(11 16) scale(.96)">
        <path d="M284 46q21 9 40 14l14 3 14 12 6-4q7-2 10 4l-6 1-7 8-14 2-38 17-6-4 24-19-12-5-17-14 18 8-19-13 17 8Z"/>
        <path d="M339 69 353 51 391 34 370 51 357 70 347 79Z"/>
      </g>
    </svg>
  );
}

