const fs = require('fs');

// Create a simple LAS 1.2 file with sample points
function createSampleLAS() {
    const header = {
        fileSignature: 'LASF',
        fileSourceID: 1,
        globalEncoding: 0,
        projectID: '00000000-0000-0000-0000-000000000000',
        versionMajor: 1,
        versionMinor: 2,
        systemIdentifier: 'LiDAR Viewer Sample Generator',
        generatingSoftware: 'Test Generator v1.0',
        fileCreationDay: new Date().getDate(),
        fileCreationYear: new Date().getFullYear(),
        headerSize: 227,
        offsetToPointData: 0, // will be calculated
        numberOfVLRs: 0,
        pointDataFormatID: 2, // Format 2: XYZ + Intensity + RGB
        pointDataRecordLength: 26,
        legacyNumberOfPointRecords: 1000,
        legacyNumberOfPointsByReturn: [1000, 0, 0, 0, 0],
        scaleFactorX: 0.01,
        scaleFactorY: 0.01,
        scaleFactorZ: 0.01,
        offsetX: 500000,
        offsetY: 4000000,
        offsetZ: 100,
        maxX: 500100,
        minX: 499900,
        maxY: 4000100,
        minY: 3999900,
        maxZ: 200,
        minZ: 50
    };

    // Generate sample points
    const points = [];
    for (let i = 0; i < 1000; i++) {
        points.push({
            x: 500000 + Math.random() * 200,
            y: 4000000 + Math.random() * 200,
            z: 100 + Math.random() * 100,
            intensity: Math.floor(Math.random() * 65535),
            returnNumber: 1,
            numberOfReturns: 1,
            scanDirectionFlag: 0,
            edgeOfFlightLine: 0,
            classification: Math.floor(Math.random() * 6), // 0-5
            scanAngleRank: Math.floor(Math.random() * 60) - 30,
            userData: 0,
            pointSourceID: 1,
            red: Math.floor(Math.random() * 65535),
            green: Math.floor(Math.random() * 65535),
            blue: Math.floor(Math.random() * 65535)
        });
    }

    // Create buffer
    const headerSize = 227;
    const vlrSize = 0;
    const pointRecordLength = 26; // Format 2
    const numPoints = 1000;
    const dataSize = numPoints * 26;

    header.offsetToPointData = headerSize + vlrSize;
    const totalSize = header.offsetToPointData + numPoints * 26;

    const buffer = Buffer.alloc(totalSize);
    let offset = 0;

    // Write header
    buffer.write('LASF', offset); offset += 4;
    buffer.writeUInt16LE(1, offset); offset += 2; // fileSourceID
    buffer.writeUInt16LE(0, offset); offset += 2; // globalEncoding
    
    // Project ID (16 bytes zeros)
    for (let i = 0; i < 16; i++) buffer.writeUInt8(0, offset++);
    
    buffer.writeUInt8(1, offset++); // versionMajor
    buffer.writeUInt8(2, offset++); // versionMinor
    
    // System identifier (32 bytes)
    const sysId = 'LiDAR Viewer Sample Generator';
    for (let i = 0; i < 32; i++) {
        buffer.writeUInt8(i < sysId.length ? sysId.charCodeAt(i) : 0, offset++);
    }
    
    // Generating software (32 bytes)
    const genSoft = 'Test Generator v1.0';
    for (let i = 0; i < 32; i++) {
        buffer.writeUInt8(i < genSoft.length ? genSoft.charCodeAt(i) : 0, offset++);
    }
    
    buffer.writeUInt16LE(new Date().getDate(), offset); offset += 2; // day
    buffer.writeUInt16LE(new Date().getFullYear(), offset); offset += 2; // year
    buffer.writeUInt16LE(227, offset); offset += 2; // headerSize
    buffer.writeUInt32LE(227, offset); offset += 4; // offsetToPointData
    buffer.writeUInt32LE(0, offset); offset += 4; // numberOfVLRs
    buffer.writeUInt8(2, offset++); // pointDataFormatID (2 = with RGB)
    buffer.writeUInt16LE(26, offset); offset += 2; // pointDataRecordLength
    buffer.writeUInt32LE(1000, offset); offset += 4; // legacyNumberOfPointRecords
    
    // legacyNumberOfPointsByReturn (5 * 4 bytes)
    for (let i = 0; i < 5; i++) {
        buffer.writeUInt32LE(i === 0 ? 1000 : 0, offset); offset += 4;
    }
    
    // Scale factors (3 * 8 bytes)
    buffer.writeDoubleLE(0.01, offset); offset += 8;
    buffer.writeDoubleLE(0.01, offset); offset += 8;
    buffer.writeDoubleLE(0.01, offset); offset += 8;
    
    // Offsets (3 * 8 bytes)
    buffer.writeDoubleLE(500000, offset); offset += 8;
    buffer.writeDoubleLE(4000000, offset); offset += 8;
    buffer.writeDoubleLE(100, offset); offset += 8;
    
    // Max/Min (6 * 8 bytes)
    buffer.writeDoubleLE(500100, offset); offset += 8;
    buffer.writeDoubleLE(499900, offset); offset += 8;
    buffer.writeDoubleLE(4000100, offset); offset += 8;
    buffer.writeDoubleLE(3999900, offset); offset += 8;
    buffer.writeDoubleLE(200, offset); offset += 8;
    buffer.writeDoubleLE(50, offset); offset += 8;

    // Write point data
    for (let i = 0; i < 1000; i++) {
        const p = {
            x: 500000 + Math.random() * 200,
            y: 4000000 + Math.random() * 200,
            z: 100 + Math.random() * 100,
            intensity: Math.floor(Math.random() * 65535),
            returnNumber: 1,
            numberOfReturns: 1,
            scanDirectionFlag: 0,
            edgeOfFlightLine: 0,
            classification: Math.floor(Math.random() * 6),
            scanAngleRank: Math.floor(Math.random() * 60) - 30,
            userData: 0,
            pointSourceID: 1,
            red: Math.floor(Math.random() * 65535),
            green: Math.floor(Math.random() * 65535),
            blue: Math.floor(Math.random() * 65535)
        };
        
        const scale = 0.01;
        const offsetX = 500000;
        const offsetY = 4000000;
        const offsetZ = 100;
        
        const rawX = Math.round((p.x - 500000) / 0.01);
        const rawY = Math.round((p.y - 4000000) / 0.01);
        const rawZ = Math.round((p.z - 100) / 0.01);
        
        buffer.writeInt32LE(rawX, offset); offset += 4;
        buffer.writeInt32LE(rawY, offset); offset += 4;
        buffer.writeInt32LE(rawZ, offset); offset += 4;
        buffer.writeUInt16LE(Math.floor(Math.random() * 65535), offset); offset += 2; // intensity
        
        // Packed byte
        const byte1 = (1 & 0x07) | ((1 & 0x07) << 3) | (0 << 6) | (0 << 7);
        buffer.writeUInt8(byte1, offset++);
        
        buffer.writeUInt8(Math.floor(Math.random() * 6), offset++); // classification
        buffer.writeInt8(Math.floor(Math.random() * 60) - 30, offset++); // scanAngleRank
        buffer.writeUInt8(0, offset++); // userData
        buffer.writeUInt16LE(1, offset); offset += 2; // pointSourceID
        
        // RGB (Format 2)
        buffer.writeUInt16LE(Math.floor(Math.random() * 65535), offset); offset += 2;
        buffer.writeUInt16LE(Math.floor(Math.random() * 65535), offset); offset += 2;
        buffer.writeUInt16LE(Math.floor(Math.random() * 65535), offset); offset += 2;
    }

    return buffer;
}

const buffer = createSampleLAS();
fs.writeFileSync('/Users/ahmedlouay/Documents/antigravity/Ahmed_Antigravity/lidar-viewer/sample.las', buffer);
console.log('Sample LAS file created:', buffer.length, 'bytes');