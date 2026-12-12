"use strict";
const el = id => document.getElementById(id);
const items = [];
const outputUrls = [];
let busy = false;
const statusText = text => { el("status").textContent = text; };
function invalidate() {
  el("result").hidden = true;
  el("preview").open = false;
  el("save").removeAttribute("href");
  el("pages").replaceChildren();
  outputUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
  statusText(items.length ? "Ready to create your PDF." : "Add photos to start.");
}
function lock(value) {
  busy = value;
  el("editor").disabled = value;
  el("make").disabled = value || !items.length;
}
function refresh() {
  invalidate();
  el("items").replaceChildren();
  items.forEach((item,index) => {
    const row = document.createElement("div");
    row.className = "row";
    const img = new Image();
    img.src = item.url;
    img.alt = "Photo " + (index+1);
    const entry = document.createElement("div");
    const label = document.createElement("label");
    label.className = "caption";
    label.textContent = "Caption for photo " + (index+1);
    const input = document.createElement("input");
    input.maxLength = 120;
    input.placeholder = "Add a caption";
    input.value = item.caption;
    input.oninput = () => { item.caption = input.value; invalidate(); };
    label.append(input);
    const actions = document.createElement("div");
    actions.className = "actions";
    function control(text, disabled, action) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.disabled = disabled;
      button.onclick = () => { action(); refresh(); };
      actions.append(button);
    }
    function move(target) {
      items.splice(index,1);
      items.splice(target,0,item);
    }
    control("Earlier",index===0,()=>move(index-1));
    control("Later",index===items.length-1,()=>move(index+1));
    control("Remove",false,()=>{ items.splice(index,1); URL.revokeObjectURL(item.url); });
    entry.append(label,actions);
    row.append(img,entry);
    el("items").append(row);
  });
  el("make").disabled = busy || !items.length;
}
async function importFile(file) {
  const original = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const image = await picture(original);
    const scale = Math.min(1,1800/Math.max(image.width,image.height));
    canvas.width = Math.max(1,Math.round(image.width*scale));
    canvas.height = Math.max(1,Math.round(image.height*scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const blob = await jpeg(canvas,.92);
    return {url:URL.createObjectURL(blob),caption:""};
  } finally {
    canvas.width = canvas.height = 1;
    URL.revokeObjectURL(original);
  }
}
el("files").onchange = async event => {
  const files = Array.from(event.target.files);
  event.target.value = "";
  if (!files.length || busy) return;
  lock(true);
  const skipped = [];
  for (const file of files) {
    if (items.length >= 40 || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
      skipped.push(file.name);
      continue;
    }
    statusText("Reading " + file.name + "…");
    try { items.push(await importFile(file)); }
    catch { skipped.push(file.name); }
  }
  refresh();
  lock(false);
  if (skipped.length) statusText("Skipped " + skipped.length + " file(s). Use readable JPG, PNG or WebP images, up to 40 photos per packet.");
};
el("example").onclick = async () => {
  if (items.length > 37 || busy) {
    statusText("The example needs three available photo slots.");
    return;
  }
  lock(true);
  try {
    const empty = !items.length;
    const samples = [["Packing tape","4.50"],["Moving boxes","12.00"],["Marker set","3.25"]];
    for (const [name,amount] of samples) {
      const c = document.createElement("canvas");
      c.width=640; c.height=420;
      const ctx = c.getContext("2d");
      ctx.fillStyle="#d9d6ca"; ctx.fillRect(0,0,640,420);
      ctx.fillStyle="white"; ctx.fillRect(60,30,520,360);
      ctx.fillStyle="#26382e"; ctx.font="bold 32px monospace"; ctx.fillText("SAMPLE RECEIPT",95,99);
      ctx.font="24px monospace"; ctx.fillText(name,95,185); ctx.fillText("Total   $"+amount,95,285);
      const file = await jpeg(c,.90);
      items.push({url:URL.createObjectURL(file),caption:name+" — $"+amount});
    }
    if (empty) el("title").value="Moving expenses";
    refresh();
  } catch { refresh(); statusText("The sample could not be generated in this browser."); }
  finally { lock(false); }
};
["title","layout","limit"].forEach(id => el(id).addEventListener("input",invalidate));
el("make").onclick = async () => {
  if (busy || !items.length) return;
  if (!el("limit").reportValidity() || !el("limit").value) {
    statusText("Enter a limit between 0.05 and 100 MB."); return;
  }
  invalidate();
  lock(true);
  try {
    const maxBytes = Math.floor(Number(el("limit").value)*1000000);
    const result = await buildPacket(items,Number(el("layout").value),el("title").value.trim(),maxBytes,statusText);
    const url = URL.createObjectURL(result.pdf);
    outputUrls.push(url);
    el("save").href = url;
    el("save").download = (el("title").value.trim().replace(/[^\p{L}\p{N}._ -]/gu,"").slice(0,65) || "Photo report")+".pdf";
    el("size").textContent = result.pages.length + (result.pages.length===1?" page":" pages") + " · " + result.pdf.size.toLocaleString() + " bytes of " + maxBytes.toLocaleString() + " allowed";
    result.pages.forEach((page,i) => {
      const img = new Image();
      img.src=URL.createObjectURL(page); outputUrls.push(img.src);
      img.alt="Exported page "+(i+1);
      img.loading="lazy"; el("pages").append(img);
    });
    el("result").hidden=false;
    statusText("Your PDF is ready.");
  } catch (error) { statusText(error.message); }
  finally { lock(false); }
};
