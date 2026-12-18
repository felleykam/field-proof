// node fptest.mjs <appDir> <outDir> [icons]
import { spawn } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, extname } from "node:path";
import http from "node:http";
const [dir, out, mode] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const dl = join(out, "dl"); rmSync(dl, { recursive: true, force: true }); mkdirSync(dl, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png" };
const srv = http.createServer((q, s) => { let f = decodeURIComponent(new URL(q.url, "http://x").pathname); if (f.endsWith("/")) f += "index.html"; const p = join(dir, f);
  if (!existsSync(p)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); s.end(readFileSync(p)); }).listen(8137, "127.0.0.1");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", port = 9334, prof = mkdtempSync(join(tmpdir(), "fptest-"));
const br = spawn(edge, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(250); } }
const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const bws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => bws.onopen = r);
let bid = 0; const bwait = {}; bws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && bwait[m.id]) bwait[m.id](m); };
const bsend = (method, params = {}) => new Promise(r => { bwait[++bid] = r; bws.send(JSON.stringify({ id: bid, method, params })); });
const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}, errors = [];
const send = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) wait[m.id](m);
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errors.push((d.exception && d.exception.description) || d.text); console.log("PAGE ERROR:", errors.at(-1)); }
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) console.log("console." + m.params.type + ":", m.params.args.map(a => a.value ?? a.description).join(" ")); };
const ev = async (expr, label) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) { const d = r.result.exceptionDetails; console.log(`FAIL ${label || ""}:`, (d.exception && d.exception.description) || d.text); return undefined; }
  return r.result && r.result.result && r.result.result.value; };
let shotN = 0; const shot = async name => { const s = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(out, `${String(++shotN).padStart(2, "0")}-${name}.png`), Buffer.from(s.result.data, "base64")); };
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Emulation.setTimezoneOverride", { timezoneId: "America/Denver" });
await send("Emulation.setGeolocationOverride", { latitude: 40.29691, longitude: -111.69466, accuracy: 6 });
await bsend("Browser.grantPermissions", { origin: "http://localhost:8137", permissions: ["geolocation"] });
await bsend("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: dl, eventsEnabled: true });
await send("Page.setInterceptFileChooserDialog", { enabled: true });
const ok = (c, t) => console.log((c ? "PASS " : "FAIL ") + t);
const tap = sel => ev(`const b=document.querySelector(${JSON.stringify(sel)}); if(!b) throw Error("no "+${JSON.stringify(sel)}); b.click(); await new Promise(r=>setTimeout(r,350)); return true;`, "tap " + sel);
const dlgFill = (vals, btn = "last") => ev(`const d=document.querySelector("#dlg"); for(const [k,v] of Object.entries(${JSON.stringify(vals)})){ const el=d.querySelector('[name="'+k+'"]'); if(el) el.value=v; }
  const bs=[...d.querySelectorAll("button")]; const b=${JSON.stringify(btn)}==="last"? bs.find(x=>x.classList.contains("pri"))||bs[0] : bs.find(x=>x.textContent.trim()===${JSON.stringify(btn)}); b.click(); await new Promise(r=>setTimeout(r,400)); return true;`, "dialog");
// puts a fake camera picture into an input and fires change (old = days old, for a gallery photo)
const feed = (inputSel, daysOld = 0, w = 3000, h = 4000) => ev(`const c=document.createElement("canvas"); c.width=${w}; c.height=${h}; const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,0,${h}); g.addColorStop(0,"#7b9db8"); g.addColorStop(1,"#6b5a44"); x.fillStyle=g; x.fillRect(0,0,${w},${h}); x.strokeStyle="#eee"; x.lineWidth=120; x.beginPath(); x.moveTo(${w}*.3,${h}); x.lineTo(${w}*.3,${h}*.3); x.lineTo(${w}*.8,${h}*.3); x.stroke();
  const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.9)); const f=new File([b],"IMG_${daysOld}.jpg",{type:"image/jpeg",lastModified:Date.now()-${daysOld}*86400000});
  const dt=new DataTransfer(); dt.items.add(f); const i=document.querySelector(${JSON.stringify(inputSel)}); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return true;`, "feed");
const ready = async () => { const t = await waitFor(`document.querySelector("#dlg").open && /Ready/.test(document.querySelector("#dlg").textContent)`, 20000); if (t) await dlgFill({}); return t; };
const waitFor = async (expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(`return !!(${expr})`)) return true; await sleep(250); } return false; };

if (mode === "icons") {
  await send("Page.navigate", { url: "http://localhost:8137/LICENSE" }); await sleep(800);
  const icons = await ev(`const mk=(n,maskable)=>{ const c=document.createElement("canvas"); c.width=c.height=n; const x=c.getContext("2d"); const k=n/64;
    const g=x.createLinearGradient(0,0,0,n); g.addColorStop(0,"#3b1f4a"); g.addColorStop(.55,"#e0532a"); g.addColorStop(1,"#ffb347"); x.fillStyle=g; x.fillRect(0,0,n,n);
    const s=maskable?.8:1, o=n*(1-s)/2; x.save(); x.translate(o,o); x.scale(k*s,k*s);
    x.fillStyle="#ffd27a"; x.beginPath(); x.arc(32,40,13,0,7); x.fill();
    x.restore(); x.save(); x.scale(k,k); x.fillStyle="#7a2e1f"; x.beginPath(); x.moveTo(0,44); x.lineTo(14,44); x.lineTo(17,38); x.lineTo(31,38); x.lineTo(34,44); x.lineTo(64,44); x.lineTo(64,64); x.lineTo(0,64); x.closePath(); x.fill();
    x.fillStyle="#4e1a17"; x.fillRect(0,52,64,12); x.restore(); x.save(); x.translate(o,o); x.scale(k*s,k*s);
    x.strokeStyle="#fff"; x.lineWidth=3.5; x.lineCap="round"; x.beginPath(); x.moveTo(18,10); x.lineTo(10,10); x.lineTo(10,18); x.moveTo(46,10); x.lineTo(54,10); x.lineTo(54,18); x.stroke(); x.restore(); return c.toDataURL("image/png"); };
    return {a:mk(180,false), b:mk(192,false), c:mk(512,true)};`, "icons");
  for (const [k, n] of [["a", 180], ["b", 192], ["c", 512]]) writeFileSync(join(dir, `icon-${n}.png`), Buffer.from(icons[k].split(",")[1], "base64"));
  console.log("icons written");
} else {
  const cnt = `const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").count(); const n=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close(); return n;`;
  await send("Page.navigate", { url: "http://localhost:8137/" }); await sleep(1500);
  ok(await ev(`return /No jobs yet/.test(document.body.textContent) && !!document.querySelector('#dock [data-a="newjob"]')`), "opens to an empty job list with a big New job button");
  await shot("first-open");
  ok(await ev(`return getComputedStyle(document.querySelector("#back")).display==="none"`), "no Back arrow on the home screen");
  ok(await ev(`const f=window.__fp; for(const n of [0,1,55,56,63,64,65,119,1000,70000]){ const u=new Uint8Array(n).map((_,i)=>(i*31+7)&255); if(f.sha256js(u)!==await f.sha(u)) return false; } return f.sha256js(new TextEncoder().encode("abc"))==="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";`), "SHA-256 fallback matches (incl. 'abc' test vector)");
  ok(await ev(`return !/stage|checklist|report|proof code/i.test(document.body.innerText)`), "no stages, checklists, reports or proof codes anywhere on the home page");
  // settings: name
  await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="me"]').open=true; const i=document.querySelector('[data-set="me.name"]'); i.value="Sam Tester"; i.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,300)); return 1;`);
  await ev(`document.querySelector('[data-sec="stamp"]').open=true; await new Promise(r=>setTimeout(r,900)); window.scrollTo(0,0); return 1;`);
  ok(await ev(`return !!document.querySelector("#sprev").src`), "stamp preview draws in Settings");
  ok(await ev(`return !/stage|checklist|report|job type|proof code|crew/i.test(document.querySelector("#app").innerText)`), "Settings has no leftover stage, report, job-type or crew sections");
  await shot("settings-stamp"); await tap("#back");
  // new job: only a name and an address
  await tap('[data-a="newjob"]');
  ok(await ev(`return document.querySelectorAll("#dlg input").length===2`), "New job asks only for name and address");
  await dlgFill({ name: "Smith remodel", f_addr: "456 Example Ave" }); await sleep(500);
  ok(await ev(`return location.hash.startsWith("#job-") && document.querySelector('[data-jf="addr"]').value==="456 Example Ave"`), "new job opens and shows the address");
  ok(await ev(`return document.querySelector('[data-a="sendall"]').disabled`), "Send all is greyed out with no photos");
  await shot("job-empty");
  await ev(`const n=document.querySelector("#nextNote"); n.value="Master bath"; n.dispatchEvent(new Event("input",{bubbles:true})); return 1;`);
  await tap('[data-a="cam"]'); await feed("#cam", 0);
  ok(await waitFor(`document.querySelectorAll(".grid .th").length===1`), "camera photo saves into the job");
  ok(await ev(`return document.querySelector("#nextNote").value===""`), "note clears after the photo");
  ok(await ev(`return !document.querySelector(".jobinfo").open`), "job info folds to one line once there are photos");
  await sleep(600); await shot("job-after-photo");
  await tap('[data-a="gal"]'); await feed("#gal", 3, 4000, 3000);
  ok(await waitFor(`document.querySelectorAll(".grid .th").length===2`), "gallery photo saves");
  // newest first: the gallery one
  await ev(`document.querySelector(".grid .th").click(); return 1;`); await sleep(1200);
  ok(await ev(`const t=document.querySelector(".facts").textContent; return /Picked from the phone/.test(t) && !/40\\.29/.test(t)`), "phone-picked photo says so and gets no 'where you are now' GPS");
  await shot("photo-gallery");
  const dims = await ev(`const i=document.querySelector(".big img"); await i.decode(); return [i.naturalWidth,i.naturalHeight];`);
  ok(dims && dims[0] === 2400 && dims[1] > 1800, "stamp sits under the photo (size " + dims + ")");
  await ev(`document.querySelector('[data-nav][aria-label="Older photo"]').click(); return 1;`); await sleep(1200);
  ok(await ev(`const t=document.querySelector(".facts").textContent; return /Taken/.test(t) && /40\\.29691/.test(t) && /Master bath/.test(t) && /Sam Tester/.test(t)`), "camera photo has time, GPS, note and name");
  ok(await ev(`const t=document.querySelector("#toast").getBoundingClientRect(), b=document.querySelector('[data-a="psend"]').getBoundingClientRect(); return t.bottom<=b.top || t.top>=b.bottom;`), "the saved message never covers the Send button");
  await shot("photo-camera");
  await ev(`document.querySelector('[data-nav][aria-label="Newer photo"]').click(); await new Promise(r=>setTimeout(r,700)); document.querySelector('[data-nav][aria-label="Older photo"]').click(); await new Promise(r=>setTimeout(r,700)); return 1;`);
  await tap("#back"); await sleep(600);
  ok(await ev(`return location.hash.startsWith("#job-")`), "after flipping photos, one tap on the back arrow returns to the job");
  await ev(`document.querySelectorAll(".grid .th")[1].click(); await new Promise(r=>setTimeout(r,900)); return 1;`);
  // the stamp text written into the record
  ok(await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").getAll(); const a=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close();
    const c=a.find(p=>p.rec.src==="camera"); return c && c.rec.lines.some(l=>/Smith remodel/.test(l)) && c.rec.lines.some(l=>/456 Example Ave/.test(l)) && c.rec.lines.some(l=>/Master bath/.test(l)) && !c.rec.lines.some(l=>/Photo #/.test(l));`), "stamp prints job, address and note (no photo number by default)");
  // delete -> recently deleted -> put back
  await tap('[data-a="ptrash"]'); await dlgFill({}, "Delete"); await sleep(600);
  ok(await ev(`return location.hash.startsWith("#job-") && document.querySelectorAll(".grid .th").length===1`), "delete a photo: it leaves the job");
  await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="backup"]').open=true; return 1;`); await tap('[data-go="trash"]');
  ok(await ev(`return document.querySelectorAll("[data-tres]").length===1`), "deleted photo waits in Recently deleted");
  await tap("[data-tres]"); await ev(`history.go(-3); await new Promise(r=>setTimeout(r,800)); return 1;`);
  await ev(`location.hash=""; await new Promise(r=>setTimeout(r,500)); document.querySelector(".card").click(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return document.querySelectorAll(".grid .th").length===2`), "Put back returns it to the job");
  await ev(`const n=document.querySelector("#nextNote"); n.value="new gas valve"; n.dispatchEvent(new Event("input",{bubbles:true})); location.hash=""; await new Promise(r=>setTimeout(r,500)); document.querySelector(".card").click(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return document.querySelector("#nextNote").value===""`), "a leftover note is cleared after leaving the job (Earl's wrong-photo note)");
  ok(await ev(`return /Settings/.test(document.querySelector("#setbtn").textContent) && getComputedStyle(document.querySelector("#toast")).pointerEvents==="none"`), "Settings button has a word on it; pop-up never blocks taps");
  // job info on the job page: change it, then update the stamp on the photos already taken
  const recs = `const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").getAll(); const a=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close(); return a.filter(p=>!p.trash).map(p=>p.rec);`;
  const before0 = await ev(recs);
  await ev(`document.querySelector(".jobinfo").open=true; return 1;`);
  ok(await ev(`return !!document.querySelector('.jobinfo [data-jf="name"]') && !!document.querySelector('.jobinfo [data-jf="addr"]') && !document.querySelector(".upd")`), "job info boxes sit on the job page; no update button while nothing changed");
  await ev(`const n=document.querySelector('[data-jf="name"]'); n.value="Smith remodel (upstairs)"; n.dispatchEvent(new Event("input",{bubbles:true}));
    const a=document.querySelector('[data-jf="addr"]'); a.value="789 New St"; a.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,500)); return 1;`);
  ok(await ev(`return document.querySelector("#ttl").textContent==="Smith remodel (upstairs)" && /all 2 photos/.test(document.querySelector(".upd").textContent) && /old job info/.test(document.querySelector(".upd").textContent)`), "changing job info shows 'Update the stamp on all 2 photos'");
  await shot("job-info-changed");
  // leave and come back: the change is saved and the button is still there
  await ev(`location.hash=""; await new Promise(r=>setTimeout(r,600)); document.querySelector(".card").click(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return document.querySelector('[data-jf="addr"]').value==="789 New St" && !!document.querySelector(".upd")`), "job info edit survives leaving the page");
  await tap('[data-a="restamp"]'); await waitFor(`!document.querySelector("#busy").textContent && !document.querySelector(".upd")`, 20000); await sleep(400);
  const after0 = await ev(recs);
  ok(after0 && after0.every(r => r.lines.some(l => /^Job info corrected /.test(l)) && r.fixed), "a fixed photo says 'Job info corrected <date>' on its stamp");
  ok(after0 && after0.length === 2 && after0.every(r => r.lines.some(l => /789 New St/.test(l)) && r.lines.some(l => /upstairs/.test(l)) && !r.lines.some(l => /456 Example/.test(l))), "both photos re-stamped with the new name and address");
  ok(after0 && after0.every(r => { const o = before0.find(x => x.seq === r.seq); return o && o.at === r.at && JSON.stringify(o.gps) === JSON.stringify(r.gps) && r.was && r.was.includes(o.img) && r.img !== o.img && r.w === o.w; }), "time and GPS unchanged, old fingerprint kept");
  ok(await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("log").objectStore("log").getAll(); const a=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close(); return a.filter(e=>e.kind==="restamp").length===2;`), "each update is written in the log");
  const dims2 = await ev(`document.querySelectorAll(".grid .th")[1].click(); await new Promise(r=>setTimeout(r,1000)); const i=document.querySelector(".big img"); await i.decode(); return [i.naturalWidth,i.naturalHeight];`);
  ok(dims2 && after0.some(r => r.w === dims2[0] && r.h === dims2[1]) && before0.some(r => r.w === dims2[0]), "re-stamped photo keeps its width (" + dims2 + ")");
  await shot("photo-restamped");
  // a second change re-stamps again cleanly (no stamp stacked on a stamp), and a stamp setting changed since doesn't leak in
  await ev(`history.back(); await new Promise(r=>setTimeout(r,600)); window.__jh=location.hash; location.hash="settings"; await new Promise(r=>setTimeout(r,500));
    const c=document.querySelector('[data-set="stamp.h24"]'); c.checked=true; c.dispatchEvent(new Event("change",{bubbles:true})); await new Promise(r=>setTimeout(r,300));
    const u=document.querySelector('[data-set="stamp.custom"]'); u.value="Permit 99"; u.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,300));
    location.hash=window.__jh; await new Promise(r=>setTimeout(r,600)); document.querySelector(".jobinfo").open=true; const a=document.querySelector('[data-jf="addr"]'); a.value="790 New St"; a.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,400)); return 1;`);
  await tap('[data-a="restamp"]'); await waitFor(`!document.querySelector("#busy").textContent && !document.querySelector(".upd")`, 20000); await sleep(400);
  const after1 = await ev(recs);
  ok(after1 && after1.every(r => { const o = after0.find(x => x.seq === r.seq); return o && r.h === o.h && r.lines.some(l => /790 New St/.test(l)) && r.lines.filter(l => /Job info corrected/.test(l)).length === 1; }), "updating twice doesn't stack stamps or 'corrected' lines (same height)");
  ok(after1 && after1.every(r => { const o = before0.find(x => x.seq === r.seq); return o && r.lines[0] === o.lines[0] && !r.lines.some(l => /Permit 99/.test(l)); }), "Fix it changes only the job lines: time wording and other lines stay as taken");
  await ev(`location.hash="settings"; await new Promise(r=>setTimeout(r,500)); const c=document.querySelector('[data-set="stamp.h24"]'); c.checked=false; c.dispatchEvent(new Event("change",{bubbles:true}));
    const u=document.querySelector('[data-set="stamp.custom"]'); u.value=""; u.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,300)); location.hash=window.__jh; await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return document.querySelector("#ttl").textContent==="Smith remodel (upstairs)"`), "job renamed");
  // send all: no share sheet in headless, so it falls back to downloads
  await tap('[data-a="sendall"]'); let jpgs = []; for (let i = 0; i < 40 && jpgs.length < 2; i++) { await sleep(250); jpgs = readdirSync(dl).filter(f => f.endsWith(".jpg")); }
  ok(jpgs.length === 2, "Send all gives both photos: " + jpgs.join(", "));
  // backup and restore round trip
  for (const f of readdirSync(dl)) rmSync(join(dl, f));
  await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="backup"]').open=true; return 1;`); await tap('[data-a="backup"]'); await ready();
  let bk = ""; for (let i = 0; i < 40 && !bk; i++) { await sleep(250); bk = readdirSync(dl).find(f => f.endsWith(".zip")) || ""; }
  ok(!!bk, "backup downloads");
  if (bk) {
    await sleep(400); const before = await ev(cnt);
    const bb = readFileSync(join(dl, bk)).toString("base64");
    await ev(`const u=Uint8Array.from(atob(${JSON.stringify(bb)}),c=>c.charCodeAt(0)); document.querySelector('[data-a="restore"]').click(); const dt=new DataTransfer(); dt.items.add(new File([u],"b.zip",{type:"application/zip"})); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
    await sleep(1200); await dlgFill({}, "Restore"); await waitFor(`!document.querySelector("#busy").textContent`, 20000); await sleep(800);
    const after = await ev(cnt);
    ok(before === 2 && after === 2, `restore keeps all photos (${before} -> ${after})`);
  }
  // an old 1.0 backup (with stages, shots, report settings) still restores into the simple app
  const old = await ev(`const now=Date.now(); const B={app:"Field Proof",kind:"backup",version:"1.0.0",made:now,settings:{v:1,stamp:{lines:[{k:"time",on:1},{k:"stage",on:1},{k:"shot",on:1}]},templates:[{id:"res",name:"x",stages:[]}],report:{per:2}},
      jobs:[{id:"oldjob",name:"Old job",tpl:"res",stages:[{id:"s1",name:"Rough",shots:[{id:"x1",t:"Gauge"}]}],vals:{addr:"1 Old Rd",lot:"9"},t:now,done:true}],
      photos:[{id:"oldp",job:"oldjob",stage:"s1",shot:"x1",seq:1,at:now,note:"",rec:{seq:1,at:now,src:"camera",img:"x",job:{name:"Old job"},stage:"Rough",shot:"Gauge",tech:{name:""},gps:{err:"off"}}}],log:[],meta:{seq:1}};
    const z=window.__fp.zip([{name:"backup.json",data:JSON.stringify(B)},{name:"blobs/oldp.img",data:new Uint8Array([255,216,255,217])}]);
    location.hash="settings"; await new Promise(r=>setTimeout(r,500)); document.querySelector('[data-a="restore"]').click(); const dt=new DataTransfer(); dt.items.add(new File([z],"old.zip",{type:"application/zip"})); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
  await sleep(1200); await dlgFill({}, "Restore"); await waitFor(`!document.querySelector("#busy").textContent`, 20000); await sleep(800);
  ok(old && await ev(`location.hash=""; await new Promise(r=>setTimeout(r,500)); return /Old job/.test(document.body.textContent) && /1 Old Rd/.test(document.body.textContent) && __fp.st.n===1`), "a 1.0 backup with stages still restores");
  await ev(`document.querySelector(".card").click(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return !/stage|Rough|Gauge/i.test(document.querySelector("#app").innerText)`), "old stages don't show up anywhere");
  // a restore that stopped before switching: a half-written newer database (no "complete" mark) and a lost pointer must not win
  await ev(`const r=indexedDB.open("field-proof-r9999999999999"); r.onupgradeneeded=()=>{const d=r.result; d.createObjectStore("kv"); for(const n of ["photos","blobs","thumbs","log"]) d.createObjectStore(n,{keyPath:n==="log"?"n":"id"});};
    const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const t=d.transaction("photos","readwrite"); t.objectStore("photos").put({id:"half",job:"x",seq:1,rec:{}}); await new Promise(o=>t.oncomplete=o); d.close();
    localStorage.removeItem("fp-db"); return 1;`);
  await send("Page.reload"); await sleep(2000);
  ok(await ev(`const s=__fp.st; return s.n===1 && s.name!=="field-proof-r9999999999999" && !s.mem`), "half-finished restore + lost pointer: the real photos still load (" + await ev(`return __fp.st.name+" / "+__fp.st.n`) + ")");
  await ev(`indexedDB.deleteDatabase("field-proof-r9999999999999"); return 1;`);
  await ev(`const r=indexedDB.open(__fp.st.name, __fp.st.ver+1); r.onupgradeneeded=()=>{}; window.__up=await new Promise(o=>{r.onsuccess=()=>{r.result.close(); o(1);}; r.onerror=()=>o(0);}); return 1;`); await sleep(600);
  ok(await ev(`return window.__up===1 && __fp.st.stale===true && __fp.st.mem===false && /open somewhere else/.test(document.body.textContent)`), "storage upgrade elsewhere: shows reload, not memory-only");
  ok(await ev(`try { await __fp.put("x",1); return false; } catch(e){ return /reload/i.test(e.message); }`), "after stepping aside, nothing is saved to memory by mistake");
  await send("Page.reload"); await sleep(2000);
  ok(await ev(`const s=__fp.st; return s.n===1 && !s.stale && !s.mem`), "after reload it opens the upgraded storage with all photos");
  // a booby-trapped backup: an id that tries to sneak in code
  const evil = '"><img src=x onerror="window.__pwn=1">';
  await ev(`const E=${JSON.stringify(evil)}; const now=Date.now();
    const B={app:"Field Proof",kind:"backup",version:"1",made:now,settings:{fields:[{id:E,label:E}],stamp:{logo:'data:image/png;base64,AAAA"><img src=x onerror="window.__pwn=2">'}},jobs:[{id:E,name:"Trap "+E,vals:{[E]:E},t:now}],
      photos:[{id:E,job:E,seq:1,at:now,thumb:"javascript:alert(1)",rec:{seq:1,at:now,img:"x",job:{name:E}}}],log:[],meta:{seq:1}};
    const z=window.__fp.zip([{name:"backup.json",data:JSON.stringify(B)},{name:"blobs/"+E+".img",data:new Uint8Array([1,2,3])}]);
    document.querySelector('[data-go="settings"]').click(); await new Promise(r=>setTimeout(r,400)); document.querySelector('[data-a="restore"]').click();
    const dt=new DataTransfer(); dt.items.add(new File([z],"evil.zip",{type:"application/zip"})); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
  await sleep(1200); const evDlg = await ev(`return document.querySelector("#dlg").open ? document.querySelector("#dlg").textContent : ""`);
  if (/Restore this backup/.test(evDlg || "")) { await dlgFill({}, "Restore"); await waitFor(`!document.querySelector("#busy").textContent`, 20000); }
  for (const h of ["", "settings", "trash"]) { await ev(`location.hash=${JSON.stringify(h)}; await new Promise(r=>setTimeout(r,500)); const c=document.querySelector(".card"); if(c && !${JSON.stringify(h)}) c.click(); await new Promise(r=>setTimeout(r,600)); return 1;`); }
  ok(await ev(`return !window.__pwn && !document.querySelector("img[onerror]") && __fp.st.jobs.every(j=>/^[\\w-]*$/.test(j)) && __fp.st.n===0`) && /1 damaged entry will be skipped/.test(evDlg), "booby-trapped backup: ids cleaned, bad photo skipped, no code ran");
  ok(await ev(`return await navigator.locks.request("proofin-cam-writer",{ifAvailable:true},l=>!l)`), "only one copy can write: the app holds the lock a second tab would need");
  await ev(`location.hash=""; await new Promise(r=>setTimeout(r,500)); return 1;`); await tap('[data-a="newjob"]'); await dlgFill({ name: "Breaker job" }); await sleep(500);
  const n0 = await ev(cnt);
  await ev(`const f=new File([new TextEncoder().encode("not a photo")],"fake.jpg",{type:"image/jpeg"}); const dt=new DataTransfer(); dt.items.add(f); document.querySelector('[data-a="gal"]').click(); const i=document.querySelector("#gal"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); await new Promise(r=>setTimeout(r,1500)); return 1;`);
  ok(await ev(cnt) === n0 && await ev(`return /isn't a picture/.test(document.querySelector("#toast").textContent)`), "a text file pretending to be a photo is refused, not saved as a blank");
  const jh2 = await ev(`return location.hash`);
  await ev(`location.hash="settings"; await new Promise(r=>setTimeout(r,500)); const i=document.querySelector('[data-set="me.name"]'); i.value=""; i.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,300)); return 1;`);
  await ev(`location.hash=${JSON.stringify(jh2)}; await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return !!document.querySelector('[data-a="addname"]')`), "a job shows 'Add your name' while the name is empty");
  await tap('[data-a="gal"]'); await feed("#gal", 0, 300, 12000); await waitFor(`document.querySelectorAll(".grid .th").length===1`);
  await tap('[data-a="addname"]'); await sleep(500);
  ok(await ev(`return location.hash==="#settings" && document.querySelector('[data-sec="me"]').open && document.activeElement===document.querySelector('[data-set="me.name"]')`), "'Add your name' opens right on the name box");
  await ev(`const i=document.querySelector('[data-set="me.name"]'); i.value="Sam Tester"; i.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,300)); return 1;`);
  await tap('[data-a="medone"]'); await sleep(600);
  ok(await ev(`return location.hash===${JSON.stringify(jh2)} && /name isn't on these photos/.test(document.querySelector(".upd").textContent)`), "Done goes back; the job offers to put the name on the earlier photo");
  await tap('[data-a="restamp"]'); await waitFor(`!document.querySelector("#busy").textContent && !document.querySelector(".upd")`, 20000);
  ok(await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").getAll(); const a=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close();
    const p=a.find(x=>!x.trash && x.rec.w>=640); return p && p.rec.tech.name==="Sam Tester" && p.rec.lines.some(l=>/By Sam Tester/.test(l)) && p.rec.lines.some(l=>/Job info corrected/.test(l));`), "Fix it puts a name added later onto the earlier photo");
  // undo a delete
  await ev(`document.querySelector(".grid .th").click(); await new Promise(r=>setTimeout(r,900)); return 1;`); await tap('[data-a="ptrash"]'); await dlgFill({}, "Delete"); await sleep(600);
  ok(await ev(`return document.querySelector("#undo").classList.contains("on") && document.querySelectorAll(".grid .th").length===0`), "deleting a photo shows an Undo button");
  await ev(`document.querySelector("#undoBtn").click(); await new Promise(r=>setTimeout(r,800)); return 1;`);
  ok(await ev(`return document.querySelectorAll(".grid .th").length===1`), "Undo puts the photo back");
  await ev(`document.querySelector(".grid .th").click(); await new Promise(r=>setTimeout(r,900)); return 1;`); await tap('[data-a="ptrash"]'); await dlgFill({}, "Delete"); await sleep(500);
  await ev(`location.hash="settings"; await new Promise(r=>setTimeout(r,500)); return 1;`);
  ok(await ev(`return !document.querySelector("#undo").classList.contains("on")`), "the Undo bar goes away once you move to another page");
  await ev(`history.back(); await new Promise(r=>setTimeout(r,600)); location.hash="trash"; await new Promise(r=>setTimeout(r,500)); document.querySelector("[data-tres]").click(); await new Promise(r=>setTimeout(r,600)); history.back(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  await ev(`location.hash=${JSON.stringify("__JH2__")}; await new Promise(r=>setTimeout(r,600)); return 1;`.replace("__JH2__", jh2));
  // a new job box prints right away
  await ev(`location.hash="settings"; await new Promise(r=>setTimeout(r,500)); return 1;`); await tap('[data-a="fadd"]'); await dlgFill({ v: "Lot #" }); await sleep(500);
  ok(await ev(`const L=[...document.querySelectorAll(".lines li label")].find(l=>/Lot #/.test(l.textContent)); return !!L && L.querySelector("input").checked`), "a new job box (Lot #) is ticked to print right away");
  await ev(`location.hash=${JSON.stringify(jh2)}; await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").getAll(); const a=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close(); return a.some(p=>!p.trash && p.rec.w>=640);`), "a very narrow photo still gets a readable stamp (640 px wide or more)");
  // a photo whose job vanished shows up in Loose photos after a reload
  await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const t=d.transaction("kv","readwrite"); t.objectStore("kv").put([], "jobs"); await new Promise(o=>t.oncomplete=o); d.close(); return 1;`);
  await send("Page.reload"); await sleep(2000);
  ok(await ev(`return /Loose photos/.test(document.body.textContent) && /1 photo/.test(document.body.textContent)`), "a photo whose job is gone lands in Loose photos, never nowhere");
  await ev(`document.documentElement.setAttribute("data-theme","dark"); location.hash=""; await new Promise(r=>setTimeout(r,500)); return 1;`); await shot("jobs-dark");
  // 360px-wide phone: nothing wider than the screen
  await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  for (const h of ["", "settings"]) { await ev(`location.hash=${JSON.stringify(h)}; await new Promise(r=>setTimeout(r,500)); document.querySelectorAll("details.set").forEach(d=>d.open=true); await new Promise(r=>setTimeout(r,300)); return 1;`);
    ok(await ev(`return document.documentElement.scrollWidth<=360`), `no sideways scroll at 360px on #${h || "jobs"}`); }
  await ev(`location.hash=""; await new Promise(r=>setTimeout(r,500)); document.querySelector(".card")&&document.querySelector(".card").click(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return document.documentElement.scrollWidth<=360`), "no sideways scroll at 360px on a job");
  ok(await ev(`return [...document.querySelectorAll("#dock .btn")].every(b=>b.getBoundingClientRect().height>=60)`), "Take photo buttons are at least 60px tall (glove-size)");
  await shot("job-360");
  // Erase everything: two "are you sure?" boxes in a row, and it really erases
  await ev(`location.hash="settings"; await new Promise(r=>setTimeout(r,500)); return 1;`); await tap('[data-a="wipe"]'); await dlgFill({}, "Erase all"); await sleep(500);
  ok(await ev(`return document.querySelector("#dlg").open && /Are you sure/.test(document.querySelector("#dlg").textContent)`), "the second 'are you sure?' box stays open");
  await dlgFill({}, "Yes, erase"); await sleep(2500);
  ok(await ev(`return __fp.st.n===0 && __fp.st.jobs.length===0 && /erased/.test(document.querySelector("#toast").textContent)`), "Erase everything really erases, and says so");
  console.log("page errors:", errors.length);
}
ws.close(); bws.close(); br.kill(); srv.close(); await sleep(800); try { rmSync(prof, { recursive: true, force: true }); } catch { }
