/* HS Matchplay: validated, non-destructive file backups. */
(function (root) {
  "use strict";
  const G=typeof module!=="undefined"?require("./logic.js"):root.Golf;
  const safeId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
  const finiteInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const dateOk=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
  const textOk=(v,max=150)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
  function validateMatch(m,completed=false){
    if(!m||!safeId(m.id)||!dateOk(m.date)||!textOk(m.courseName)||!["1v1","2v2"].includes(m.mode)||![.75,1].includes(m.allowance))throw Error("Ungültige Rundendaten.");
    const n=m.mode==="2v2"?4:2;
    if(!Array.isArray(m.players)||m.players.length!==n||m.players.some(p=>!p||!textOk(p.name,35)||!finiteInt(p.hcp,-20,100)))throw Error("Ungültige Spieler oder Handicaps.");
    if(!Array.isArray(m.holes)||![9,18].includes(m.holes.length))throw Error("Ungültige Löcher.");
    const hlen=m.holes.length;
    if(m.holes.some(h=>!h||!finiteInt(h.no,1,18)||!finiteInt(h.par,3,6)||!finiteInt(h.si,1,18)||!finiteInt(h.rank,1,hlen))||new Set(m.holes.map(h=>h.rank)).size!==hlen||new Set(m.holes.map(h=>h.no)).size!==hlen)throw Error("Ungültige Lochvorgaben.");
    if(!Array.isArray(m.rows)||m.rows.length!==hlen||m.rows.some(r=>!r||!Array.isArray(r.scores)||r.scores.length!==n||r.scores.some(v=>v!==null&&v!=="X"&&!finiteInt(v,1,99))||![null,"A","B","T"].includes(r.override)||typeof r.confirmed!=="boolean"))throw Error("Ungültige Resultate.");
    const clean={id:m.id,date:m.date,mode:m.mode,courseName:m.courseName,allowance:m.allowance,players:m.players.map(p=>({name:p.name,hcp:p.hcp})),diffs:G.differential(m.players.map(p=>p.hcp),m.allowance),holes:m.holes.map(h=>({no:h.no,par:h.par,si:h.si,rank:h.rank})),rows:m.rows.map(r=>({scores:r.scores.slice(),override:r.override,confirmed:r.confirmed})),current:finiteInt(m.current,0,hlen)?m.current:0};
    if(completed&&!G.matchState(clean).end)throw Error("Eine gespeicherte Runde ist nicht abgeschlossen.");
    return clean;
  }
  function validateCourse(c){
    if(!c||!safeId(c.id)||!textOk(c.name))throw Error("Ungültiger Golfplatz.");
    return {...G.validateCourse(c),id:c.id,demo:c.id==="demo"};
  }
  function makeBackup(store){
    return {format:"HS-MATCHPLAY-BACKUP",version:1,created:new Date().toISOString(),courses:store.courses.map(validateCourse),rounds:store.history.map(m=>validateMatch(m,true)),active:store.match?validateMatch(store.match):null};
  }
  function parseBackup(data){
    if(!data||data.format!=="HS-MATCHPLAY-BACKUP"||data.version!==1||!Array.isArray(data.courses)||!Array.isArray(data.rounds)||data.courses.length>1000||data.rounds.length>10000)throw Error("Keine gültige HS-Matchplay-Sicherung.");
    return {courses:data.courses.map(validateCourse),rounds:data.rounds.map(m=>validateMatch(m,true)),active:data.active?validateMatch(data.active):null};
  }
  function mergeRounds(store,rounds){
    const clean=rounds.map(m=>validateMatch(m,true));let added=0;
    const ids=new Set(store.history.map(m=>m.id));
    for(const m of clean){if(!ids.has(m.id)){store.history.push(m);ids.add(m.id);added++;}}
    store.history.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));return added;
  }
  function mergeBackup(store,parsed){
    let addedCourses=0;
    const ids=new Set(store.courses.map(c=>c.id));
    for(const c of parsed.courses){if(!ids.has(c.id)){store.courses.push(c);ids.add(c.id);addedCourses++;}}
    const activeRestored=!store.match&&parsed.active&&!store.history.some(m=>m.id===parsed.active.id);
    const addedRounds=mergeRounds(store,parsed.rounds);
    if(activeRestored&&!store.history.some(m=>m.id===parsed.active.id))store.match=parsed.active;
    return {addedCourses,addedRounds,activeRestored:!!(activeRestored&&store.match?.id===parsed.active.id)};
  }
  const api={validateMatch,makeBackup,parseBackup,mergeBackup,mergeRounds};
  if(typeof module!=="undefined")module.exports=api;else root.MatchBackup=api;
})(typeof globalThis!=="undefined"?globalThis:this);
