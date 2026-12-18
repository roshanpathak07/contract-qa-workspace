import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, '..', '..', 'samples', 'sample-lease-acme.pdf');

const sections = [
  [
    '1. PARTIES',
    'This Commercial Lease Agreement (the "Lease") is made on December 1, 2025, between Maple Street Properties LLC, a limited liability company with offices at 200 Main Street, Springfield, Illinois ("Landlord"), and Brightwave Analytics Inc., a corporation with offices at 125 Harbor Street, Springfield, Illinois ("Tenant").',
  ],
  [
    '2. PREMISES',
    'Landlord leases to Tenant Suite 400, located at 125 Harbor Street, Springfield, Illinois, consisting of approximately 2,500 square feet of office space (the "Premises").',
  ],
  [
    '3. TERM',
    'The initial term of this Lease is five (5) years, commencing on January 1, 2026 (the "Commencement Date") and ending on December 31, 2030, unless terminated earlier or renewed as provided in this Lease.',
  ],
  [
    '4. BASE RENT',
    'Tenant shall pay Landlord base rent of USD $4,500.00 per month during the first year of the term. Rent is due in advance on the first day of each calendar month. Late payments incur a fee of 5% of the overdue amount if not received within five (5) days of the due date.',
  ],
  [
    '5. ANNUAL ESCALATION',
    'On each anniversary of the Commencement Date, base rent shall increase by three percent (3%) over the base rent in effect during the immediately preceding twelve (12) months.',
  ],
  [
    '6. SECURITY DEPOSIT',
    'Upon signing, Tenant shall deposit USD $9,000.00 with Landlord as security for Tenant\'s obligations. The deposit is returned within thirty (30) days after the end of the term, less any lawful deductions.',
  ],
  [
    '7. RENEWAL OPTION',
    'Tenant may renew this Lease for two (2) additional terms of three (3) years each by giving Landlord written notice at least one hundred eighty (180) days before the end of the then-current term. Base rent during each renewal term continues to increase by three percent (3%) annually, as described in Section 5.',
  ],
  [
    '8. TAXES AND OPERATING EXPENSES',
    'Tenant shall pay its proportionate share (approximately 12.5%) of real estate taxes, building insurance and common-area maintenance costs, billed quarterly based on Landlord\'s reasonable estimates.',
  ],
  [
    '9. MAINTENANCE AND REPAIRS',
    'Landlord is responsible for the roof, structure and building systems. Tenant is responsible for interior maintenance of the Premises and for any damage caused by Tenant or its invitees.',
  ],
  [
    '10. INSURANCE',
    'Tenant shall maintain commercial general liability insurance of at least USD $1,000,000 per occurrence and shall name Landlord as an additional insured.',
  ],
  [
    '11. ASSIGNMENT AND SUBLETTING',
    'Tenant may not assign this Lease or sublet any part of the Premises without Landlord\'s prior written consent, which shall not be unreasonably withheld.',
  ],
  [
    '12. DEFAULT AND TERMINATION',
    'If Tenant fails to pay rent within ten (10) days after written notice, or breaches any other obligation and does not cure within thirty (30) days after written notice, Landlord may terminate this Lease and pursue its legal remedies. Either party may terminate this Lease early only as expressly stated in this Lease.',
  ],
  [
    '13. GOVERNING LAW',
    'This Lease is governed by the laws of the State of Illinois and is the entire agreement between the parties.',
  ],
];

const doc = new PDFDocument({ size: 'LETTER', margin: 72 });
const stream = fs.createWriteStream(outPath);
doc.pipe(stream);

doc.font('Helvetica-Bold').fontSize(18).text('COMMERCIAL LEASE AGREEMENT', { align: 'center' });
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
doc.font('Helvetica').text('Landlord: Maple Street Properties LLC     By: Dana Whitfield, Managing Member');
doc.moveDown(0.5);
doc.text('Tenant: Brightwave Analytics Inc.     By: Priya Raman, Chief Executive Officer');

doc.end();

stream.on('finish', () => console.log('Created', outPath));
