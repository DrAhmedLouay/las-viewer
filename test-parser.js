const fs = require('fs');
const parserCode = fs.readFileSync('/Users/ahmedlouay/Documents/antigravity/Ahmed_Antigravity/lidar-viewer/las-parser.js', 'utf-8');
global.window = {};
eval(parserCode);

const content = fs.readFileSync('/Users/ahmedlouay/Documents/antigravity/Ahmed_Antigravity/lidar-viewer/sample.las');
const result = window.LASParser.parse(content.buffer);

console.log('=== PARSE RESULT ===');
console.log('Header:', JSON.stringify(result.header, null, 2));
console.log('VLRs:', result.vlrs.length);
console.log('Points:', result.points.length);
console.log('Stats:', JSON.stringify(result.stats, null, 2));
if (result.points.length > 0) {
    console.log('First point:', result.points[0]);
}