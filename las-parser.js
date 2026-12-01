class LASParser {
    static parse(arrayBuffer) {
        const view = new DataView(arrayBuffer);
        let offset = 0;

        // Parse public header block (227 bytes for LAS 1.0-1.3, 235 for 1.4)
        const header = this.parsePublicHeader(view, offset);
        offset += header.headerSize;

        // Parse VLRs (Variable Length Records)
        const vlrs = [];
        for (let i = 0; i < header.numberOfVLRs; i++) {
            const vlr = this.parseVLR(view, offset);
            vlrs.push(vlr);
            offset += vlr.totalSize;
        }

        // Parse point data
        const points = this.parsePoints(view, offset, header);

        return {
            header,
            vlrs,
            points,
            stats: this.calculateStats(points, header)
        };
    }

    static parsePublicHeader(view, offset) {
        const header = {};

        // File signature "LASF" (4 bytes)
        header.fileSignature = String.fromCharCode(
            view.getUint8(offset), view.getUint8(offset+1),
            view.getUint8(offset+2), view.getUint8(offset+3)
        );
        offset += 4;

        // File source ID (2 bytes)
        header.fileSourceID = view.getUint16(offset, true); offset += 2;

        // Global encoding (2 bytes)
        header.globalEncoding = view.getUint16(offset, true); offset += 2;

        // Project ID - GUID (16 bytes)
        const guidData = new Uint8Array(view.buffer, offset, 16);
        header.projectID = this.formatGUID(guidData);
        offset += 16;

        // Version major/minor (1 byte each)
        header.versionMajor = view.getUint8(offset); offset += 1;
        header.versionMinor = view.getUint8(offset); offset += 1;

        // System identifier (32 bytes)
        header.systemIdentifier = this.readString(view, offset, 32); offset += 32;

        // Generating software (32 bytes)
        header.generatingSoftware = this.readString(view, offset, 32); offset += 32;

        // File creation day/year (2 bytes each)
        header.fileCreationDay = view.getUint16(offset, true); offset += 2;
        header.fileCreationYear = view.getUint16(offset, true); offset += 2;

        // Header size (2 bytes)
        header.headerSize = view.getUint16(offset, true); offset += 2;

        // Offset to point data (4 bytes)
        header.offsetToPointData = view.getUint32(offset, true); offset += 4;

        // Number of VLRs (4 bytes)
        header.numberOfVLRs = view.getUint32(offset, true); offset += 4;

        // Point data format ID (1 byte)
        header.pointDataFormatID = view.getUint8(offset); offset += 1;

        // Point data record length (2 bytes)
        header.pointDataRecordLength = view.getUint16(offset, true); offset += 2;

        // Legacy number of point records (4 bytes)
        header.legacyNumberOfPointRecords = view.getUint32(offset, true); offset += 4;

        // Legacy number of points by return (5 * 4 bytes)
        header.legacyNumberOfPointsByReturn = [];
        for (let i = 0; i < 5; i++) {
            header.legacyNumberOfPointsByReturn.push(view.getUint32(offset, true));
            offset += 4;
        }

        // Scale factors (3 * 8 bytes)
        header.scaleFactorX = view.getFloat64(offset, true); offset += 8;
        header.scaleFactorY = view.getFloat64(offset, true); offset += 8;
        header.scaleFactorZ = view.getFloat64(offset, true); offset += 8;

        // Offsets (3 * 8 bytes)
        header.offsetX = view.getFloat64(offset, true); offset += 8;
        header.offsetY = view.getFloat64(offset, true); offset += 8;
        header.offsetZ = view.getFloat64(offset, true); offset += 8;

        // Max/Min bounds (6 * 8 bytes)
        header.maxX = view.getFloat64(offset, true); offset += 8;
        header.minX = view.getFloat64(offset, true); offset += 8;
        header.maxY = view.getFloat64(offset, true); offset += 8;
        header.minY = view.getFloat64(offset, true); offset += 8;
        header.maxZ = view.getFloat64(offset, true); offset += 8;
        header.minZ = view.getFloat64(offset, true); offset += 8;

        // LAS 1.3+ fields
        if (header.versionMinor >= 3) {
            // Start of waveform data packet record (8 bytes)
            header.startOfWaveformDataPacketRecord = view.getUint64 ? view.getUint64(offset, true) : 0;
            offset += 8;
        }

        // LAS 1.4 fields
        if (header.versionMinor >= 4) {
            // Extended number of point records (8 bytes)
            header.extendedNumberOfPointRecords = view.getUint64 ? view.getUint64(offset, true) : 0;
            offset += 8;

            // Extended number of points by return (15 * 8 bytes)
            header.extendedNumberOfPointsByReturn = [];
            for (let i = 0; i < 15; i++) {
                header.extendedNumberOfPointsByReturn.push(view.getUint64 ? view.getUint64(offset, true) : 0);
                offset += 8;
            }
        }

        return header;
    }

    static parseVLR(view, offset) {
        const vlr = {};

        // Reserved (2 bytes)
        vlr.reserved = view.getUint16(offset, true); offset += 2;

        // User ID (16 bytes)
        vlr.userID = this.readString(view, offset, 16); offset += 16;

        // Record ID (2 bytes)
        vlr.recordID = view.getUint16(offset, true); offset += 2;

        // Record length after header (2 bytes)
        vlr.recordLengthAfterHeader = view.getUint16(offset, true); offset += 2;

        // Description (32 bytes)
        vlr.description = this.readString(view, offset, 32); offset += 32;

        // VLR data
        vlr.data = new Uint8Array(view.buffer, offset, vlr.recordLengthAfterHeader);

        vlr.totalSize = 54 + vlr.recordLengthAfterHeader;

        return vlr;
    }

    static parsePoints(view, offset, header) {
        const numPoints = header.extendedNumberOfPointRecords || header.legacyNumberOfPointRecords;
        const recordLength = header.pointDataRecordLength;
        const formatID = header.pointDataFormatID;

        const points = [];
        const scaleX = header.scaleFactorX;
        const scaleY = header.scaleFactorY;
        const scaleZ = header.scaleFactorZ;
        const offsetX = header.offsetX;
        const offsetY = header.offsetY;
        const offsetZ = header.offsetZ;

        // Check if we have enough data for all points
        const totalDataNeeded = numPoints * recordLength;
        const availableData = view.byteLength - offset;
        
        if (availableData < totalDataNeeded) {
            // Adjust number of points to what's actually available
            const actualNumPoints = Math.floor(availableData / recordLength);
            console.warn(`Not enough data for ${numPoints} points. Only ${actualNumPoints} points available.`);
            numPoints = actualNumPoints;
        }

        const batchSize = 10000;
        let pointOffset = offset;

        for (let i = 0; i < numPoints; i++) {
            // Check bounds before reading each point
            if (pointOffset + recordLength > view.byteLength) {
                console.warn(`Reached end of data at point ${i}. Stopping.`);
                break;
            }
            
            const point = this.parsePointRecord(view, pointOffset, formatID, scaleX, scaleY, scaleZ, offsetX, offsetY, offsetZ);
            points.push(point);
            pointOffset += recordLength;

            if (i % batchSize === 0 && i > 0) {
                // Progress indicator for large files
            }
        }

        return points;
    }

    static parsePointRecord(view, offset, formatID, scaleX, scaleY, scaleZ, offsetX, offsetY, offsetZ) {
        const point = {};

        // Helper to check bounds
        const checkBounds = (bytes) => {
            if (offset + bytes > view.byteLength) {
                throw new Error(`Out of bounds access: need ${bytes} bytes at offset ${offset}, buffer length ${view.byteLength}`);
            }
        };

        // Common fields for all formats (first 20 bytes for format 0-5)
        // X, Y, Z (4 bytes each, int32)
        checkBounds(4); point.rawX = view.getInt32(offset, true); offset += 4;
        checkBounds(4); point.rawY = view.getInt32(offset, true); offset += 4;
        checkBounds(4); point.rawZ = view.getInt32(offset, true); offset += 4;

        // Scaled coordinates
        point.x = point.rawX * scaleX + offsetX;
        point.y = point.rawY * scaleY + offsetY;
        point.z = point.rawZ * scaleZ + offsetZ;

        // Intensity (2 bytes)
        checkBounds(2); point.intensity = view.getUint16(offset, true); offset += 2;

        // Return number, number of returns, scan direction, edge of flight line (1 byte packed)
        checkBounds(1); const byte1 = view.getUint8(offset); offset += 1;
        point.returnNumber = byte1 & 0x07;
        point.numberOfReturns = (byte1 >> 3) & 0x07;
        point.scanDirectionFlag = (byte1 >> 6) & 0x01;
        point.edgeOfFlightLine = (byte1 >> 7) & 0x01;

        // Classification (1 byte)
        checkBounds(1); point.classification = view.getUint8(offset); offset += 1;

        // Scan angle rank (1 byte, signed)
        checkBounds(1); point.scanAngleRank = view.getInt8(offset); offset += 1;

        // User data (1 byte)
        checkBounds(1); point.userData = view.getUint8(offset); offset += 1;

        // Point source ID (2 bytes)
        checkBounds(2); point.pointSourceID = view.getUint16(offset, true); offset += 2;

        // Format-specific additional fields
        // GPS time is in formats 1, 3, 4, 5
        if (formatID === 1 || formatID === 3 || formatID === 4 || formatID === 5) {
            // GPS time (8 bytes, double)
            checkBounds(8); point.gpsTime = view.getFloat64(offset, true); offset += 8;
        }

        // RGB is in formats 2, 3, 4, 5
        if (formatID >= 2 && formatID <= 5) {
            // RGB (3 * 2 bytes)
            checkBounds(2); point.red = view.getUint16(offset, true); offset += 2;
            checkBounds(2); point.green = view.getUint16(offset, true); offset += 2;
            checkBounds(2); point.blue = view.getUint16(offset, true); offset += 2;
        }

        // NIR is in formats 3, 5
        if (formatID === 3 || formatID === 5) {
            // NIR (2 bytes)
            checkBounds(2); point.nir = view.getUint16(offset, true); offset += 2;
        }

        // Format 4, 5: Wave packets (not commonly used, skipping for now)
        // Format 6-10: Extended formats with more fields

        return point;
    }

    static readString(view, offset, length) {
        const bytes = new Uint8Array(view.buffer, offset, length);
        let str = '';
        for (let i = 0; i < length; i++) {
            if (bytes[i] === 0) break;
            str += String.fromCharCode(bytes[i]);
        }
        return str.trim();
    }

    static formatGUID(bytes) {
        const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
    }

    static calculateStats(points, header) {
        if (points.length === 0) return {};

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        let sumX = 0, sumY = 0, sumZ = 0;
        let minIntensity = Infinity, maxIntensity = -Infinity;
        const classifications = {};

        for (const p of points) {
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y);
            maxY = Math.max(maxY, p.y);
            minZ = Math.min(minZ, p.z);
            maxZ = Math.max(maxZ, p.z);

            sumX += p.x;
            sumY += p.y;
            sumZ += p.z;

            minIntensity = Math.min(minIntensity, p.intensity);
            maxIntensity = Math.max(maxIntensity, p.intensity);

            const cls = LASParser.classificationNames[p.classification] || `Class ${p.classification}`;
            classifications[cls] = (classifications[cls] || 0) + 1;
        }

        const n = points.length;
        return {
            pointCount: n,
            bounds: { minX, maxX, minY, maxY, minZ, maxZ },
            center: { x: sumX/n, y: sumY/n, z: sumZ/n },
            intensity: { min: minIntensity, max: maxIntensity, avg: points.reduce((s,p)=>s+p.intensity,0)/n },
            classifications
        };
    }
}

LASParser.pointFormatNames = {
    0: 'Format 0: X,Y,Z,Intensity,Return,Classification,ScanAngle,PointSourceID',
    1: 'Format 1: Format 0 + GPS Time',
    2: 'Format 2: Format 0 + RGB',
    3: 'Format 3: Format 1 + RGB',
    4: 'Format 4: Format 1 + Wave Packets',
    5: 'Format 5: Format 3 + Wave Packets',
    6: 'Format 6: Format 0 + GPS Time (LAS 1.4)',
    7: 'Format 7: Format 1 + RGB (LAS 1.4)',
    8: 'Format 8: Format 2 + NIR (LAS 1.4)',
    9: 'Format 9: Format 3 + NIR (LAS 1.4)',
    10: 'Format 10: Format 6 + Wave Packets (LAS 1.4)'
};

LASParser.pointFormatSizes = {
    0: 20, 1: 28, 2: 26, 3: 34, 4: 58, 5: 66,
    6: 30, 7: 36, 8: 38, 9: 44, 10: 64
};

LASParser.classificationNames = {
    0: 'Never Classified',
    1: 'Unassigned',
    2: 'Ground',
    3: 'Low Vegetation',
    4: 'Medium Vegetation',
    5: 'High Vegetation',
    6: 'Building',
    7: 'Low Point (Noise)',
    8: 'Model Key Point (Mass Point)',
    9: 'Water',
    10: 'Rail',
    11: 'Road Surface',
    12: 'Overlap Points',
    13: 'Wire - Guard',
    14: 'Wire - Conductor',
    15: 'Transmission Tower',
    16: 'Wire - Connector',
    17: 'Bridge Deck',
    18: 'High Noise',
    19: 'Overhead Structure',
    20: 'Ignored Ground',
    21: 'Snow',
    22: 'Temporary Exclusion',
    23: 'Submerged Topobathy',
    24: 'Bathymetric Bottom'
};

window.LASParser = LASParser;