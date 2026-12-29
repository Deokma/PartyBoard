/** Shared PartyBoard player colors, independent of individual game renderers. */
export const palette=[['red','#b83a3d','colorRed'],['blue','#2879ad','colorBlue'],['green','#45834c','colorGreen'],['yellow','#e6af36','colorYellow'],['purple','#875d9c','colorPurple'],['orange','#e57b22','colorOrange'],['pink','#d35c96','colorPink'],['cyan','#29bbc9','colorCyan'],['teal','#126562','colorTeal']] as const;
export const hex=(c:string)=>palette.find(p=>p[0]===c||p[1]===c)?.[1]||(/^#[0-9a-f]{6}$/i.test(c)?c:'#97683c');
