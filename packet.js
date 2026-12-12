"use strict";

// Each PDF page embeds the exact JPEG shown in the export preview.
function makePdf(pages, width, height) {
  const chunks = [];
  const offsets = [0];
  let length = 0;
  function write(value) {
    const chunk = typeof value === "string" ? new TextEncoder().encode(value) : value;
    chunks.push(chunk);
    length += chunk instanceof Blob ? chunk.size : chunk.length;
  }
  function object(number, ...parts) {
    offsets[number] = length;
    write(number + " 0 obj\n");
    parts.forEach(write);
    write("\nendobj\n");
  }
  write("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, i) => (3 + 3 * i) + " 0 R").join(" ");
  object(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + kids + "] >>");
  pages.forEach((jpeg, i) => {
    const id = 3 + 3 * i;
    object(id, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Photo " + (id+1) + " 0 R >> >> /Contents " + (id+2) + " 0 R >>");
    object(id+1, "<< /Type /XObject /Subtype /Image /Width " + width + " /Height " + height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpeg.size + " >>\nstream\n", jpeg, "\nendstream");
    const draw = "q\n612 0 0 792 0 0 cm\n/Photo Do\nQ\n";
    object(id+2, "<< /Length " + draw.length + " >>\nstream\n", draw, "endstream");
  });
  const xref = length;
  write("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  offsets.slice(1).forEach(n => write(String(n).padStart(10, "0") + " 00000 n \n"));
  write("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
  return new Blob(chunks, {type:"application/pdf"});
}

function picture(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The browser could not decode that image."));
    image.src = url;
  });
}

function jpeg(canvas, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob && blob.type === "image/jpeg") resolve(blob);
    else reject(new Error("JPEG export is unavailable in this browser."));
  }, "image/jpeg", quality));
}

function wrapped(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.trim().split(/\s+/u)) {
    if (line && ctx.measureText(line + " " + word).width > width) {
      lines.push(line);
      line = "";
    }
    if (line) line += " ";
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > width) {
        lines.push(line);
        line = "";
      }
      line += character;
    }
  }
  lines.push(line);
  return lines;
}

async function renderPage(items, start, perPage, title, page, count, width, quality) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width * 792 / 612);
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / 612, canvas.height / 792);
  ctx.fillStyle = "white";
  ctx.fillRect(0,0,612,792);
  ctx.fillStyle = "#182b21";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(title || "Photo report", 30, 38, 552);
  ctx.fillStyle = "#485849";
  ctx.font = "11px sans-serif";
  ctx.fillText("Page " + page + " of " + count, 30, 766);
  const columns = perPage === 4 ? 2 : 1;
  const rows = Math.ceil(perPage / columns);
  const cellW = (552 - (columns-1) * 14) / columns;
  const cellH = (685 - (rows-1) * 14) / rows;
  for (let i=0; i<items.length; i++) {
    const item = items[i];
    const image = await picture(item.url);
    const x = 30 + (i % columns) * (cellW+14);
    const y = 56 + Math.floor(i / columns) * (cellH+14);
    ctx.font = "12px sans-serif";
    const lines = wrapped(ctx, (start+i+1) + ". " + item.caption, cellW);
    const imageH = cellH - 12 - lines.length * 16;
    const fit = Math.min(cellW / image.width, imageH / image.height);
    const w = image.width * fit, h = image.height * fit;
    ctx.fillStyle = "#f4f4ef";
    ctx.fillRect(x,y,cellW,imageH);
    ctx.drawImage(image, x+(cellW-w)/2, y+(imageH-h)/2, w,h);
    ctx.fillStyle = "#182b21";
    lines.forEach((line, j) => ctx.fillText(line, x, y+imageH+17+j*16));
  }
  try { return await jpeg(canvas, quality); }
  finally { canvas.width = canvas.height = 1; }
}

async function buildPacket(items, perPage, title, maxBytes, progress) {
  const count = Math.ceil(items.length / perPage);
  const settings = [[1530,.88],[1224,.77],[1020,.64],[816,.51],[612,.42]];
  for (const [width, quality] of settings) {
    const pages = [];
    let imageBytes = 0;
    for (let first=0; first<items.length; first+=perPage) {
      progress("Preparing page " + (pages.length+1) + " of " + count + "…");
      const blob = await renderPage(items.slice(first,first+perPage),first,perPage,title,pages.length+1,count,width,quality);
      pages.push(blob);
      imageBytes += blob.size;
      if (imageBytes > maxBytes) break;
    }
    if (pages.length === count && imageBytes <= maxBytes) {
      const pdf = makePdf(pages,width,Math.round(width * 792 / 612));
      if (pdf.size <= maxBytes) return {pdf,pages};
    }
  }
  throw new Error("This packet exceeds the limit at the smallest export setting. Increase the limit, fit more photos per page, or remove photos.");
}
