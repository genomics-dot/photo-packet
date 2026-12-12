// Generate the public example from the same user flow as the live app.
const fs = require("node:fs/promises");
const {chromium} = require("playwright");
const {PDFDocument} = require("pdf-lib");

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:8000");
    await page.getByRole("button",{name:"Try an example"}).click();
    await page.getByRole("button",{name:"Create PDF"}).click();
    const download = page.getByRole("link",{name:"Download PDF"});
    await download.waitFor();
    const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
    const stream = await file.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    const doc = await PDFDocument.load(bytes);
    if (doc.getPageCount() !== 2 || bytes.length > 2000000) {
      throw new Error("Unexpected page count or PDF size.");
    }
    await fs.mkdir("examples",{recursive:true});
    await fs.writeFile("examples/moving-expenses.pdf",bytes);
    console.log("Exported " + doc.getPageCount() + " pages, " + bytes.length + " bytes.");
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
