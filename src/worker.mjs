import { PDFDocument } from 'pdf-lib';
import { inspectPdf } from './measure.mjs';

self.onmessage = async ({ data }) => {
  try {
    let bytes;
    if (data.demo) {
      const demo = await PDFDocument.create();
      demo.addPage([612, 792]);
      demo.addPage([612, 792]);
      demo.addPage([612, 780]);
      bytes = await demo.save();
    } else {
      bytes = new Uint8Array(data.buffer);
    }
    self.postMessage({ pages: await inspectPdf(bytes, data.box) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'The PDF could not be checked.' });
  }
};
