"use strict";
const G=window.Golf;
const $=s=>document.querySelector(s);
const app=$("#app"),dialog=$("#course-dialog");
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const demo={id:"demo",name:"Demo-Golfplatz (18 Loch)",demo:true,holes:[4,4,3,5,4,3,4,5,4,4,3,5,4,4,3,5,4,4].map((par,i)=>({no:i+1,par,si:[7,3,15,1,11,17,5,9,13,8,16,2,12,4,18,6,10,14][i]}))};
const defaults={courses:[demo],setup:{mode:"1v1",courseId:"demo",range:"all",allowance:1,names:["Harry","Spieler 2","Spieler 3","Spieler 4"],hcps:["","","",""]},match:null,history:[]};
let store;
try{store=JSON.parse(localStorage.getItem("hs-matchplay-v1"))||structuredClone(defaults);}catch{store=structuredClone(defaults);}
if(!store.courses||!store.setup||!Array.isArray(store.history))store=structuredClone(defaults);
let tab="match",showCard=false,historyView=null,backupView=false,toastTimeout,editor=null;
function save(){try{localStorage.setItem("hs-matchplay-v1",JSON.stringify(store));}catch{toast("Speichern im Browser nicht möglich.");}}
function toast(msg){const e=$("#toast");e.textContent=msg;e.classList.add("show");clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>e.classList.remove("show"),3300);}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function go(t){tab=t;showCard=false;historyView=null;backupView=false;render();window.scrollTo(0,0);}
function button(action,label,cls="secondary",extra=""){return '<button type="button" class="button '+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';}
function render(){document.body.classList.toggle("playing",tab==="match"&&!!store.match);document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));if(tab==="match"){store.match?renderMatch():renderSetup();} else if(tab==="courses")renderCourses(); else renderHistory();}
function courseOfSetup(){return store.courses.find(c=>c.id===store.setup.courseId)||store.courses[0]||demo;}
function allowanceLabel(v){return Number(v)===.75?"3/4 · 75 %":"1/1 · 100 %";}
function matchMode(mode){return mode==="2v2"?"Vierball · 2 gegen 2":"Einzel · 1 gegen 1";}
function teamName(m,team){return G.teamIndexes(m.mode)[team].map(i=>m.players[i].name).join(" & ");}
function renderSetup(){
 const s=store.setup,c=courseOfSetup(),holes=G.selectedHoles(c,s.range),teams=G.teamIndexes(s.mode);
 app.innerHTML=`<section class="welcome"><div><h1>Neues Match</h1><p>Spielmodus, Golfplatz und Playing HCP auswählen.</p></div><span class="graphic" aria-hidden="true"><i></i></span></section>
 <div class="setup-grid"><div class="column">
 <section class="card"><div class="card-title"><h2>Spielform</h2></div><div class="segmented">
 <button data-action="mode" data-value="1v1" class="${s.mode==="1v1"?"selected":""}">1 gegen 1<small>Einzel</small></button>
 <button data-action="mode" data-value="2v2" class="${s.mode==="2v2"?"selected":""}">2 gegen 2<small>Vierball</small></button></div>
 ${s.mode==="2v2"?'<p class="fineprint">Das bessere Nettoresultat jedes Teams zählt pro Loch.</p>':""}
 <div class="field"><label>Vorgabe</label><div class="segmented"><button data-action="allowance" data-value="0.75" class="${s.allowance===.75?"selected":""}">3/4 <small>75 %</small></button><button data-action="allowance" data-value="1" class="${s.allowance===1?"selected":""}">1/1 <small>100 %</small></button></div>
 <p class="fineprint">Die Differenz zum tiefsten Playing HCP wird mit der gewählten Vorgabe multipliziert und gerundet.</p></div></section>
 <section class="card"><div class="card-title"><h2>Golfplatz</h2>${button("courses","Golfplätze verwalten","ghost small")}</div><label for="course-select">Platz auswählen</label><select id="course-select" data-setup="courseId">${store.courses.map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select>
 ${c.holes.length===18?`<div class="field"><label for="range-select">Runde</label><select id="range-select" data-setup="range"><option value="all" ${s.range==="all"?"selected":""}>18 Löcher</option><option value="front" ${s.range==="front"?"selected":""}>9 Löcher · Front 9</option><option value="back" ${s.range==="back"?"selected":""}>9 Löcher · Back 9</option></select></div>`:""}
 <div class="course-meta"><span class="tag">${holes.length} Löcher</span><span class="tag">Par ${holes.reduce((v,h)=>v+h.par,0)}</span>${c.demo?'<span class="tag">Beispieldaten</span>':""}</div>
 ${holes.length===9?'<p class="fineprint">Playing HCP für 9 Löcher eingeben. Bei einem 18-Loch-Platz werden die Indizes der gespielten Löcher für die Verteilung auf 1–9 umsortiert.</p>':""}
 <div class="actions">${button("import","Datei laden","outline small")} ${button("new-course","Platz erfassen","outline small")}</div></section>
 </div><div class="column"><section class="card"><div class="card-title"><h2>Spieler &amp; Playing HCP</h2></div>
 ${teams.map((indices,t)=>`<div class="team-block ${t?"team-b":""}"><div class="team-caption"><span>${t?"Team B":"Team A"}</span><span>${s.mode==="2v2"?"2 Spieler":"1 Spieler"}</span></div>${indices.map(i=>`<div class="player-fields"><div><label for="name-${i}">Name</label><input id="name-${i}" data-name="${i}" maxlength="35" value="${esc(s.names[i])}" placeholder="Spieler ${i+1}" autocomplete="off"></div><div><label for="hcp-${i}">Playing HCP</label><input id="hcp-${i}" data-hcp="${i}" type="number" step="1" min="-20" max="100" inputmode="decimal" placeholder="0" required value="${esc(s.hcps[i])}"></div></div>`).join("")}</div>`).join("")}
 <p class="hcp-hint">Plus-Handicap als negative Zahl eingeben (z. B. +2 als −2). Ganze Zahlen verwenden.</p><div id="hcp-preview"></div></section>
 <section class="card"><h2>Runde starten</h2><div id="setup-error" class="error" role="alert"></div><div class="actions">${button("start","Match starten","full")}</div></section></div></div>`;
 updateHcpPreview();
}
function enteredHcps(){const s=store.setup,n=s.mode==="2v2"?4:2;return s.hcps.slice(0,n).map(x=>x===""?NaN:Number(x));}
function updateHcpPreview(){let e=$("#hcp-preview");if(!e)return;const hcps=enteredHcps(),s=store.setup;if(hcps.some(h=>!Number.isInteger(h)||h< -20||h>100)){e.innerHTML="";return;}const ds=G.differential(hcps,s.allowance);e.innerHTML='<div class="notice"><b>Erhaltene Vorgabeschläge</b><br>'+ds.map((n,i)=>esc(s.names[i]||"Spieler "+(i+1))+": <b>"+n+"</b>").join(" · ")+'</div>';}
function startMatch(){const s=store.setup,c=courseOfSetup(),n=s.mode==="2v2"?4:2,hcps=enteredHcps(),names=s.names.slice(0,n).map(x=>x.trim());let error=$("#setup-error");if(names.some(x=>!x)){error.textContent="Bitte alle Spielernamen eingeben.";return;}if(hcps.some(x=>!Number.isInteger(x)||x<-20||x>100)){error.textContent="Bitte für alle Spieler ein gültiges Playing HCP eingeben.";return;}const holes=G.selectedHoles(c,s.range);store.match={id:uid(),date:new Date().toISOString(),mode:s.mode,courseName:c.name,allowance:s.allowance,players:names.map((name,i)=>({name,hcp:hcps[i]})),diffs:G.differential(hcps,s.allowance),holes,rows:holes.map(()=>({scores:Array(n).fill(null),override:null,confirmed:false})),current:0};save();showCard=false;render();window.scrollTo(0,0);}
function renderCourses(){
 app.innerHTML=`<div class="section-heading"><div><h1>Golfplätze</h1><p>Deine gespeicherten Scorekarten.</p></div><div class="actions" style="margin:0">${button("import","Datei laden","outline")}${button("new-course","Platz erfassen")}</div></div>
 <div class="course-list">${store.courses.map(c=>`<article class="list-card"><div class="list-main"><div class="course-symbol">${c.holes.length}</div><div><h2>${esc(c.name)}</h2><p>${c.holes.length} Löcher · Par ${c.holes.reduce((a,h)=>a+h.par,0)}${c.demo?" · Beispielplatz":""}</p></div></div><div class="actions">${button("use-course","Auswählen","secondary small",'data-id="'+esc(c.id)+'"')}${button("edit-course","Ansehen / Bearbeiten","ghost small",'data-id="'+esc(c.id)+'"')}${!c.demo?button("delete-course","Löschen","ghost small",'data-id="'+esc(c.id)+'"'):""}</div></article>`).join("")}</div>
 <div class="notice"><b>Golfplatz laden</b><br>CSV- oder TSV-Datei mit den Spalten Loch, Par und Index importieren. Du kannst auch eine Golfplatz-Datei im JSON-Format laden. Scorekarten können alternativ manuell erfasst werden.<div class="actions">${button("template","CSV-Vorlage","outline small")}</div></div>`;
}
function openEditor(course=null){
 editor=course?{id:course.id,name:course.name,holes:course.holes.map(h=>({...h})),demo:course.demo}:{id:null,name:"",holes:Array.from({length:18},(_,i)=>({no:i+1,par:4,si:i+1}))};
 renderEditor();dialog.showModal();
}
function renderEditor(){
 dialog.innerHTML=`<form class="modal-inner" id="course-form"><div class="modal-head"><h2>${editor.demo?"Beispielplatz ansehen":editor.id?"Golfplatz bearbeiten":"Golfplatz erfassen"}</h2><button class="close" type="button" data-action="close-editor" aria-label="Schliessen">×</button></div><label for="edit-name">Golfplatz / Abschlag</label><input id="edit-name" data-edit-name maxlength="100" value="${esc(editor.name)}" placeholder="z. B. Golfclub Bern – Gelb" required>
 <div class="field"><label for="edit-len">Anzahl Löcher</label><select id="edit-len"><option value="18" ${editor.holes.length===18?"selected":""}>18 Löcher</option><option value="9" ${editor.holes.length===9?"selected":""}>9 Löcher</option></select></div>
 <div class="course-editor-grid">${editor.holes.map((h,i)=>`<div class="hole-edit"><strong>${h.no}</strong><div><label for="par-${i}">Par</label><input id="par-${i}" type="number" min="3" max="6" step="1" data-edit="par" data-index="${i}" value="${h.par}" required></div><div><label for="si-${i}">Index</label><input id="si-${i}" type="number" min="1" max="${editor.holes.length}" step="1" data-edit="si" data-index="${i}" value="${h.si}" required></div></div>`).join("")}</div><div id="course-error" class="error" role="alert"></div>
 <div class="modal-footer">${button("close-editor","Abbrechen","outline")}<button class="button full" type="submit">${editor.demo?"Als eigenen Platz speichern":"Golfplatz speichern"}</button></div></form>`;
}
function persistCourse(c,id=null){const obj={...c,id:id||uid()};const index=store.courses.findIndex(x=>x.id===obj.id);if(index>=0)store.courses[index]=obj;else store.courses.push(obj);store.setup.courseId=obj.id;store.setup.range="all";save();return obj;}
function importCourse(){const input=document.createElement("input");input.type="file";input.accept=".csv,.tsv,.txt,.json,text/csv,text/plain,application/json";input.onchange=async()=>{const f=input.files[0];if(!f)return;try{const c=G.parseCourse(await f.text(),f.name);persistCourse(c);render();toast(c.name+" wurde geladen.");}catch(e){alert("Golfplatz konnte nicht geladen werden: "+e.message);}};input.click();}
function download(name,data,type="text/csv;charset=utf-8"){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function courseTemplate(){download("Golfplatz_Vorlage.csv","\uFEFFLoch;Par;Index\n"+demo.holes.map(h=>[h.no,h.par,h.si].join(";")).join("\n"));}
function stateLabel(m,s){if(s.end)return s.lead===0?"Match geteilt":teamName(m,s.lead>0?0:1)+" gewinnt";if(s.lead===0)return "Gleichstand";return teamName(m,s.lead>0?0:1)+" führt";}
function scoreBoard(m,s){return `<section class="scoreboard"><div class="scoreboard-top"><strong>${esc(m.courseName)}</strong><span>${m.mode==="2v2"?"Vierball":"Einzel"} · ${Number(m.allowance)===.75?"3/4":"1/1"}</span></div><div class="scoreboard-main"><div class="scoreboard-team">TEAM A<b>${esc(teamName(m,0))}</b><strong>${s.a}</strong><span>gewonnen</span></div><div class="scoreboard-center"><strong>${G.statusText(s)}</strong><span>${esc(stateLabel(m,s))}${s.dormie?" · Dormie":""}</span></div><div class="scoreboard-team team-b">TEAM B<b>${esc(teamName(m,1))}</b><strong>${s.b}</strong><span>gewonnen</span></div></div><div class="progress-track"><div style="width:${100*s.played/m.holes.length}%"></div></div><div class="progress-label">${s.played} von ${m.holes.length} Löchern gespielt · ${s.t} geteilt</div></section>`;}
function renderMatch(){
 const m=store.match,s=G.matchState(m);
 if(showCard){app.innerHTML=scoreBoard(m,s)+`<div class="round-toolbar"><h2>Scorekarte</h2>${button("hide-card","Zur Runde","secondary small")}</div><section class="card">${scoreTable(m,s,true)}<div class="actions">${button("export","CSV exportieren","outline small")}</div></section>`;return;}
 if(s.end&&m.current>=s.played){
  app.innerHTML=scoreBoard(m,s)+`<section class="card" style="margin-top:15px"><div class="result-hero"><h2>${esc(stateLabel(m,s))}</h2><p>${G.statusText(s)} · Match beendet nach Loch ${m.holes[s.endIndex].no}</p></div><div class="play-actions">${button("show-card","Scorekarte","secondary")}${button("close-match","Match speichern","primary")}</div><div class="actions">${button("edit-last","Letztes Loch korrigieren","ghost small")}${button("export","CSV exportieren","ghost small")}</div></section>`;return;
 }
 const i=Math.max(0,Math.min(m.current,m.holes.length-1)),h=m.holes[i],r=m.rows[i],res=G.holeResult(m,i),teams=G.teamIndexes(m.mode);
 app.innerHTML=scoreBoard(m,s)+`<div class="round-toolbar"><h2>Runde spielen</h2>${button("show-card","Scorekarte","secondary small")}</div><div class="hole-nav" aria-label="Löcher">${m.holes.map((hole,j)=>{let w=j<s.played?s.results[j].winner:null;return `<button class="hole-btn ${w==="A"?"win-a":w==="B"?"win-b":w==="T"?"tie":""} ${j===i?"current":""}" data-action="hole" data-index="${j}" ${j>s.played||s.end&&j>=s.played?"disabled":""} aria-label="Loch ${hole.no}">${hole.no}</button>`;}).join("")}</div>
 <section class="card"><div class="holehead"><div><h1>Loch ${h.no}</h1><p>Par ${h.par} · Index ${h.si}</p></div><span class="tag" id="hole-status">${r.confirmed?"Gespeichert":"Brutto eingeben"}</span></div>
 <div class="score-columns">${teams.map((ix,t)=>`<div class="score-team ${t?"team-b":""}"><div class="team-caption"><b>TEAM ${t?"B":"A"}</b><span data-team-best="${t}">${res.best[t]===null?"":"Netto "+res.best[t]}</span></div>
 ${ix.map(p=>{let pl=m.players[p],st=G.strokeCount(m.diffs[p],h.rank,m.holes.length),score=r.scores[p];return `<div class="score-player"><div class="score-player-top"><div><strong>${esc(pl.name)}</strong><small>Playing HCP ${pl.hcp}</small></div><span class="stroke-chip ${st?"":"none"}">${st===0?"keine Vorgabe":st===1?"1 Schlag":"+"+st+" Schläge"}</span></div><div class="score-input"><button class="score-step" data-action="step" data-player="${p}" data-value="-1" aria-label="${esc(pl.name)}: einen Schlag weniger">−</button><input aria-label="${esc(pl.name)} Bruttoschläge" class="score-num" data-score="${p}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${score===null?"":esc(score)}" placeholder="–"><button class="score-step" data-action="step" data-player="${p}" data-value="1" aria-label="${esc(pl.name)}: einen Schlag mehr">+</button></div><div class="score-player-bottom"><div class="quick"><button data-action="par" data-player="${p}" class="${score===h.par?"selected":""}">Par</button><button data-action="pick" data-player="${p}" class="${score==="X"?"selected":""}" aria-label="Ball aufgenommen">X</button></div><div class="net">Netto <b data-net="${p}">${res.nets[p]===null?"–":res.nets[p]}</b></div></div></div>`;}).join("")}</div>`).join("")}</div>
 <div id="hole-result" class="result-strip ${res.winner==="A"?"win-a":res.winner==="B"?"win-b":""}"><span>Lochwertung</span><b>${res.winner==="A"?"Team A gewinnt":res.winner==="B"?"Team B gewinnt":res.winner==="T"?"Geteilt":r.scores.every(x=>x!==null)?"Bitte Loch direkt werten":"Schläge eingeben"}${res.manual?" (manuell)":""}</b></div>
 <details class="manual" ${r.override!==null?"open":""}><summary>Loch direkt werten / schenken</summary><div class="manual-buttons">${["A","T","B"].map(x=>button("override",x==="A"?"Team A":x==="B"?"Team B":"Geteilt",r.override===x?"":"outline",'data-value="'+x+'"')).join("")}${r.override!==null?button("override","Auto","ghost",'data-value="auto"'):""}</div></details>
 <div class="play-actions">${button("prev","Zurück","outline",i===0?"disabled":"")}${button("confirm",r.confirmed?"Loch aktualisieren":(i===m.holes.length-1?"Loch speichern":"Loch speichern & weiter"),"primary",res.winner===null?"disabled":"")}</div></section>
 <div class="match-foot">${button("reset-match","Match abbrechen","ghost")}${button("export","CSV exportieren","ghost")}</div>`;
 const current=app.querySelector(".hole-btn.current");if(current){const nav=current.parentElement;if(current.offsetLeft+current.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=current.offsetLeft-nav.offsetLeft-nav.clientWidth/2;}
}
function scoreTable(m,s,editable){
 return `<div class="table-wrap"><table class="scoretable"><thead><tr><th>Loch</th><th>Par</th><th>Index</th>${m.players.map(p=>`<th>${esc(p.name)}<br><small>Brutto / Netto</small></th>`).join("")}<th>Loch</th><th>Stand</th></tr></thead><tbody>${m.holes.map((h,i)=>{const row=m.rows[i],played=i<s.played,r=G.holeResult(m,i),w=played?r.winner:null,lead=played?s.results[i].lead:0;return `<tr class="${w==="A"?"win-a":w==="B"?"win-b":""}"><td>${editable&&i<=s.played&&(!s.end||i<s.played)?'<button class="edit-hole" data-action="hole" data-index="'+i+'">'+h.no+'</button>':h.no}</td><td>${h.par}</td><td>${h.si}</td>${m.players.map((p,j)=>`<td>${played?(row.scores[j]??"–")+" / "+(r.nets[j]??"–"):"–"}</td>`).join("")}<td>${w==="T"?"Geteilt":w==="A"?"Team A":w==="B"?"Team B":"–"}</td><td>${played?(lead===0?"AS":(lead>0?"A ":"B ")+Math.abs(lead)+" UP"):"–"}</td></tr>`;}).join("")}</tbody></table></div>`;
}
function exportMatch(m){const s=G.matchState(m);const csv=x=>'"'+String(x??"").replaceAll('"','""')+'"';const line=arr=>arr.map(csv).join(";");const rows=[line(["HS Matchplay",m.courseName,matchMode(m.mode),allowanceLabel(m.allowance)]),line(["Resultat",stateLabel(m,s),G.statusText(s)]),line(["Loch","Par","Index",...m.players.flatMap(p=>[p.name+" Brutto",p.name+" Netto"]),"Lochwertung","Stand"])];
 m.holes.forEach((h,i)=>{let r=G.holeResult(m,i),row=m.rows[i],played=i<s.played;rows.push(line([h.no,h.par,h.si,...m.players.flatMap((p,j)=>played?[row.scores[j]??"",r.nets[j]??""]:["",""]),played?r.winner:"",played?s.results[i].lead:""]));});download("Matchplay_"+m.date.slice(0,10)+".csv","\uFEFF"+rows.join("\r\n"));}
function renderHistory(){
 if(backupView){renderBackup();return;}
 if(historyView){const m=store.history.find(x=>x.id===historyView);if(m){const s=G.matchState(m);app.innerHTML=`<div class="round-toolbar"><h2>Gespeichertes Match</h2>${button("history-back","Verlauf","secondary small")}</div>`+scoreBoard(m,s)+`<section class="card" style="margin-top:14px">${scoreTable(m,s,false)}<div class="actions">${button("export-history","CSV exportieren","outline small",'data-id="'+m.id+'"')}</div></section>`;return;}}
 app.innerHTML=`<div class="section-heading"><div><h1>Verlauf</h1><p>Deine abgeschlossenen Matches.</p></div>${button("open-backup","Sicherung","secondary")}</div>${store.history.length?`<div class="history-list">${store.history.map(m=>{const s=G.matchState(m);return `<div class="list-card"><div class="list-main"><div class="course-symbol">${G.statusText(s)==="All Square"?"AS":Math.abs(s.lead)}</div><div><h2>${esc(stateLabel(m,s))} · ${G.statusText(s)}</h2><p>${esc(m.courseName)} · ${new Date(m.date).toLocaleDateString("de-CH")} · ${matchMode(m.mode)}</p></div></div><div class="actions">${button("open-history","Scorekarte","secondary small",'data-id="'+m.id+'"')}${button("delete-history","Löschen","ghost small",'data-id="'+m.id+'"')}</div></div>`;}).join("")}</div>`:`<div class="card empty"><h2>Noch keine Matches</h2><p>Beendete und gespeicherte Matches erscheinen hier.</p>${button("match","Zum Match")}</div>`}<p class="fineprint">Golfplätze und Matches werden lokal in diesem Browser gespeichert. Cloud-Sicherung und Sicherungsdatei findest du unter «Sicherung».</p>`;
}
function setScore(p,v){const m=store.match,row=m.rows[m.current];row.scores[p]=v;row.override=null;row.confirmed=false;save();}
function rerenderScoreInput(p){
 const m=store.match,i=m.current,r=m.rows[i],h=m.holes[i],result=G.holeResult(m,i),state=G.matchState(m);
 const board=app.querySelector(".scoreboard");if(board)board.outerHTML=scoreBoard(m,state);
 app.querySelectorAll("[data-team-best]").forEach(el=>{let v=result.best[Number(el.dataset.teamBest)];el.textContent=v===null?"":"Netto "+v;});
 app.querySelectorAll("[data-net]").forEach(el=>{el.textContent=result.nets[Number(el.dataset.net)]??"–";});
 const status=$("#hole-status");if(status)status.textContent="Brutto eingeben";
 const resultBox=$("#hole-result");resultBox.className="result-strip "+(result.winner==="A"?"win-a":result.winner==="B"?"win-b":"");
 resultBox.querySelector("b").textContent=result.winner==="A"?"Team A gewinnt":result.winner==="B"?"Team B gewinnt":result.winner==="T"?"Geteilt":r.scores.every(x=>x!==null)?"Bitte Loch direkt werten":"Schläge eingeben";
 app.querySelectorAll('[data-action="par"]').forEach(el=>el.classList.toggle("selected",r.scores[Number(el.dataset.player)]===h.par));
 app.querySelectorAll('[data-action="pick"]').forEach(el=>el.classList.toggle("selected",r.scores[Number(el.dataset.player)]==="X"));
 app.querySelectorAll('[data-action="override"]').forEach(el=>{if(el.dataset.value==="auto"){el.remove();}else el.className="button outline";});
 const next=app.querySelector('[data-action="confirm"]');next.disabled=result.winner===null;next.textContent=i===m.holes.length-1?"Loch speichern":"Loch speichern & weiter";
 app.querySelectorAll('.hole-btn').forEach(el=>{let j=Number(el.dataset.index),w=state.results[j]?.winner;el.classList.toggle("win-a",w==="A");el.classList.toggle("win-b",w==="B");el.classList.toggle("tie",w==="T");el.disabled=j>state.played;});
}
document.addEventListener("input",e=>{const t=e.target;if(t.hasAttribute("data-name")){store.setup.names[Number(t.dataset.name)]=t.value;save();updateHcpPreview();}
 else if(t.hasAttribute("data-hcp")){store.setup.hcps[Number(t.dataset.hcp)]=t.value;save();updateHcpPreview();}
 else if(t.hasAttribute("data-edit-name"))editor.name=t.value;
 else if(t.hasAttribute("data-edit"))editor.holes[Number(t.dataset.index)][t.dataset.edit]=t.value;
 else if(t.hasAttribute("data-score")){const p=Number(t.dataset.score),v=t.value.trim();if(v===""){setScore(p,null);rerenderScoreInput(p);}else if(/^\d{1,2}$/.test(v)&&Number(v)>0){setScore(p,Number(v));rerenderScoreInput(p);}else{t.value=store.match.rows[store.match.current].scores[p]??"";}}
});
document.addEventListener("change",e=>{const t=e.target;if(t.dataset.setup){store.setup[t.dataset.setup]=t.value;if(t.dataset.setup==="courseId")store.setup.range="all";save();render();}
 else if(t.id==="edit-len"){const n=Number(t.value);editor.holes=Array.from({length:n},(_,i)=>({no:i+1,par:editor.holes[i]?.par??4,si:i+1}));renderEditor();}
});
document.addEventListener("submit",e=>{if(e.target.id!=="course-form")return;e.preventDefault();try{const c=G.validateCourse(editor);if(editor.demo&&c.name===demo.name)c.name="Mein Golfplatz";persistCourse(c,editor.demo?null:editor.id);dialog.close();render();toast(c.name+" gespeichert.");}catch(err){$("#course-error").textContent=err.message;}});
document.addEventListener("click",e=>{
 const nav=e.target.closest("[data-tab]");if(nav){go(nav.dataset.tab);return;}if(e.target.closest("#brand")){go("match");return;}
 const b=e.target.closest("[data-action]");if(!b||b.disabled)return;const a=b.dataset.action,id=b.dataset.id,m=store.match,p=Number(b.dataset.player),i=Number(b.dataset.index);
 switch(a){
 case "mode":store.setup.mode=b.dataset.value;save();render();break;
 case "allowance":store.setup.allowance=Number(b.dataset.value);save();render();break;
 case "start":startMatch();break;
 case "courses":go("courses");break;
 case "match":go("match");break;
 case "new-course":openEditor();break;
 case "edit-course":openEditor(store.courses.find(c=>c.id===id));break;
 case "close-editor":dialog.close();break;
 case "import":importCourse();break;
 case "template":courseTemplate();break;
 case "use-course":store.setup.courseId=id;store.setup.range="all";save();go("match");if(m)toast("Platz für das nächste Match ausgewählt.");break;
 case "delete-course":if(confirm("Golfplatz wirklich löschen?")){store.courses=store.courses.filter(c=>c.id!==id);if(store.setup.courseId===id){store.setup.courseId=store.courses[0]?.id||"demo";store.setup.range="all";}save();render();}break;
 case "step":{const r=m.rows[m.current],h=m.holes[m.current],current=r.scores[p];setScore(p,Math.min(99,Math.max(1,(typeof current==="number"?current:h.par)+Number(b.dataset.value))));renderMatch();break;}
 case "par":setScore(p,m.holes[m.current].par);renderMatch();break;
 case "pick":setScore(p,m.rows[m.current].scores[p]==="X"?null:"X");renderMatch();break;
 case "override":m.rows[m.current].override=b.dataset.value==="auto"?null:b.dataset.value;m.rows[m.current].confirmed=false;save();renderMatch();break;
 case "confirm":{const idx=m.current,r=m.rows[idx],res=G.holeResult(m,idx);if(res.winner===null)return;r.confirmed=true;const s=G.matchState(m);m.current=s.end?s.played:Math.min(idx+1,m.holes.length-1);save();renderMatch();window.scrollTo(0,0);break;}
 case "prev":if(m.current>0){m.current--;save();renderMatch();}break;
 case "hole":if(i<=G.matchState(m).played){m.current=i;showCard=false;save();renderMatch();window.scrollTo(0,0);}break;
 case "show-card":showCard=true;renderMatch();window.scrollTo(0,0);break;
 case "hide-card":showCard=false;renderMatch();window.scrollTo(0,0);break;
 case "edit-last":m.current=G.matchState(m).endIndex;save();renderMatch();break;
 case "export":exportMatch(m);break;
 case "reset-match":if(confirm("Das laufende Match wirklich abbrechen? Die Resultate werden nicht im Verlauf gespeichert.")){store.match=null;showCard=false;save();render();window.scrollTo(0,0);}break;
 case "close-match":if(G.matchState(m).end){store.history=store.history.filter(x=>x.id!==m.id);store.history.unshift(structuredClone(m));store.match=null;save();MatchCloud.schedule();go("history");toast("Match im Verlauf gespeichert.");}break;
 case "open-history":historyView=id;renderHistory();window.scrollTo(0,0);break;
 case "history-back":historyView=null;backupView=false;renderHistory();break;
 case "open-backup":historyView=null;backupView=true;renderHistory();window.scrollTo(0,0);break;
 case "backup-export":exportFullBackup();break;
 case "backup-import":importFullBackup();break;
 case "cloud-sync":MatchCloud.sync(true);break;
 case "cloud-restore":restoreCloud();break;
 case "cloud-logout":MatchCloud.logout().then(renderBackup).catch(err=>toast(err.message));break;
 case "export-history":exportMatch(store.history.find(x=>x.id===id));break;
 case "delete-history":if(confirm("Dieses gespeicherte Match wirklich löschen?")){store.history=store.history.filter(x=>x.id!==id);save();renderHistory();}break;
 }
});

function formatDate(value){if(!value)return "Noch keine";try{return new Date(value).toLocaleString("de-CH",{dateStyle:"medium",timeStyle:"short"});}catch{return "–";}}
function renderBackup(){
 const c=MatchCloud.status();
 app.innerHTML=`<div class="section-heading"><div><h1>Sicherung</h1><p>Runden wiederherstellen und sichere Kopien erstellen.</p></div>${button("history-back","Zum Verlauf","secondary")}</div>
 <div class="setup-grid"><div class="column"><section class="card"><div class="card-title"><h2>Cloud-Sicherung</h2><span class="tag" id="cloud-badge">${c.loggedIn?"Verbunden":"Nicht eingerichtet"}</span></div>
 <div class="notice cloud-status ${esc(c.level)}" id="cloud-status" role="status" aria-live="polite">${esc(c.message)}</div>
 ${c.loggedIn?`<p class="subtle">Angemeldet als <b>${esc(c.user)}</b></p><div class="backup-stats"><div><b id="cloud-pending">${c.pending}</b><span>Ausstehende Runden</span></div><div><b id="cloud-last">${esc(formatDate(c.lastSuccess))}</b><span>Letzter Cloud-Kontakt</span></div></div><div class="actions">${button("cloud-sync","Jetzt sichern","full",'data-cloud-btn="1"')}${button("cloud-restore","Aus Cloud laden","outline full",'data-cloud-btn="1"')}${button("cloud-logout","Abmelden","ghost",'data-cloud-btn="1"')}</div><p class="fineprint">Gespeicherte Matches werden automatisch übertragen. Bei schlechtem Empfang verbleiben sie lokal und werden später gesichert. Das Laden aus der Cloud ergänzt vorhandene Runden, ohne sie zu überschreiben.</p>`:`<form id="cloud-form"><label for="cloud-url">Supabase Projekt-URL</label><input id="cloud-url" type="url" inputmode="url" placeholder="https://…supabase.co" value="${esc(c.url)}" required><div class="field"><label for="cloud-key">Publishable- oder anon-Key</label><input id="cloud-key" type="text" value="${esc(c.key)}" placeholder="sb_publishable_…" autocomplete="off" autocapitalize="none" spellcheck="false" required></div><div class="field"><label for="cloud-email">E-Mail des Supabase-Benutzers</label><input id="cloud-email" type="email" value="${esc(c.email)}" autocomplete="username" required></div><div class="field"><label for="cloud-password">Passwort des Supabase-Benutzers</label><input id="cloud-password" type="password" autocomplete="current-password" required></div><p class="fineprint">Nur den öffentlichen API-Key verwenden, niemals den Secret- oder service_role-Key. Das Passwort wird nicht gespeichert.</p><div id="cloud-error" class="error" role="alert"></div><div class="actions"><button type="submit" class="button full" id="cloud-login">Verbinden &amp; anmelden</button></div></form><p class="fineprint">Voraussetzung: Die Datei supabase_setup.sql einmal im Supabase SQL Editor ausführen und einen bestätigten Benutzer in Authentication anlegen.</p>`}</section></div>
 <div class="column"><section class="card"><div class="card-title"><h2>Sicherungsdatei</h2></div><div class="backup-stats"><div><b>${store.history.length}</b><span>Gespeicherte Matches</span></div><div><b>${store.courses.filter(c=>!c.demo).length}</b><span>Eigene Golfplätze</span></div></div><p class="subtle">Eine JSON-Sicherung enthält alle gespielten Runden, Golfplätze und eine laufende Runde. Speichere sie z. B. in iCloud Drive.</p><div class="actions">${button("backup-export","Sicherungsdatei erstellen","full")}${button("backup-import","Sicherung laden","outline full")}</div><p class="fineprint">Beim Laden werden fehlende Runden und Plätze ergänzt. Bestehende Daten bleiben erhalten. Keine Cloud-Zugangsdaten in der Datei.</p></section><section class="card"><h2>Dieses Gerät</h2><p class="subtle" style="margin-top:6px">Die App speichert deine Eingaben lokal. Nach dem ersten vollständigen Laden kann sie mit installiertem Service Worker auch ohne Empfang geöffnet werden.</p><p class="fineprint">HS Matchplay V1.1 · GitHub Pages</p></section></div></div>`;
 updateCloudUI(c);
}
function updateCloudUI(c){
 if(!backupView||tab!=="history")return;
 const status=$("#cloud-status");if(status){status.textContent=c.message;status.className="notice cloud-status "+c.level;}
 if($("#cloud-pending"))$("#cloud-pending").textContent=c.pending;
 if($("#cloud-last"))$("#cloud-last").textContent=formatDate(c.lastSuccess);
 app.querySelectorAll("[data-cloud-btn]").forEach(b=>b.disabled=c.busy);
 if($("#cloud-login"))$("#cloud-login").disabled=c.busy;
}
document.addEventListener("submit",async e=>{
 if(e.target.id!=="cloud-form")return;e.preventDefault();
 const error=$("#cloud-error");error.textContent="";
 const url=$("#cloud-url").value,key=$("#cloud-key").value,email=$("#cloud-email").value,password=$("#cloud-password").value;
 try{await MatchCloud.login(url,key,email,password);renderBackup();toast(MatchCloud.status().level==="ok"?"Cloud-Sicherung eingerichtet.":"Anmeldung erfolgreich. Cloud-Sicherung noch nicht bestätigt.");}
 catch(err){if($("#cloud-error"))$("#cloud-error").textContent=err.message;}
 finally{if($("#cloud-password"))$("#cloud-password").value="";}
});
function exportFullBackup(){
 try{const data=MatchBackup.makeBackup(store);download("HS_Matchplay_Sicherung_"+new Date().toISOString().slice(0,10)+".json",JSON.stringify(data,null,2),"application/json");toast("Sicherungsdatei erstellt.");}catch(err){alert("Sicherung nicht erstellt: "+err.message);}
}
function importFullBackup(){
 const input=document.createElement("input");input.type="file";input.accept=".json,application/json";
 input.onchange=async()=>{const file=input.files?.[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error("Diese Datei ist zu gross.");const backup=MatchBackup.parseBackup(JSON.parse(await file.text()));const activeExists=!!store.match;const result=MatchBackup.mergeBackup(store,backup);save();MatchCloud.schedule();renderBackup();toast(result.addedRounds+" Runden und "+result.addedCourses+" Plätze ergänzt."+(backup.active&&activeExists?" Laufendes Match beibehalten.":result.activeRestored?" Laufendes Match geladen.":""));}catch(err){alert("Sicherung konnte nicht geladen werden: "+err.message);}};input.click();
}
async function restoreCloud(){
 try{const rounds=await MatchCloud.restore();const n=MatchBackup.mergeRounds(store,rounds);save();renderBackup();toast(n+" fehlende Runde(n) aus der Cloud ergänzt.");}
 catch(err){toast(err.message);}
}
render();
MatchCloud.setupSource(()=>store.history,updateCloudUI);
