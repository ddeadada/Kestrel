import { useEffect, useState } from 'react';
import { SkipForward } from 'lucide-react';
import './launch.css';

const wave = (i:number) => (Math.sin(i*139.37)+1)/2;
function Falcon(){
  return <g fill="#211e2c">
    <g className="wing far">
      <path d="M-9 4 Q3 -11 17 -38 L67 -63 47 -43 34 -35 43 -40 25 -22 14 -2 7 3Z" fill="#343042"/>
    </g>
    <path d="M-56 16 -45 8 -23 2 Q-13 -6 3 -5 L14 -9 Q24 -13 29 -6 L33 -5 34 0 29 -2 23 0 Q15 10 -9 8 L-27 10 -48 22Z"/>
    <path d="M18 -6l7-1-3 2z" fill="#ffb172"/>
    <g className="wing near">
      <path d="M11 1 -11 -34 Q-25 -45 -78 -67 L-64 -51 -51 -42 -67 -50 -55 -38 -39 -29 -52 -35 -39 -23 -25 -15 -33 -17 -16 3 -6 6Z"/>
      <path fill="#49313a" d="M-77 -66 -15 -36 2 -12 -16 -33Z" />
    </g>
  </g>;
}
function Panorama(){
  return <svg className="panorama" viewBox="0 0 1440 820" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="dawn" x2="0" y2="1">
        <stop stopColor="#111424"/><stop offset=".25" stopColor="#493955"/><stop offset=".42" stopColor="#c26b67"/><stop offset=".58" stopColor="#ffc184"/><stop offset="1" stopColor="#14151d"/>
      </linearGradient>
      <radialGradient id="daybreak">
        <stop stopColor="#ffde92"/><stop offset=".4" stopColor="#ffa363" stopOpacity=".68"/><stop offset="1" stopColor="#f17461" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="water" x2="0" y2="1">
        <stop stopColor="#dc846d"/><stop offset=".35" stopColor="#604458"/><stop offset=".8" stopColor="#171925"/>
      </linearGradient>
      <linearGradient id="shade" x2="0" y2="1">
        <stop offset=".54" stopColor="#0d111d" stopOpacity="0"/><stop offset=".75" stopColor="#0d111d" stopOpacity=".57"/><stop offset="1" stopColor="#10131b"/>
      </linearGradient>
      <path id="fir" d="M0 -63 -4 -47 -2 -47 -8 -36 -5 -37 -11 -28 -6 -30 -13 -18 -8 -20 -16 -9 -9 -11 -19 0 -2 -3 0 6 2 -3 18 0 9 -10 15 -9 7 -21 12 -19 6 -29 10 -28 4 -39 7 -37 2 -48 4 -46Z"/>
    </defs>
    <rect width="1440" height="820" fill="url(#dawn)"/>
    {Array.from({length:72},(_,i)=><circle key={i} cx={(i*137)%1440} cy={wave(i)*256} r={.4+wave(i+6)} fill="#ffefd7" opacity={.24+wave(i+90)*.55}/>)}
    <g className="rising">
      <ellipse cx="720" cy="370" rx="564" ry="316" fill="url(#daybreak)"/>
      <circle cx="720" cy="351" r="112" fill="#ffe4a3"/>
    </g>
    <g fill="#ffcb9c" opacity=".52" className="breeze">
      <path d="M77 265h218l49-6 28 3 35-2 130 6H77zm269 15 177-3 35 3 114 2H346zm429 33 151-5 41-8 38 5 19-4 213 12zm241-53 169-2 73-9 34 5 183 8z"/>
      <path d="M400 325l190-6 42 3 57 4zm412-87 78-3 35-4 141 8z"/>
    </g>
    <path fill="#bd6662" d="M0 312 170 345 305 298 403 353 475 338 562 381 596 376 680 417 748 404 785 410 826 381 881 374 968 334 993 339 1080 290 1203 340 1440 292V500H0Z"/>
    <g className="ranges">
      <path fill="#854d62" d="M-100 244 68 258 145 280 201 326 247 317 332 368 430 301 476 344 512 351 592 416 644 415 743 463 817 413 863 409 970 322 1011 331 1095 265 1220 336 1500 220V510H-100Z"/>
      <path fill="#f3a078" opacity=".7" d="M430 301l46 43 36 7 80 65-96-52-54-29 6 10-28-15-37 14zm665-36-84 66-41-9-66 59 63-35 22 5 66-19-9 12 41-41 19 5z"/>
      <path fill="#553e56" d="M-60 270 123 310 224 366 251 363 334 395 370 389 483 437 570 440 674 486 833 462 928 422 956 427 1068 376 1110 354 1143 360 1278 256 1460 253V505H-60Z"/>
    </g>
    <rect y="482" width="1440" height="340" fill="url(#water)"/>
    {Array.from({length:124},(_,i)=>{
      const w=4+wave(i+9)*96;
      return <rect key={i} x={720-w/2+(wave(i)-.5)*(138+i*3)} y={483+i*2.15} width={w} height={.45+wave(i+3)*2.1} fill="#ffca83" opacity={.72-i/175}/>;
    })}
    {[0,1].map(side=><g key={side} transform={side?'translate(1440 17) scale(-1 1)':''}>
      <g fill="#302c40">
        <path d="M0 314 200 387 349 427 451 471 562 482 624 497 455 503 272 540 0 562Z"/>
        {Array.from({length:130},(_,i)=><use key={i} href="#fir" transform={'translate('+(i*4.2)+' '+(346+Math.min(i*1.14,146))+') scale('+(1.05-i/131)*(.25+wave(i+side)*.71)+')'}/>)}
      </g>
      <g className="shore" fill="#191d2c">
        <path d="M-100 384 68 402 142 424 264 510 381 537 562 563 298 580 174 626 -100 666Z"/>
        {Array.from({length:90},(_,i)=><use key={i} href="#fir" transform={'translate('+(i*5.2)+' '+(395+i*1.98+Math.sin(i/23)*17)+') scale('+(1-i/96)*(.42+wave(i+side*7)*2.6)+')'}/>)}
        <path d="M-100 440 0 504 146 570 449 664 624 739 850 820H-100Z"/>
      </g>
    </g>)}
    <g className="flight"><Falcon/></g>
    <rect width="1440" height="820" fill="url(#shade)"/>
  </svg>;
}

export function Launch({finish}:{finish:(visible:boolean)=>void}) {
  const [leaving,setLeaving]=useState(false);
  useEffect(()=>{
    const skip=(e:KeyboardEvent)=>{
      if(['Escape','Enter',' '].includes(e.key)) { e.preventDefault(); setLeaving(true); }
    };
    window.addEventListener('keydown',skip);
    const timer=window.setTimeout(()=>setLeaving(true),3850);
    return ()=>{clearTimeout(timer);window.removeEventListener('keydown',skip);};
  },[]);
  useEffect(()=>{
    if(!leaving)return;
    const timer=window.setTimeout(()=>finish(false),260);
    return ()=>clearTimeout(timer);
  },[leaving,finish]);
  return <main className={leaving?'launch leaving':'launch'} aria-label="Заставка Kestrel">
    <Panorama/>
    <div className="launch-title">Kestrel</div>
    <button onClick={()=>setLeaving(true)}>Пропустить <SkipForward size={14}/></button>
  </main>;
}
