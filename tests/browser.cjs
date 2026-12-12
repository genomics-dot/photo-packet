const assert = require("node:assert/strict");
const {chromium, webkit} = require("playwright");
const {PDFDocument} = require("pdf-lib");

async function check(engine, width) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({viewport:{width,height:850}});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("http://127.0.0.1:8000");
    assert(await page.getByText("Create PDF",{exact:true}).isDisabled());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const requests = [];
    page.on("request", req => {
      if (/^https?:/.test(req.url())) requests.push(req.url());
    });
    // Block network transports while allowing local blob URLs used by the editor.
    await page.context().route(/^https?:\/\//, route => route.abort("internetdisconnected"));
    page.on("console", msg => {
      if (msg.type() === "error") console.error(engine.name(), msg.text());
    });
    await page.getByText("Try an example").click();
    await page.getByLabel("Caption for photo 3").waitFor();
    await page.getByLabel("Caption for photo 1").fill("書類 — créance");
    await page.getByText("Later",{exact:true}).first().click();
    assert.equal(await page.getByLabel("Caption for photo 2").inputValue(),"書類 — créance");
    const exportButton = page.getByText("Create PDF",{exact:true});
    await exportButton.click();
    const download = page.getByText("Download PDF",{exact:true});
    await download.waitFor({timeout:12000}).catch(async error => { throw new Error((await page.locator("#status").innerText()) + "\n" + error.message); });
    const [file] = await Promise.all([page.waitForEvent("download"),download.click()]);
    const stream = await file.createReadStream();
    const chunks=[];
    for await (const chunk of stream) chunks.push(chunk);
    const bytes=Buffer.concat(chunks);
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(),2);
    assert.equal(pdf.getPage(0).getWidth(),612);
    assert(bytes.length <= 2_000_000);
    assert((await page.locator("#size").textContent()).includes(bytes.length.toLocaleString("en-US")));
    const image = await page.evaluate(() => {
      const c=document.createElement("canvas"); c.width=c.height=120;
      const ctx=c.getContext("2d");ctx.fillStyle="red";ctx.fillRect(0,0,120,120);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.locator("#files").setInputFiles({name:"actual-image.png",mimeType:"image/png",buffer:Buffer.from(image,"base64")});
    await page.getByLabel("Caption for photo 4").waitFor();
    assert(!(await download.isVisible()));
    await page.getByText("Remove",{exact:true}).first().click();
    await page.getByLabel("Photos per page").selectOption("4");
    await page.getByLabel("Limit in MB").fill("0.05");
    await exportButton.click();
    await download.waitFor();
    assert.equal(await page.locator("#pages img").count(),1);
    assert.equal(await page.evaluate(async () => {
      const src=document.querySelector("#pages img").src; const img=await picture(src);
      const c=document.createElement("canvas"); c.width=img.width;c.height=img.height;
      const ctx=c.getContext("2d"); ctx.drawImage(img,0,0);
      const p=ctx.getImageData(Math.floor(c.width*.27),Math.floor(c.height*.70),1,1).data;
      return p[0]>180 && p[1]<90;
    }),true);
    await page.getByLabel("Limit in MB").fill("0.001");
    assert(!(await download.isVisible()));
    await exportButton.click();
    assert(!(await download.isVisible()));
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log(engine.name(),width+"px",pdf.getPageCount()+" page offline PDF",bytes.length+" bytes; file import, caption order, size checks and image position passed");
  } finally { await browser.close(); }
}

(async () => { await check(chromium,1050); await check(webkit,390); })().catch(error => { console.error(error); process.exitCode=1; });
