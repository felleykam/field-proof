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
  const icons = await ev(`const mk=(n,maskable)=>{ const c=document.createElement("canvas"); c.width=c.height=n; const x=c.getContext("2d"); x.fillStyle="#14161a"; x.fillRect(0,0,n,n);
    const s=n/24*(maskable?.62:.78), o=(n-24*s)/2; x.save(); x.translate(o,o); x.scale(s,s); x.lineJoin="round"; x.lineCap="round";
    x.fillStyle="#ffd400"; x.beginPath(); x.moveTo(12,2.5); x.lineTo(20.5,5.6); x.lineTo(20.5,12); x.bezierCurveTo(20.5,17,16.6,20.4,12,21.5); x.bezierCurveTo(7.4,20.4,3.5,17,3.5,12); x.lineTo(3.5,5.6); x.closePath(); x.fill();
    x.strokeStyle="#14161a"; x.lineWidth=2.6; x.beginPath(); x.moveTo(7.8,12.2); x.lineTo(10.8,15.1); x.lineTo(16.3,9.2); x.stroke(); x.restore(); return c.toDataURL("image/png"); };
    return {a:mk(180,false), b:mk(192,false), c:mk(512,true)};`, "icons");
  for (const [k, n] of [["a", 180], ["b", 192], ["c", 512]]) writeFileSync(join(dir, `icon-${n}.png`), Buffer.from(icons[k].split(",")[1], "base64"));
  console.log("icons written");
} else {
  await send("Page.navigate", { url: "http://localhost:8137/" }); await sleep(1500);
  ok(await ev(`return document.querySelector("#app .card,.empty,.note")!==null`), "app opens to the jobs page");
  await shot("first-open");
  // SHA-256: built-in copy matches the browser's for many sizes
  ok(await ev(`const f=window.__fp; for(const n of [0,1,55,56,63,64,65,119,1000,70000]){ const u=new Uint8Array(n).map((_,i)=>(i*31+7)&255); if(f.sha256js(u)!==await f.sha(u)) return false; } return f.sha256js(new TextEncoder().encode("abc"))==="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";`), "SHA-256 fallback matches (incl. 'abc' test vector)");
  // settings: name
  await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="me"]').open=true; const i=document.querySelector('[data-set="me.name"]'); i.value="Sam Tester"; i.dispatchEvent(new Event("input",{bubbles:true})); await new Promise(r=>setTimeout(r,300)); return 1;`);
  await ev(`document.querySelector('[data-sec="stamp"]').open=true; await new Promise(r=>setTimeout(r,900)); window.scrollTo(0,0); return 1;`);
  await shot("settings-stamp"); await tap("#back");
  // new job
  await tap('[data-a="newjob"]'); await dlgFill({ name: "Lot 22, Oak Hollow", f_addr: "456 Example Ave", f_lot: "22" }); await sleep(500);
  ok(await ev(`return location.hash.startsWith("#job-")`), "new job opens");
  await shot("job-empty");
  // stage 2 (rough-in), take the shot for the first checklist item
  await ev(`document.querySelectorAll("[data-stage]")[2].click(); await new Promise(r=>setTimeout(r,300)); return 1;`);
  await ev(`const n=document.querySelector("#nextNote"); n.value="Master bath"; n.dispatchEvent(new Event("input",{bubbles:true})); return 1;`);
  await tap("[data-shot]"); await feed("#cam", 0);
  ok(await waitFor(`document.querySelector(".shots li.done")`), "camera photo saves and ticks its shot");
  await sleep(600); await shot("job-after-photo");
  // gallery photo, 3 days old
  await tap('[data-a="gal"]'); await feed("#gal", 3, 4000, 3000);
  ok(await waitFor(`document.querySelectorAll(".grid .th").length===2`), "gallery photo saves");
  // open the newest photo (gallery) and check honesty + fingerprint check
  await ev(`document.querySelector(".grid .th").click(); return 1;`); await sleep(1200);
  ok(await ev(`return /Gallery/.test(document.querySelector(".facts").textContent)`), "gallery photo is labeled Gallery");
  ok(await ev(`return !!document.querySelector(".facts .ok")`), "photo checks as unchanged");
  await shot("photo-gallery");
  // the stamped picture itself: band added under a 3000x4000 photo scaled to 2400
  const dims = await ev(`const i=document.querySelector(".big img"); await i.decode(); return [i.naturalWidth,i.naturalHeight];`);
  ok(dims && dims[0] === 2400 && dims[1] > 1800, "stamp sits under the photo (size " + dims + ")");
  // the first photo: stamp text
  await ev(`document.querySelector('[data-nav][aria-label="Previous photo"]').click(); return 1;`); await sleep(1200);
  ok(await ev(`return /Camera, right then/.test(document.querySelector(".facts").textContent) && /40\\.29691/.test(document.querySelector(".facts").textContent)`), "camera photo has GPS and source");
  await shot("photo-camera");
  // mark up a copy
  await tap('[data-a="pmark"]'); await sleep(500);
  await ev(`const c=document.querySelector("#mkC"), r=c.getBoundingClientRect(); const P=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:r.left+r.width*x,clientY:r.top+r.height*y,pointerId:1}));
    P("pointerdown",.2,.2); P("pointermove",.4,.35); P("pointermove",.55,.5); P("pointerup",.55,.5); await new Promise(r=>setTimeout(r,200)); return 1;`);
  await shot("markup"); await ev(`document.querySelector('[data-mk="save"]').click(); return 1;`);
  ok(await waitFor(`location.hash.startsWith("#photo-") && /Marked-up copy/.test((document.querySelector(".facts")||{}).textContent||"")`), "marked-up copy saved as a new proof");
  // records check
  await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="backup"]').open=true; return 1;`); await tap('[data-a="checkall"]'); await sleep(1500);
  ok(await ev(`return /All records check out/.test(document.querySelector("#dlg").textContent)`), "Check my records: all good");
  await shot("check-records"); await dlgFill({});
  // tamper test: change a saved record directly, the check must catch it
  const tam = await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const t=d.transaction("photos","readwrite"), s=t.objectStore("photos");
    const all=await new Promise(o=>{const q=s.getAll(); q.onsuccess=()=>o(q.result);}); const p=all[0]; p.rec.note="CHANGED"; s.put(p); await new Promise(o=>t.oncomplete=o); d.close(); return true;`);
  await send("Page.reload"); await sleep(1500); await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="backup"]').open=true; return 1;`); await tap('[data-a="checkall"]'); await sleep(1500);
  ok(tam && await ev(`return /record was changed/.test(document.querySelector("#dlg").textContent)`), "tampered record is caught");
  await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const t=d.transaction("photos","readwrite"), s=t.objectStore("photos");
    const all=await new Promise(o=>{const q=s.getAll(); q.onsuccess=()=>o(q.result);}); const p=all.find(x=>x.rec.note==="CHANGED"); p.rec.note="Master bath"; s.put(p); await new Promise(o=>t.oncomplete=o); d.close(); return true;`);
  await dlgFill({}); await send("Page.reload"); await sleep(1500);
  // report
  const jid = await ev(`return JSON.parse(JSON.stringify(location.hash))`);
  await ev(`location.hash=""; await new Promise(r=>setTimeout(r,600)); document.querySelector(".card").click(); return 1;`); await sleep(600);
  await tap('[data-go^="report-"]'); await sleep(1500);
  ok(await ev(`return document.querySelectorAll("#rep img").length===3 && /Still needed/.test(document.querySelector("#rep").textContent)`), "report shows 3 photos and the checklist");
  await shot("report");
  // zip export -> download
  await tap("#back"); await tap('[data-a="pcode"]'); await sleep(300);
  const pcode = await ev(`return document.querySelector("#dlg p").textContent.trim()`);
  ok(/^[0-9A-F]{4}(-[0-9A-F]{4}){4}$/.test(pcode || ""), "proof code shows 20 characters in groups of 4: " + pcode); await dlgFill({}, "Close");
  await tap('[data-a="zip"]'); ok(await ready(), "zip: build first, then a fresh tap sends it"); let zipName = ""; for (let i = 0; i < 40 && !zipName; i++) { await sleep(250); zipName = readdirSync(dl).find(f => f.endsWith(".zip")) || ""; }
  ok(!!zipName, "job zip downloads: " + zipName);
  if (zipName) {
    await sleep(500); const zb = readFileSync(join(dl, zipName)).toString("base64");
    await tap('[data-go="verify"]'); await ev(`document.querySelector("#vcode").value=${JSON.stringify(pcode)}; return 1;`);
    await ev(`const u=Uint8Array.from(atob(${JSON.stringify(zb)}),c=>c.charCodeAt(0)); const f=new File([u],${JSON.stringify(zipName)},{type:"application/zip"}); document.querySelector('[data-a="vpick"]').click();
      const dt=new DataTransfer(); dt.items.add(f); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
    ok(await waitFor(`(document.querySelector("#vout").textContent.match(/Unchanged/g)||[]).length===3`), "Verify: all 3 photos in the zip unchanged");
    ok(await ev(`return /log entries are intact and fit the chain/.test(document.querySelector("#vout").textContent)`), "Verify: log chain intact and linked");
    ok(await ev(`return /proof code matches entry/.test(document.querySelector("#vout").textContent)`), "Verify: proof code matches the zip");
    await ev(`document.querySelector("#vcode").value="0000-1111-2222-3333-4444"; const u=Uint8Array.from(atob(${JSON.stringify(zb)}),c=>c.charCodeAt(0)); document.querySelector('[data-a="vpick"]').click();
      const dt=new DataTransfer(); dt.items.add(new File([u],"z.zip",{type:"application/zip"})); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
    ok(await waitFor(`/proof code doesn't match/.test(document.querySelector("#vout").textContent)`), "Verify: a wrong proof code is refused");
    await ev(`document.querySelector("#vcode").value=""; return 1;`);
    await shot("verify");
    // the same zip checked with a computer tool: unzip it with PowerShell later; save it for that
    writeFileSync(join(out, "export.zip"), readFileSync(join(dl, zipName)));
  }
  // backup and restore round trip
  for (const f of readdirSync(dl)) rmSync(join(dl, f));
  await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="backup"]').open=true; return 1;`); await tap('[data-a="backup"]'); await ready();
  let bk = ""; for (let i = 0; i < 40 && !bk; i++) { await sleep(250); bk = readdirSync(dl).find(f => f.endsWith(".zip")) || ""; }
  ok(!!bk, "backup downloads");
  if (bk) {
    await sleep(400); const before = await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").count(); const n=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close(); return n;`);
    const bb = readFileSync(join(dl, bk)).toString("base64");
    await ev(`const u=Uint8Array.from(atob(${JSON.stringify(bb)}),c=>c.charCodeAt(0)); document.querySelector('[data-a="restore"]').click(); const dt=new DataTransfer(); dt.items.add(new File([u],"b.zip",{type:"application/zip"})); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
    await sleep(1200); await dlgFill({}, "Restore"); await waitFor(`!document.querySelector("#busy").textContent`, 20000); await sleep(800);
    const after = await ev(`const r=indexedDB.open(localStorage.getItem("fp-db")||"field-proof"); const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const q=d.transaction("photos").objectStore("photos").count(); const n=await new Promise(o=>q.onsuccess=()=>o(q.result)); d.close(); return n;`);
    ok(before === 3 && after === 3, `restore keeps all photos (${before} -> ${after})`);
    await tap('[data-go="settings"]'); await ev(`document.querySelector('[data-sec="backup"]').open=true; return 1;`); await tap('[data-a="checkall"]'); await sleep(1500);
    ok(await ev(`return /All records check out/.test(document.querySelector("#dlg").textContent)`), "records still check out after restore"); await dlgFill({});
  }
  // a restore that stopped before switching: a half-written newer database (no "complete" mark) and a lost pointer must not win
  await ev(`const r=indexedDB.open("field-proof-r9999999999999"); r.onupgradeneeded=()=>{const d=r.result; d.createObjectStore("kv"); for(const n of ["photos","blobs","thumbs","log"]) d.createObjectStore(n,{keyPath:n==="log"?"n":"id"});};
    const d=await new Promise(o=>r.onsuccess=()=>o(r.result)); const t=d.transaction("photos","readwrite"); t.objectStore("photos").put({id:"half",job:"x",seq:1,rec:{}}); await new Promise(o=>t.oncomplete=o); d.close();
    localStorage.removeItem("fp-db"); return 1;`);
  await send("Page.reload"); await sleep(2000);
  ok(await ev(`const s=__fp.st; return s.n===3 && s.name!=="field-proof-r9999999999999" && !s.mem`), "half-finished restore + lost pointer: the old photos still load (" + await ev(`return __fp.st.name+" / "+__fp.st.n`) + ")");
  await ev(`indexedDB.deleteDatabase("field-proof-r9999999999999"); return 1;`);
  // another copy upgrading the storage: this page steps aside and says reload, never drops to memory-only
  await ev(`const r=indexedDB.open(__fp.st.name, __fp.st.ver+1); r.onupgradeneeded=()=>{}; window.__up=await new Promise(o=>{r.onsuccess=()=>{r.result.close(); o(1);}; r.onerror=()=>o(0);}); return 1;`); await sleep(600);
  ok(await ev(`return window.__up===1 && __fp.st.stale===true && __fp.st.mem===false && /updated in another tab/.test(document.body.textContent)`), "storage upgrade elsewhere: shows reload, not memory-only");
  ok(await ev(`try { await __fp.put("x",1); return false; } catch(e){ return /Reload/.test(e.message); }`), "after stepping aside, nothing is saved to memory by mistake");
  await send("Page.reload"); await sleep(2000);
  ok(await ev(`const s=__fp.st; return s.n===3 && !s.stale && !s.mem`), "after reload it opens the upgraded storage with all photos");
  // a booby-trapped backup: an id that tries to sneak in code
  const evil = '"><img src=x onerror="window.__pwn=1">';
  await ev(`const E=${JSON.stringify(evil)}; const now=Date.now();
    const B={app:"Field Proof",kind:"backup",version:"1",made:now,settings:{},jobs:[{id:E,name:"Trap "+E,stages:[{id:E,name:E,shots:[{id:E,t:E}]}],vals:{[E]:E},t:now}],
      photos:[{id:E,job:E,stage:E,shot:E,seq:1,at:now,thumb:"javascript:alert(1)",rec:{seq:1,at:now,img:"x",job:{name:E}}}],log:[],meta:{seq:1}};
    const z=window.__fp.zip([{name:"backup.json",data:JSON.stringify(B)},{name:"blobs/"+E+".img",data:new Uint8Array([1,2,3])}]);
    document.querySelector('[data-go="settings"]').click(); await new Promise(r=>setTimeout(r,400)); document.querySelector('[data-a="restore"]').click();
    const dt=new DataTransfer(); dt.items.add(new File([z],"evil.zip",{type:"application/zip"})); const i=document.querySelector("#pick"); i.files=dt.files; i.dispatchEvent(new Event("change",{bubbles:true})); return 1;`);
  await sleep(1200); const evDlg = await ev(`return document.querySelector("#dlg").open ? document.querySelector("#dlg").textContent : ""`);
  if (/Restore this backup/.test(evDlg || "")) { await dlgFill({}, "Restore"); await waitFor(`!document.querySelector("#busy").textContent`, 20000); }
  for (const h of ["", "trash"]) { await ev(`location.hash=${JSON.stringify(h)}; await new Promise(r=>setTimeout(r,500)); const c=document.querySelector(".card"); if(c && !${JSON.stringify(h)}) c.click(); await new Promise(r=>setTimeout(r,600)); return 1;`); }
  ok(await ev(`return !window.__pwn && !document.querySelector("img[onerror]") && __fp.st.jobs.every(j=>/^[\\w-]*$/.test(j)) && __fp.st.n===0`) && /1 damaged entry will be skipped/.test(evDlg), "booby-trapped backup: ids cleaned, bad photo skipped, no code ran");
  // look: hi-vis theme + dark
  await ev(`document.documentElement.setAttribute("data-theme","dark"); location.hash=""; await new Promise(r=>setTimeout(r,500)); return 1;`); await shot("jobs-dark");
  // 360px-wide phone: nothing wider than the screen
  await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  for (const h of ["", "settings", "verify"]) { await ev(`location.hash=${JSON.stringify(h)}; await new Promise(r=>setTimeout(r,500)); return 1;`);
    ok(await ev(`return document.documentElement.scrollWidth<=360`), `no sideways scroll at 360px on #${h || "jobs"}`); }
  await ev(`document.querySelector(".card")&&document.querySelector(".card").click(); await new Promise(r=>setTimeout(r,600)); return 1;`);
  ok(await ev(`return document.documentElement.scrollWidth<=360`), "no sideways scroll at 360px on a job");
  await shot("job-360");
  console.log("page errors:", errors.length);
}
ws.close(); bws.close(); br.kill(); srv.close(); await sleep(800); try { rmSync(prof, { recursive: true, force: true }); } catch { }
