import { useId } from 'react';

const pine='M-1 0v-5l-7 1 4-5-3 1 4-7-2 1 3-6-2 1 4-13 3 12-1-1 3 8-2-2 4 8-3-2 4 6-7-2v5z';
const rand=(i:number)=>Math.abs(Math.sin(i*53.41)*149.72)%1;
export function BlueHour(){
  const id=useId();
  const url=(key:string)=>'url(#'+id+key+')';
  return <svg viewBox="0 0 760 228" className="blue-hour" aria-hidden="true">
    <defs>
      <radialGradient id={id+'glow'} cx=".66" cy=".7" r=".7">
        <stop stopColor="#ffdcaa"/><stop offset=".18" stopColor="var(--scene-dawn,#f9a993)"/>
        <stop offset=".38" stopColor="var(--scene-sunset,#b787a9)"/><stop offset=".66" stopColor="var(--scene-sky,#5068ac)"/>
        <stop offset="1" stopColor="var(--scene-haze,#253566)" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id+'veil'}>
        <stop stopOpacity="0" stopColor="white"/><stop offset=".21" stopOpacity=".09" stopColor="white"/>
        <stop offset=".54" stopColor="white"/><stop offset=".86" stopColor="white"/><stop offset="1" stopOpacity="0" stopColor="white"/>
      </linearGradient>
      <linearGradient id={id+'water'} x2="0" y2="1">
        <stop stopColor="var(--scene-reflection,#c792a6)"/><stop offset=".34" stopColor="var(--scene-water,#626995)"/><stop offset="1" stopColor="var(--scene-lake,#1f2c51)"/>
      </linearGradient>
      <mask id={id+'mask'}><path fill={url('veil')} d="M0 0H760V228H0Z"/></mask>
    </defs>
    <g mask={url('mask')}>
      <path d="M0 0H760V202H0Z" fill={url('glow')}/>
      {Array.from({length:80},(_,i)=><circle key={i} cx={100+rand(i)*640} cy={13+rand(i+24)*85}
        r={i%13===0?1.1:.6} fill="white" opacity={.12+.55*rand(i+1)}/>)}
      <circle cx="500" cy="127" r="44" fill="#ffebbc"/>
      <path className="scene-clouds" fill="#fff1d2" opacity=".58" d="M351 109h68l10-4 18 2 7-1 26 4H350zm171-12 32-2 6-3 12 1 10-3 20 4 62 2zm-51 26 57-2 16-2 48 3z"/>
      <path fill="var(--scene-ridge,#997fa1)" d="M0 157 223 99 311 111 359 106 403 128 440 118 482 137 533 116 561 123 587 108 604 111 684 59 760 83V171H0Z"/>
      <path fill="var(--scene-peak,#646699)" d="M0 85 228 115 308 89 317 98 331 95 352 115 376 119 422 139 475 144 496 141 551 136 586 115 614 121 720 70 760 93V177H0Z"/>
      <path fill="var(--scene-woods,#404e80)" d="M0 132 185 70 246 111 278 119 321 137 367 130 401 143 488 163 543 154 627 127 760 91V180H0Z"/>
      <path fill="var(--scene-hill,#333e69)" d="M0 137 232 122 292 130 364 151 492 168 580 145 670 135 760 121V188H0Z"/>
      <path fill={url('water')} d="M0 165H760V228H0Z"/>
      <g className="scene-ripples">
        {Array.from({length:78},(_,i)=><rect key={i} x={500+(rand(i)*2-1)*(16+i*.6)-7} y={165+i*.73}
          width={3+rand(i+8)*24} height={.45+rand(i+6)*.85} fill="#ffcb9d" opacity={.8-i*.01}/>)}
      </g>
      <path fill="var(--scene-banks,#202c50)" d="M0 111 227 144 309 139 342 156 369 156 407 171 463 177 396 181 425 188 343 192 291 219H0Z"/>
      <path fill="var(--scene-shore,#1b2445)" d="M539 181 564 175 583 160 603 155 631 145 661 146 720 116 760 138V228H704L648 198 574 190 600 184Z"/>
      {Array.from({length:102},(_,i)=>{
        const right=i>50,x=right?611+(i-51)*3.1:224+i*3;
        const y=right?161-(x-611)*.24:142+(x-224)*.2;
        return <path key={i} d={pine} transform={'translate('+x+' '+y+') scale('+(.16+rand(i)*Math.abs(x-509)/133)+')'} fill={right?'var(--scene-shore,#1b2445)':'var(--scene-banks,#202c50)'}/>;
      })}
      <g transform="translate(590 163)">
        <path d="M-5 0-3-36H4L6 0Z" fill="#ffcb9a"/>
        <path d="M0-36H4L6 0H0Z" fill="#393652"/>
        <path fill="#212645" d="M-7-36H7V-33H-7ZM-5-44 0-49 5-44V-36H-5Z"/>
        <path fill="#fff3ba" d="M-4-43H3V-38H-4Z"/>
        <path className="scene-beam" fill="#fff3ba" opacity=".22" d="M-3-43-91-55V-32L-3-38Z"/>
        <path fill="var(--scene-shore,#1b2445)" d="M-18 0v-8l7-5 8 5V2Z"/>
        <path fill="#ffbd77" d="M-13-7h4v4h-4z"/>
      </g>
      <g fill="var(--scene-bird,#22294a)">
        <g className="scene-kestrel">
        <path d="M368 62q35 9 57 13l15 11 8-4q7 0 9 5l-7 1-8 9-16 2-33 16-6-4 24-19-11-3-20-15 17 6-21-12 16 6Z"/>
        <path d="M431 83 447 62 487 42 469 58 448 83 436 91Z"/>
        </g>
        <path className="scene-flock" d="M550 54q11 1 14 6 6-8 17-9l-16 12zM539 67l9 3 10-5-10 8z"/>
      </g>
    </g>
  </svg>;
}
