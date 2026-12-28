import {memo} from 'react';

/** A small atlas shared by all hexes. One geometry per motif, reused via SVG <use>. */
export const IslandArt=memo(function IslandArt({uid}:{uid:string}) {
  const ref=(key:string)=>'#'+uid+key;
  return <defs>
    <radialGradient id={uid+'water'} cx=".48" cy=".45" r=".59">
      <stop stopColor="#52d9c3"/><stop offset=".58" stopColor="#249faa"/><stop offset="1" stopColor="#166588"/>
    </radialGradient>
    <linearGradient id={uid+'coin'} x2=".2" y2="1">
      <stop stopColor="#fffef0"/><stop offset="1" stopColor="#fce2ac"/>
    </linearGradient>
    <pattern id={uid+'waves'} width="202" height="135" patternUnits="userSpaceOnUse">
      <path d="M7 39q6-3 13-1t18-1m-21 7 11 0M82 15l12-1m-6 3h7M140 47q7-3 15 0t15-1m-22 5h11M45 95l12-2m24-15h14m-9 3h12m40 24q8-1 16 0M13 118h10m156-44 13-1"
        fill="none" stroke="#dcfff4" strokeOpacity=".37" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M34 10l23-1 11 3-24 2zm62 89q13-5 27-1l-9 2zm43-78 11 2 4-5zm17 53 7 2-17 1zM10 80l11 1-3 2-13-1zM58 127l11-3 5 3Z" fill="#befdf2" opacity=".14"/>
      <path d="M59 60q11-3 23 0l-7 2zm47-23 23 1-11 3zm65 78 23 5-12 1z" fill="#026a88" opacity=".19"/>
    </pattern>
    <g id={uid+'boat'} strokeLinejoin="round">
      <path d="M-32 19q17-7 32-1l35-5-7 5-13 3-27 4z" fill="#0c4d69" opacity=".44"/>
      <path d="M-26 15 29 11l-11 9-30 2-12-3Z" fill="#6a382f"/>
      <path d="M-29 12 23 10l8-4-4 9-38 4-15-2Z" fill="#c75536"/>
      <path d="M-29 12q28 4 60-6M-29 17l-15-2m21 6h-9m42 3 19-4" stroke="#fef8d5" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <path d="M-1 13v-49M-19 9v-29" stroke="#623f33" strokeWidth="2.3"/>
      <path d="M0-34q-6 2-16-3l4 4-9 3q11 4 21-1" fill="#f35a32"/>
      <path d="M-3-29Q-24-21-19 8l17 1M-20-17Q-28-14-31 6l10 2" fill="#fff5ce"/>
      <path d="M-3-28Q-12-9-5 8l-14-1Q-19-11-3-28" fill="#f5d399"/>
      <path d="M2-27q5 14 25 31L3 8Q9-6 2-27" fill="#fffbea"/>
      <path d="M2-26 27 4l-10 1Z" fill="#f9bf81"/>
      <path d="M-17 2 0 3M5 3l18-3" stroke="#dc693e" strokeWidth="2.4" fill="none"/>
      <path d="M24 19q10-2 14-9m-19 12 12-2" stroke="#eaffef" strokeWidth="1.7" fill="none" strokeLinecap="round"/>
    </g>
    <g id={uid+'gulls'} fill="none" stroke="#fffbea" strokeLinecap="round" strokeWidth="1.7">
      <path d="M-11 0q5-2 10 2 2-7 10-7m1 19q4-1 6 2 2-5 7-5m-45 2q4-1 6 2 2-5 6-5"/>
    </g>
    <g id={uid+'rose'} fill="#fff5d4">
      <circle r="28" fill="none" stroke="#fff5d4" strokeWidth="1"/>
      <circle r="25" fill="none" stroke="#fff5d4" strokeWidth="2" strokeDasharray="1 5.545"/>
      {[0,90,180,270].map(a=><g key={a} transform={'rotate('+a+')'}>
        <path d="M0-35 7-6 0 0Z" opacity=".45"/><path d="M0-35-7-6 0 0Z"/>
        <path d="M7-5 19-19 5-7 0 0Z" opacity=".75"/>
      </g>)}
      <circle r="4" fill="#21678a" stroke="#fff5d4" strokeWidth="1.6"/>
    </g>
    <g id={uid+'pine'} strokeLinejoin="round">
      <ellipse cx="4" cy="0" rx="11" ry="3" fill="#114632" opacity=".42"/>
      <path d="M-2 0v-13h4V1Z" fill="#7f5030"/>
      <path d="M0-35-10-17h4l-7 9 10 3L0-4l13-4-7-9h4Z" fill="#195347"/>
      <path d="M0-35-10-17l6-1-8 9 10-2z" fill="#68ac53"/>
      <path d="M0-35-6-21 0-23-8-13 1-16 5-14Z" fill="#368350"/>
      <path d="M0-35-6-21-1-26-1-18 2-26Z" fill="#a5cb62"/>
    </g>
    <g id={uid+'olive'}>
      <ellipse cx="4" rx="12" ry="4" fill="#294429" opacity=".35"/>
      <path d="M-1 0v-15H2V0Z" fill="#6f502b"/>
      <path d="m-2-4-7-4-2-8 3-6 10-4 7 5 2 9-4 6Z" fill="#307545"/>
      <path d="m-10-10-3-8 5-7 10-3 5 5-4 11-7 4Z" fill="#6eac3c"/>
      <path d="m-11-17 4-8 8-1-3 7Z" fill="#b9d951"/>
    </g>
    <g id={uid+'sheep'}>
      <ellipse cy="4" rx="14" ry="4" fill="#45673c" opacity=".42"/>
      <path d="M-8-5v7m5-7v9m9-9v7" stroke="#3b3632" strokeWidth="3" strokeLinecap="round"/>
      <path d="M-11-3q-7-4-1-9-2-6 5-6 4-7 10-2 8-1 8 6 5 8-3 10-7 5-12 2-4 1-7-1" fill="#e1cf9f"/>
      <path d="M-11-6q-7-4-1-8-1-4 5-4 4-7 10-2 8-1 7 6 0 6-7 6-8 5-14 2" fill="#fffdec"/>
      <path d="m5-13 3-3 6 3 1 7-4 4-5-2-2-6-5-2 2-3Z" fill="#4a3e34"/>
      <circle cx="11" cy="-10" r="1.2" fill="#fff"/>
    </g>
    <g id={uid+'wood-scene'}>
      <path d="M-40 12q5-21 34-22T39 14L3 20Z" fill="#2b844c"/>
      <use href={ref('pine')} transform="translate(-13 0) scale(.8)"/>
      <use href={ref('pine')} transform="translate(7 5) scale(1.13)"/>
      <use href={ref('olive')} transform="translate(22 3) scale(.73)"/>
      <use href={ref('pine')} transform="translate(-28 13) scale(.9)"/>
      <use href={ref('pine')} transform="translate(25 17) scale(.98)"/>
      <use href={ref('olive')} transform="translate(-10 13) scale(.86)"/>
      <use href={ref('pine')} transform="translate(5 20) scale(.65)"/>
    </g>
    <g id={uid+'wool-scene'}>
      <path d="M-40 0Q-25-24-6-10 20-30 40 4L-6 18Z" fill="#85b745"/>
      <path d="M-36 11Q-14-11 4 0 31 16 38-1L32 16H-32Z" fill="#70a345"/>
      <path d="M-31-7l30 7 28-6m-57-5v8m9-6v8m11-6v7m31-9v7m6-8v7" stroke="#925633" strokeWidth="2" strokeLinecap="round" fill="none"/>
      <use href={ref('olive')} transform="translate(-22 -6) scale(.69)"/>
      <use href={ref('sheep')} transform="translate(8 3) scale(.89)"/>
      <use href={ref('sheep')} transform="translate(-15 13)"/>
      <use href={ref('sheep')} transform="translate(24 15) scale(-.63 .63)"/>
    </g>
    <g id={uid+'grain-scene'}>
      <path d="M-37 4 5-10l34 13-15 18-51-3Z" fill="#c88023"/>
      <path d="M-37 3 3-8l35 10-15 13-49-2Z" fill="#ffde67"/>
      <path d="m-31 7 34-10m-29 15 34-11m-21 15L19 5M3 16l24-7" stroke="#cc8a20" strokeWidth="2.3"/>
      <ellipse cx="11" cy="7" rx="19" ry="4" fill="#93531e" opacity=".46"/>
      <path d="M-3 8 1-16h13L19 8l-11 4Z" fill="#fff2cd"/>
      <path d="m8 12 1-27h5L19 8Z" fill="#cda071"/>
      <path d="M-3-15 7-25 18-15l-9 4Z" fill="#ce4729"/>
      <path d="m7-25 11 10-9 4Z" fill="#8f3827"/>
      <path d="M2 9V3q2-4 4 0v7m6-11v-4h2v5" fill="#674336"/>
      <g transform="translate(1 -12) rotate(24)">
        {[0,90,180,270].map(a=><path key={a} transform={'rotate('+a+')'} d="M0 0v-20h-5l1 14h4Z" fill="#fff9cd" stroke="#845634" strokeWidth="1.3"/>)}
        <circle r="3" fill="#693e28"/>
      </g>
      <path d="m-27 16-2-13m6 11 1-14m2 14 4-10M25 14l2-13m1 12 4-8" stroke="#fff3a7" strokeWidth="3.3" strokeLinecap="round"/>
    </g>
    <g id={uid+'clay-scene'} strokeLinejoin="round">
      <path d="M-35 14-31-9-20-13-16-21 4-22 13-4 23-10 32-2 35 14Z" fill="#b95136"/>
      <path d="M-35 14-31-9-19-4-23 9Z" fill="#eb8850"/>
      <path d="M-16-21 0-18-1-9-7 1-16 4Z" fill="#e97843"/>
      <path d="M-31-9-20-15-10-10-17-5Zm14-12 13-5 11 5-7 4Z" fill="#ffb569"/>
      <path d="M-30-2-21 2m4-15L0-9m-25 15 3 2M0-3l10-4" fill="none" stroke="#8f3c2a" strokeWidth="2.1"/>
      <path d="M-10 1q14-6 24 1l14-4v18H-11Z" fill="#8d422e"/>
      {[[1,4],[12,4],[23,4],[-5,12],[6,12],[17,12]].map(([x,y])=><g key={x} transform={'translate('+x+' '+y+')'}>
        <path d="M-6 4v-7H6v7Z" fill="#d35331" stroke="#813527"/>
        <path d="M-6-3-2-6H9L6-3Z" fill="#ffba7d"/>
        <path d="M6-3 9-6v7L6 4Z" fill="#963425"/>
      </g>)}
    </g>
    <g id={uid+'ore-scene'}>
      <path d="M-38 10-21-15-12-10 0-33 13-14 20-20 41 13 3 20Z" fill="#425872"/>
      <path d="M-38 10-21-15-23 4-12-10-11 3 0-33 2-13-4 15Z" fill="#9baac0"/>
      <path d="M0-33 8-7 2-10 7 9 19-20 16 4 26 12 7 11Z" fill="#70889e"/>
      <path d="M0-33-10-15-3-18 2-13 6-21 12-14ZM-21-15-29-3-22-9-16-7Zm41-5-6 12 5-3 7 2Z" fill="#fff9e8"/>
      <path d="M-22 17-28 9-21 3-8 9-11 17Z" fill="#6d849b"/>
      <path d="M-28 9-21 3-8 9-20 11Z" fill="#c7d7de"/>
      <path d="M14 15 18 2 29-1 35 12l-8 6Z" fill="#566d86"/>
      <path d="M18 2 29-1 24 10 14 15Z" fill="#a9c4cb"/>
    </g>
    <g id={uid+'lagoon-scene'}>
      <path d="M-40 1Q-22-30 7-27T37 2Q25 37-3 31T-40 1Z" fill="#f7d690"/>
      <path d="M-38 0Q-21-27 8-21T34 6Q24 31-4 27T-38 0Z" fill="#26b6b5"/>
      <ellipse cy="4" rx="27" ry="17" fill="#148999"/>
      <use href={ref('boat')} transform="translate(0 1) scale(.84)"/>
    </g>
  </defs>
});
