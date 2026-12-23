(function (root) {
"use strict";
function differential(hcps, allowance) {
  const low = Math.min(...hcps);
  return hcps.map(h => Math.round((h-low)*allowance));
}
function strokeCount(hcp,rank,total) {
  return Math.floor(hcp/total)+(rank<=hcp%total?1:0);
}
function teamIndexes(mode) { return mode==="2v2"?[[0,1],[2,3]]:[[0],[1]]; }
function selectedHoles(course,range) {
  const holes = range==="front"?course.holes.slice(0,9):range==="back"?course.holes.slice(9):course.holes.slice();
  const ranks=holes.map(h=>h.si).sort((a,b)=>a-b);
  return holes.map(h=>({...h,rank:ranks.indexOf(h.si)+1}));
}
function netScore(entry, strokes) {return typeof entry==="number" && Number.isInteger(entry)&&entry>0 ? entry-strokes : null;}
function holeResult(match,i) {
  const row=match.rows[i], hole=match.holes[i], teams=teamIndexes(match.mode);
  const nets=row.scores.map((s,p)=>netScore(s,strokeCount(match.diffs[p],hole.rank,match.holes.length)));
  const best=teams.map(t=>{const valid=t.map(p=>nets[p]).filter(n=>n!==null);return valid.length?Math.min(...valid):null;});
  if(row.override!==null) return {winner:row.override,nets,best,manual:true};
  if(row.scores.some(s=>s===null))return {winner:null,nets,best};
  let winner = best[0]===null&&best[1]===null?null:best[0]===null?"B":best[1]===null?"A":best[0]<best[1]?"A":best[0]>best[1]?"B":"T";
  return {winner,nets,best};
}
function matchState(match) {
  let played=0,a=0,b=0,t=0,lead=0,end=false,endIndex=-1,results=[];
  for(let i=0;i<match.holes.length;i++){
    if(!match.rows[i].confirmed)break;
    const r=holeResult(match,i).winner;if(r===null)break;
    played++; if(r==="A")a++; else if(r==="B")b++; else t++;
    lead=a-b;results.push({winner:r,lead});
    if(Math.abs(lead)>match.holes.length-played || played===match.holes.length) {end=true;endIndex=i;break;}
  }
  const rem=match.holes.length-played;
  return {played,a,b,t,lead,end,endIndex,remaining:rem,results,dormie:!end&&Math.abs(lead)>0&&Math.abs(lead)===rem};
}
function statusText(state){
  if(state.end) return state.lead===0?"All Square":state.remaining>0?Math.abs(state.lead)+" & "+state.remaining:Math.abs(state.lead)+" UP";
  return state.lead===0?"All Square":Math.abs(state.lead)+" UP";
}
function validateCourse(raw){
  if(!raw||typeof raw.name!=="string"||!raw.name.trim())throw Error("Bitte einen Golfplatznamen eingeben.");
  if(!Array.isArray(raw.holes)||![9,18].includes(raw.holes.length))throw Error("Der Golfplatz benötigt 9 oder 18 Löcher.");
  const holes=raw.holes.map((h,i)=>({no:Number(h.no??h.loch??h.hole??i+1),par:Number(h.par),si:Number(h.si??h.index??h.hcp??h.strokeIndex)})).sort((a,b)=>a.no-b.no);
  for(let i=0;i<holes.length;i++){
    const h=holes[i];
    if(h.no!==i+1)throw Error("Die Lochnummern müssen von 1 bis "+holes.length+" reichen.");
    if(!Number.isInteger(h.par)||h.par<3||h.par>6) throw Error("Ungültiges Par bei Loch "+h.no+" (3 bis 6).");
    if(!Number.isInteger(h.si)||h.si<1||h.si>holes.length)throw Error("Ungültiger Index bei Loch "+h.no+".");
  }
  if(new Set(holes.map(h=>h.si)).size!==holes.length)throw Error("Jeder Lochindex muss genau einmal vorkommen.");
  return {name:raw.name.trim(),holes};
}
function splitCSV(line,delim){
  let fields=[],field="",quoted=false;
  for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===delim&&!quoted){fields.push(field.trim());field="";}else field+=c;}
  fields.push(field.trim());return fields;
}
function parseCourse(text,filename="Golfplatz"){
  text=text.replace(/^\uFEFF/,"").trim(); if(!text)throw Error("Die Datei ist leer.");
  if(text.startsWith("{")) {return validateCourse(JSON.parse(text));}
  const lines=text.split(/\r?\n/).filter(x=>x.trim());
  const delim=[";","\t",","].sort((a,b)=>lines[0].split(b).length-lines[0].split(a).length)[0];
  let table=lines.map(l=>splitCSV(l,delim));
  const norm=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
  const head=table[0].map(norm);
  const aliases=[["loch","hole","no","nummer","lochnummer","holenumber"],["par"],["si","index","hcp","handicap","strokeindex","lochindex","vorgabe","handicapindex","strokes","stroke"]];
  const cols=aliases.map(xs=>head.findIndex(h=>xs.includes(h)));
  let name=filename.replace(/\.(csv|tsv|txt|json)$/i,"").replace(/_/g," ").trim();
  if(cols.every(c=>c>=0)){
    const nameCol=head.findIndex(x=>["golfplatz","platz","course","name","golfcourse"].includes(x));
    if(nameCol>=0&&table[1]?.[nameCol])name=table[1][nameCol];table=table.slice(1);
    return validateCourse({name,holes:table.map(r=>({no:r[cols[0]],par:r[cols[1]],si:r[cols[2]]}))});
  }
  if(table.length===3 && table[0].length>=10 && aliases[0].includes(norm(table[0][0]))&&norm(table[1][0])==="par"&&aliases[2].includes(norm(table[2][0]))) return validateCourse({name,holes:table[0].slice(1).map((no,i)=>({no,par:table[1][i+1],si:table[2][i+1]}))});
  if(table.every(row=>row.length>=3&&row.slice(0,3).every(v=>/^\d+$/.test(v)))) return validateCourse({name,holes:table.map(r=>({no:r[0],par:r[1],si:r[2]}))});
  throw Error("Dateiformat nicht erkannt. Verwende die Spalten Loch, Par und Index (CSV oder TSV).");
}
const api={differential,strokeCount,teamIndexes,selectedHoles,netScore,holeResult,matchState,statusText,validateCourse,parseCourse};
if(typeof module!=="undefined")module.exports=api;else root.Golf=api;
})(typeof globalThis!=="undefined"?globalThis:this);
