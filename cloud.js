/* Supabase Cloud backup; private per-user RLS. No password or admin key persisted. */
(function(root){
"use strict";
const KEY="hs-matchplay-cloud-v1";
let cfg={url:"",key:"",email:"",session:null,uploaded:{},lastSuccess:null},rounds=()=>[],emit=()=>{},timer=null,busy=false,rerun=false;
let message="Cloud noch nicht eingerichtet.",level="idle";
try{const data=JSON.parse(localStorage.getItem(KEY));if(data&&typeof data==="object")cfg={...cfg,...data};}catch{}
function save(){localStorage.setItem(KEY,JSON.stringify(cfg));}
function update(msg,l="idle"){message=msg;level=l;emit(status());}
function scope(){return cfg.session?.userId?cfg.url+"|"+cfg.session.userId:"";}
function uploadedIds(){return new Set(cfg.uploaded[scope()]||[]);}
function pending(){const ids=uploadedIds();return rounds().filter(r=>!ids.has(r.id));}
function status(){return {url:cfg.url,key:cfg.key,email:cfg.email,loggedIn:!!cfg.session?.userId,user:cfg.session?.email||cfg.email,online:navigator.onLine,message,level,busy,pending:pending().length,lastSuccess:cfg.lastSuccess};}
function setupSource(getRounds,onUpdate){rounds=getRounds;emit=onUpdate; if(cfg.session)update(navigator.onLine?"Cloud-Sicherung bereit.":"Offline. Sicherung beim nächsten Empfang.",navigator.onLine?"idle":"warn");window.addEventListener("online",()=>{update("Verbindung wieder verfügbar.");schedule(true);});window.addEventListener("offline",()=>update("Offline. Runden bleiben lokal gespeichert.","warn"));document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule(true);});if(cfg.session)schedule(true);}
function publicKey(value){if(value.startsWith("sb_publishable_")&&value.length>=20)return true;try{const p=value.split(".");if(p.length!==3)return false;const body=JSON.parse(atob(p[1].replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(p[1].length/4)*4,"=")));return body.role==="anon";}catch{return false;}}
function validConfig(url,key){const parsed=new URL(url.trim().replace(/\/$/,""));if(parsed.protocol!=="https:"||!(/^[a-z0-9-]+\.supabase\.co$/i.test(parsed.hostname))||parsed.port||parsed.username||parsed.password||parsed.pathname!=="/"||parsed.search||parsed.hash)throw Error("Projekt-URL muss https://…supabase.co lauten.");key=key.trim();if(!publicKey(key))throw Error("Bitte ausschliesslich einen Publishable- oder anon-Key verwenden (keinen Secret- oder service_role-Key).");return {url:parsed.origin,key};}
async function request(path,{method="GET",data,token,extra={}}={}){
 if(!navigator.onLine)throw Error("Offline. Die Runde bleibt auf diesem Gerät.");
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try {
 const headers={apikey:cfg.key,Accept:"application/json",...extra};
 if(token)headers.Authorization="Bearer "+token;
 if(data!==undefined)headers["Content-Type"]="application/json";
 const result=await fetch(cfg.url+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),signal:controller.signal,cache:"no-store"});
 const body=await result.text();let value=null;try{value=body?JSON.parse(body):null;}catch{}
 if(!result.ok){let e=new Error(result.status===401?"Anmeldung abgelaufen oder ungültig.":result.status===403?"Zugriff abgelehnt. Bitte die SQL-Richtlinien prüfen.":result.status===404||value?.code==="PGRST205"?"Tabelle fehlt. Supabase-SQL-Datei ausführen.":result.status===400&&path.includes("/auth/")?"Anmeldung fehlgeschlagen. E-Mail, Passwort und bestätigten Benutzer prüfen.":"Supabase-Anfrage fehlgeschlagen (HTTP "+result.status+").");e.status=result.status;e.code=value?.code;throw e;}
 return value;
 }catch(e){if(e.name==="AbortError")throw Error("Zeitüberschreitung. Sicherung wird später erneut versucht.");if(e instanceof TypeError)throw Error("Keine Verbindung zu Supabase. Runden bleiben lokal gespeichert.");throw e;}finally{clearTimeout(timeout);}
}
function sessionOf(value,previous=null){
 if(!value?.access_token||!value?.refresh_token||!(value.user?.id||previous?.userId))throw Error("Supabase-Anmeldung unvollständig.");
 const jwtExpiry=(()=>{try{return JSON.parse(atob(value.access_token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).exp*1000;}catch{return 0;}})();
 return {token:value.access_token,refresh:value.refresh_token,expiry:Number(value.expires_in)>0?Date.now()+Number(value.expires_in)*1000:jwtExpiry,userId:value.user?.id||previous?.userId,email:value.user?.email||previous?.email||cfg.email};
}
async function login(url,key,email,password){
 if(busy)throw Error("Eine Cloud-Aktion läuft bereits.");
 const config=validConfig(url,key);email=email.trim();if(!email||!password)throw Error("E-Mail und Passwort erforderlich.");
 const old=cfg;
 // Use a new configuration only after explicit login; restore existing config if login fails.
 cfg={...cfg,...config,email,session:null};
 busy=true;update("Anmeldung läuft…");
 try{const value=await request("/auth/v1/token?grant_type=password",{method:"POST",data:{email,password}});cfg.session=sessionOf(value);cfg.lastSuccess=null;save();update("Angemeldet. Cloud-Sicherung bereit.","ok");}
 catch(e){cfg=old;update(e.message,"error");throw e;}
 finally{busy=false;emit(status());}
 await sync(true);
}
let refreshPromise=null;
async function token(){
 if(!cfg.session)throw Error("Bitte zuerst in Supabase anmelden.");
 if(cfg.session.expiry>Date.now()+90000)return cfg.session.token;
 if(refreshPromise)return refreshPromise;
 refreshPromise=(async()=>{try{const r=await request("/auth/v1/token?grant_type=refresh_token",{method:"POST",data:{refresh_token:cfg.session.refresh}});cfg.session=sessionOf(r,cfg.session);save();return cfg.session.token;}catch(e){if(e.status===400||e.status===401){cfg.session=null;save();throw Error("Bitte erneut bei Supabase anmelden. Deine Runden sind lokal gespeichert.");}throw e;}finally{refreshPromise=null;}})();
 return refreshPromise;
}
async function sync(force=false){
 if(!cfg.session)return;if(busy){rerun=true;return;}
 if(!navigator.onLine){update("Offline. "+pending().length+" Runde(n) warten auf Sicherung.","warn");return;}
 let todo=pending();
 if(!todo.length&&!force){if(cfg.lastSuccess)update("Alle gespeicherten Runden sind in der Cloud gesichert.","ok");return;}
 busy=true;update("Cloud-Sicherung läuft…");
 try{
 const auth=await token(),user=cfg.session.userId;
 // Reconcile IDs on initial login, explicit sync and reconnect. A removed cloud table/row
 // never counts as secured merely because an older upload receipt is stored locally.
 if(force){
   const cloudIds=new Set();let offset=0;
   while(true){
     const existing=await request("/rest/v1/hs_matchplay_rounds?select=round_id&order=round_id.asc&limit=500&offset="+offset,{token:auth});
     if(!Array.isArray(existing))throw Error("Ungültige Cloud-Antwort.");
     existing.forEach(x=>{if(typeof x.round_id==="string")cloudIds.add(x.round_id);});
     if(existing.length<500)break;
     offset+=existing.length;if(offset>10000)throw Error("Zu viele Cloud-Runden.");
   }
   cfg.uploaded[scope()]=[...cloudIds];save();todo=pending();
 }
 for(let start=0;start<todo.length;start+=20){
 const batch=todo.slice(start,start+20);
 await request("/rest/v1/hs_matchplay_rounds?on_conflict=user_id%2Cround_id",{method:"POST",token:auth,data:batch.map(m=>({user_id:user,round_id:m.id,played_at:m.date,round_data:m})),extra:{Prefer:"resolution=ignore-duplicates,return=minimal"}});
 const ids=uploadedIds();batch.forEach(m=>ids.add(m.id));cfg.uploaded[scope()]=[...ids];save();
 }
 cfg.lastSuccess=new Date().toISOString();save();update("Alle gespeicherten Runden sind in der Cloud gesichert.","ok");
 }catch(e){update(e.message,"error");}
 finally{busy=false;emit(status());if(rerun){rerun=false;schedule();}}
}
function schedule(force=false){if(!cfg.session)return;clearTimeout(timer);timer=setTimeout(()=>sync(force),350);}
async function restore(){
 if(busy)throw Error("Eine Cloud-Aktion läuft bereits.");if(!cfg.session)throw Error("Bitte zuerst anmelden.");
 busy=true;update("Cloud-Runden werden geladen…");
 try{
 const auth=await token(), all=[];let offset=0;
 while(true){const rows=await request("/rest/v1/hs_matchplay_rounds?select=round_id%2Cround_data&order=round_id.asc&limit=500&offset="+offset,{token:auth});
 if(!Array.isArray(rows))throw Error("Ungültige Cloud-Antwort.");
 for(const row of rows){const m=MatchBackup.validateMatch(row.round_data,true);if(m.id!==row.round_id)throw Error("Cloud-Rundendaten stimmen nicht überein.");all.push(m);}
 if(rows.length<500)break;offset+=rows.length;if(offset>10000)throw Error("Zu viele Cloud-Runden in einer Sicherung.");
 }
 const ids=uploadedIds();all.forEach(m=>ids.add(m.id));cfg.uploaded[scope()]=[...ids];cfg.lastSuccess=new Date().toISOString();save();update(all.length+" Runde(n) aus der Cloud bereit.","ok");return all;
 }catch(e){update(e.message,"error");throw e;}finally{busy=false;emit(status());if(rerun){rerun=false;schedule();}}
}
async function logout(){
 if(busy)throw Error("Eine Cloud-Aktion läuft bereits.");
 try{if(cfg.session&&navigator.onLine){const auth=await token();await request("/auth/v1/logout?scope=local",{method:"POST",token:auth});}}catch{}
 cfg.session=null;save();update("Abgemeldet. Runden bleiben auf diesem Gerät.");
}
root.MatchCloud={setupSource,status,login,schedule,sync,restore,logout};
})(window);
