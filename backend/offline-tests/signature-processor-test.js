const assert = require('assert');
const sharp = require('sharp');
const { processSignature, sniffMime } = require('../lib/signatureProcessor');

async function createSvgFixture({ bg = '#FFFFFF', stroke = '#000000', strokeWidth = 3, gradient = false, noise = false, blank = false, solidDark = false }) {
  let svg = `<svg width="800" height="400" xmlns="http://www.w3.org/2000/svg">`;
  if (gradient) {
    svg += `<defs><linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#706855;stop-opacity:1" />
    </linearGradient></defs>
    <rect width="800" height="400" fill="url(#grad)" />`;
  } else if (solidDark) {
    svg += `<rect width="800" height="400" fill="#201a15" />`;
  } else {
    svg += `<rect width="800" height="400" fill="${bg}" />`;
  }

  if (!blank && !solidDark) {
    // Signature stroke (flourish/loops)
    svg += `<path d="M 100 220 Q 180 80 250 200 T 380 180 Q 420 280 480 150 Q 550 120 620 230 C 670 270 700 240 720 190" stroke="${stroke}" stroke-width="${strokeWidth}" fill="none" stroke-linecap="round" />`;
    svg += `<path d="M 150 240 L 680 235" stroke="${stroke}" stroke-width="${Math.max(1, strokeWidth - 1)}" fill="none" />`;
  }

  svg += `</svg>`;
  return sharp(Buffer.from(svg)).jpeg().toBuffer();
}

async function runTests() {
  console.log('--- Testing signatureProcessor ---');

  // Test 1: Even light signature
  console.log('1. Even light on white paper...');
  const evenLight = await createSvgFixture({ bg: '#FDFDFD', stroke: '#111111', strokeWidth: 4 });
  const res1 = await processSignature(evenLight, { inkColor: '#1b2a4a' });
  assert.strictEqual(res1.height, 240, 'Height should be 240');
  assert.ok(res1.width > 200, 'Width should be proportional');
  assert.strictEqual(res1.inkColor, '#1b2a4a');
  // Check transparency of background
  const meta1 = await sharp(res1.buffer).metadata();
  assert.strictEqual(meta1.channels, 4, 'Output must have alpha channel');
  const raw1 = await sharp(res1.buffer).raw().toBuffer();
  let transparentPixels = 0;
  for (let i = 0; i < raw1.length; i += 4) {
    if (raw1[i + 3] === 0) transparentPixels++;
  }
  const transRatio = transparentPixels / (raw1.length / 4);
  console.log(`   Background transparency: ${(transRatio * 100).toFixed(1)}%`);
  assert.ok(transRatio >= 0.85, 'Background should be mostly transparent');

  // Test 2: Strong shadow / gradient across the page
  console.log('2. Strong shadow / lighting gradient across paper...');
  const shadowed = await createSvgFixture({ gradient: true, stroke: '#080808', strokeWidth: 3 });
  const res2 = await processSignature(shadowed);
  assert.ok(res2.buffer.length > 0, 'Shadowed image processed successfully');

  // Test 3: Yellowish paper
  console.log('3. Yellowish aged paper...');
  const yellowPaper = await createSvgFixture({ bg: '#EFE7CC', stroke: '#151515', strokeWidth: 3 });
  const res3 = await processSignature(yellowPaper);
  assert.ok(res3.buffer.length > 0, 'Yellowish paper processed successfully');

  // Test 4: Thin pen strokes
  console.log('4. Thin pen stroke...');
  const thinPen = await createSvgFixture({ bg: '#FFFFFF', stroke: '#222222', strokeWidth: 2 });
  const res4 = await processSignature(thinPen, { thickness: 1.2 });
  assert.ok(res4.buffer.length > 0, 'Thin pen processed successfully');

  // Test 5: Thick marker
  console.log('5. Thick marker...');
  const thickMarker = await createSvgFixture({ bg: '#FFFFFF', stroke: '#050505', strokeWidth: 7 });
  const res5 = await processSignature(thickMarker);
  assert.ok(res5.buffer.length > 0, 'Thick marker processed successfully');

  // Test 6: Blank image rejected
  console.log('6. Blank image rejected...');
  const blank = await createSvgFixture({ blank: true });
  let rejectedBlank = false;
  try {
    await processSignature(blank);
  } catch (e) {
    rejectedBlank = true;
    console.log('   Blank rejected as expected:', e.message);
  }
  assert.ok(rejectedBlank, 'Blank image must be rejected');

  // Test 7: Dark desk / noisy image rejected
  console.log('7. Solid dark desk photo rejected...');
  const darkDesk = await createSvgFixture({ solidDark: true });
  let rejectedDesk = false;
  try {
    await processSignature(darkDesk);
  } catch (e) {
    rejectedDesk = true;
    console.log('   Dark desk rejected as expected:', e.message);
  }
  assert.ok(rejectedDesk, 'Solid dark photo must be rejected');

  // Test 8: Magic bytes sniffing & invalid mime rejection
  console.log('8. Magic bytes check...');
  assert.strictEqual(sniffMime(Buffer.from('not an image')), null);
  assert.strictEqual(sniffMime(evenLight), 'jpeg');
  let rejectedBadMime = false;
  try {
    await processSignature(Buffer.from('Hello world! Not an image file.'));
  } catch (e) {
    rejectedBadMime = true;
    console.log('   Bad file format rejected:', e.message);
  }
  assert.ok(rejectedBadMime, 'Invalid file format must be rejected');

  console.log('✅ ALL SIGNATURE PROCESSOR TESTS PASSED!');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

