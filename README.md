# Photo Packet

[Open Photo Packet](https://genomics-dot.github.io/photo-packet/) on your phone or computer. Turn photos into a captioned PDF under a file-size limit. [View the two-page sample PDF](examples/moving-expenses.pdf) to see three captioned receipts, or choose **Try an example** in the app to edit the same packet.

Moving into a rental? [Make a move-in photo report](#make-a-move-in-photo-report). For a repair request, put an overview and a close-up on the same page. For expenses, label each receipt before exporting.

1. Add JPG, PNG or WebP photos and type the captions you want printed.
2. Put them in order, choose one, two or four per page, and enter your limit in decimal MB.
3. Create the PDF and review the exported pages. The app checks the bytes of the finished file before enabling download. When the lowest quality setting still exceeds your limit, it offers a clear error.

The app works entirely in your browser. There are no dependencies, analytics, accounts or file uploads. The initial site request goes to GitHub Pages. After loading, the editor and exporter work offline in the open tab. Closing or reloading the tab clears your work. Keep your original photos separately.

Exports contain US Letter pages with photos and captions rendered together as images. They do not preserve original image metadata, provide searchable text, or certify when pictures were taken. The first release accepts up to 40 photos. HEIC images need conversion to JPG or PNG first.

## Make a move-in photo report

A close-up of a scratch is easier to place when the reader can also see the room. Take both views and keep the original photos. In the report, put the wide shot first and the detail next. Here is an example pair of captions:

| Photo | Example caption |
| --- | --- |
| Room view | Kitchen, facing the sink. The cabinet under the left basin is shown below. |
| Close-up | Lower left cabinet door. The finish is chipped along the bottom edge near the hinge. |

[Open the photo editor](https://genomics-dot.github.io/photo-packet/), enter a report title with your walkthrough date, and choose **2 photos per page**. Add your photos, caption them and use **Earlier** or **Later** to keep each pair together.

Enter the attachment limit shown by your recipient, then choose **Create PDF**. Open **Review exported pages** and check that the detail is visible. If a mark looks too small, switch to **1 photo per page** and export again. Download the PDF before closing the tab. You choose when and how to send it.

## Run locally

From this repository, run `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://localhost:8000`. The application consists of `index.html`, `style.css`, `app.js` and `packet.js`.

## Why this exists

People have described manually laying out photo collections in Pages and Google Docs, exporting them and then trying to reduce the PDF size. Wisconsin's consumer agency also recommends taking detailed photos before a rental walkthrough. These examples motivated the caption and page-layout controls. [Photo packet workflow discussion](https://www.reddit.com/r/USCIS/comments/1bje72c/) · [Wisconsin renter guidance](https://datcp.wi.gov/Pages/News_Media/20170727RentalMoving.aspx)
