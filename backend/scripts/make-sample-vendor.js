import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, '..', '..', 'samples', 'sample-vendor-northwind.pdf');

const sections = [
  [
    '1. PARTIES',
    'This Vendor Services Agreement (the "Agreement") is made on February 10, 2026, between Northwind Facility Services LLC, a limited liability company with offices at 48 Industrial Road, Naperville, Illinois ("Vendor"), and Brightwave Analytics Inc., a corporation with offices at 125 Harbor Street, Springfield, Illinois ("Client").',
  ],
  [
    '2. SERVICES',
    'Vendor shall provide commercial cleaning and facility maintenance services at Client\'s Springfield office, five (5) days per week, as further described in Schedule A.',
  ],
  [
    '3. TERM',
    'The initial term of this Agreement is three (3) years, commencing on March 1, 2026 (the "Start Date") and ending on February 28, 2029, unless terminated earlier as provided in this Agreement.',
  ],
  [
    '4. FEES',
    'Client shall pay Vendor a service fee of USD $2,800.00 per month during the first year of the term. Invoices are issued monthly and are payable within thirty (30) days of receipt. Overdue amounts accrue interest at 1.5% per month.',
  ],
  [
    '5. ANNUAL FEE ADJUSTMENT',
    'On each anniversary of the Start Date, the monthly service fee shall increase by five percent (5%) over the monthly fee in effect during the immediately preceding twelve (12) months.',
  ],
  [
    '6. RENEWAL',
    'After the initial term, this Agreement renews automatically for successive one (1) year terms unless either party gives written notice of non-renewal at least sixty (60) days before the end of the then-current term. The annual fee adjustment in Section 5 continues to apply during renewal terms.',
  ],
  [
    '7. TERMINATION FOR CONVENIENCE',
    'Either party may terminate this Agreement for any reason by giving ninety (90) days written notice. Client shall pay for services performed through the termination date.',
  ],
  [
    '8. INSURANCE',
    'Vendor shall maintain commercial general liability insurance of at least USD $2,000,000 per occurrence and workers\' compensation insurance as required by law.',
  ],
  [
    '9. LIMITATION OF LIABILITY',
    'Vendor\'s total liability under this Agreement shall not exceed the fees paid by Client in the twelve (12) months preceding the claim.',
  ],
  [
    '10. CONFIDENTIALITY',
    'Each party shall keep the other party\'s non-public information confidential during the term and for two (2) years afterwards.',
  ],
  [
    '11. GOVERNING LAW',
    'This Agreement is governed by the laws of the State of Illinois and is the entire agreement between the parties.',
  ],
];

const doc = new PDFDocument({ size: 'LETTER', margin: 72 });
const stream = fs.createWriteStream(outPath);
doc.pipe(stream);

doc.font('Helvetica-Bold').fontSize(18).text('VENDOR SERVICES AGREEMENT', { align: 'center' });
doc.moveDown(0.5);
doc.font('Helvetica-Oblique').fontSize(9).text('Fictional sample document for software testing only.', { align: 'center' });
doc.moveDown(1.5);

for (const [title, body] of sections) {
  doc.font('Helvetica-Bold').fontSize(11).text(title);
  doc.font('Helvetica').fontSize(11).text(body, { align: 'justify' });
  doc.moveDown();
}

doc.moveDown();
doc.font('Helvetica-Bold').text('SIGNATURES');
doc.moveDown(0.5);
doc.font('Helvetica').text('Vendor: Northwind Facility Services LLC     By: Marcus Hale, Managing Director');
doc.moveDown(0.5);
doc.text('Client: Brightwave Analytics Inc.     By: Priya Raman, Chief Executive Officer');

doc.end();

stream.on('finish', () => console.log('Created', outPath));
