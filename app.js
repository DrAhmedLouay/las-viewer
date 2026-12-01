class LiDARViewer {
    constructor() {
        this.parsedData = null;
        this.chart = null;
        this.viewer3d = null;
        this.init();
    }

    init() {
        this.setupElements();
        this.bindEvents();
        this.setupDropZone();
        this.loadTheme();
    }

    setupElements() {
        this.dropZone = document.getElementById('dropZone');
        this.fileInput = document.getElementById('fileInput');
        this.selectFileBtn = document.getElementById('selectFileBtn');
        this.fileInfo = document.getElementById('fileInfo');
        this.fileName = document.getElementById('fileName');
        this.fileStats = document.getElementById('fileStats');
        this.metaGrid = document.getElementById('metaGrid');
        this.clearFileBtn = document.getElementById('clearFile');
        this.emptyState = document.getElementById('emptyState');
        this.workspace = document.getElementById('workspace');
        this.dropZoneLoading = this.dropZone.querySelector('.drop-zone-loading');
        this.progressFill = this.dropZone.querySelector('.progress-fill');

        this.sidebar = document.getElementById('sidebar');
        this.tabBtns = document.querySelectorAll('.tab-btn');
        this.headerInfo = document.getElementById('headerInfo');
        this.vlrsList = document.getElementById('vlrsList');
        this.pointsTable = document.getElementById('pointsTable');
        this.classificationFilter = document.getElementById('classificationFilter');
        this.pointsLimit = document.getElementById('pointsLimit');
        this.statsGrid = document.getElementById('statsGrid');
        this.overviewCards = document.getElementById('overviewCards');
        this.chartContainer = document.getElementById('chartContainer');
        this.distributionChart = document.getElementById('distributionChart');

        this.exportCSVBtn = document.getElementById('exportCSV');
        this.exportGeoJSONBtn = document.getElementById('exportGeoJSON');

        this.panelTabs = document.querySelectorAll('.panel-tab');

        this.themeToggle = document.getElementById('themeToggle');

        // 3D Viewer elements
        this.viewer3dCanvas = document.getElementById('viewer3dCanvas');
        this.renderModeSelect = document.getElementById('renderMode');
        this.colorModeSelect = document.getElementById('colorMode');
        this.pointSizeInput = document.getElementById('pointSize');
        this.pointSizeValue = document.getElementById('pointSizeValue');
        this.sampleRateSelect = document.getElementById('sampleRate');
        this.renderedPointsEl = document.getElementById('renderedPoints');
        this.fpsCounterEl = document.getElementById('fpsCounter');
        this.controlsHelp = document.getElementById('controlsHelp');
        this.measureDistanceBtn = document.getElementById('measureDistance');
        this.measureElevationBtn = document.getElementById('measureElevation');
        this.measureAreaBtn = document.getElementById('measureArea');
        this.measureVolumeBtn = document.getElementById('measureVolume');
        this.clearMeasurementsBtn = document.getElementById('clearMeasurements');
        this.measurementResults = document.getElementById('measurementResults');
    }

    bindEvents() {
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e.target.files[0]));
        this.selectFileBtn.addEventListener('click', (e) => { e.stopPropagation(); this.fileInput.click(); });
        this.clearFileBtn.addEventListener('click', () => this.clearFile());

        this.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => this.switchSidebarTab(btn.dataset.tab));
        });

        this.classificationFilter.addEventListener('change', () => this.populatePointsTable());
        this.pointsLimit.addEventListener('change', () => this.populatePointsTable());

        this.exportCSVBtn.addEventListener('click', () => this.exportCSV());
        this.exportGeoJSONBtn.addEventListener('click', () => this.exportGeoJSON());

        this.panelTabs.forEach(tab => {
            tab.addEventListener('click', () => this.switchPanel(tab.dataset.panel));
        });

        this.themeToggle.addEventListener('click', () => this.toggleTheme());

        // 3D Viewer events
        this.renderModeSelect.addEventListener('change', () => this.updateRenderMode());
        this.colorModeSelect.addEventListener('change', () => this.updateColorMode());
        this.pointSizeInput.addEventListener('input', (e) => {
            this.pointSizeValue.textContent = e.target.value;
            this.updatePointSize(parseFloat(e.target.value));
        });
        this.sampleRateSelect.addEventListener('change', () => this.rebuildPointCloud());

        // Measurement tools
        this.measureDistanceBtn.addEventListener('click', () => this.startMeasurement('distance'));
        this.measureElevationBtn.addEventListener('click', () => this.startMeasurement('elevation'));
        this.measureAreaBtn.addEventListener('click', () => this.startMeasurement('area'));
        this.measureVolumeBtn.addEventListener('click', () => this.startMeasurement('volume'));
        this.clearMeasurementsBtn.addEventListener('click', () => this.clearMeasurements());

        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    }

    setupDropZone() {
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            this.dropZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            }, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            this.dropZone.addEventListener(eventName, () => this.dropZone.classList.add('dragover'), false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            this.dropZone.addEventListener(eventName, () => this.dropZone.classList.remove('dragover'), false);
        });

        this.dropZone.addEventListener('drop', (e) => {
            const file = e.dataTransfer.files[0];
            if (file && this.isLASFile(file)) {
                this.handleFileSelect(file);
            } else {
                this.showToast('يرجى اختيار ملف بامتداد .las أو .laz', 'error');
            }
        }, false);

        this.dropZone.addEventListener('click', (e) => {
            if (e.target === this.dropZone || e.target.closest('.drop-zone-content')) {
                this.fileInput.click();
            }
        });

        this.dropZone.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.fileInput.click();
            }
        });
    }

    isLASFile(file) {
        const name = file.name.toLowerCase();
        return name.endsWith('.las') || name.endsWith('.laz');
    }

    async handleFileSelect(file) {
        this.showLoading(true);
        this.hideError();

        try {
            let arrayBuffer;
            
            if (file.name.toLowerCase().endsWith('.laz')) {
                this.showToast('ملفات LAZ المضغوطة غير مدعومة حالياً. يرجى تحويلها إلى LAS أولاً.', 'warning');
                this.showLoading(false);
                return;
            }

            arrayBuffer = await this.readFileWithProgress(file);
            this.parsedData = LASParser.parse(arrayBuffer);

            this.displayFileInfo(file);
            this.setupSidebar();
            this.updateOverview();
            this.updateCharts();
            this.showWorkspace();
            this.showToast('تم تحميل الملف بنجاح', 'success');
        } catch (error) {
            console.error('Parse error:', error);
            this.showToast('فشل في قراءة الملف: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    readFileWithProgress(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            let progressTimeout;

            reader.onprogress = (e) => {
                if (e.lengthComputable) {
                    const percent = (e.loaded / e.total) * 100;
                    this.progressFill.style.width = percent + '%';
                }
            };

            reader.onload = (e) => {
                clearTimeout(progressTimeout);
                this.progressFill.style.width = '100%';
                resolve(e.target.result);
            };

            reader.onerror = () => {
                clearTimeout(progressTimeout);
                reject(new Error('فشل في قراءة الملف'));
            };

            progressTimeout = setTimeout(() => {
                if (reader.readyState === FileReader.LOADING) {
                    reader.abort();
                    reject(new Error('انتهت مهلة قراءة الملف'));
                }
            }, 60000);

            reader.readAsArrayBuffer(file);
        });
    }

    displayFileInfo(file) {
        this.fileName.textContent = file.name;

        const size = this.formatFileSize(file.size);
        const points = this.parsedData.points?.length || 0;
        const format = this.parsedData.header?.pointDataFormatID || '?';
        this.fileStats.innerHTML = `
            <span>${size}</span>
            <span>${points.toLocaleString()} نقطة</span>
            <span>تنسيق ${format}</span>
        `;

        this.metaGrid.innerHTML = '';

        const header = this.parsedData.header;
        const metaItems = [
            { label: 'التوقيع', value: header.fileSignature },
            { label: 'الإصدار', value: `${header.versionMajor}.${header.versionMinor}` },
            { label: 'تنسيق النقاط', value: `${header.pointDataFormatID} (${LASParser.pointFormatNames[header.pointDataFormatID] || 'غير معروف'})` },
            { label: 'حجم السجل', value: `${header.pointDataRecordLength} بايت` },
            { label: 'عدد النقاط', value: points.toLocaleString() },
            { label: 'عدد VLRs', value: header.numberOfVLRs },
            { label: 'النظام', value: header.systemIdentifier },
            { label: 'البرنامج', value: header.generatingSoftware },
            { label: 'تاريخ الإنشاء', value: `${header.fileCreationDay}/${header.fileCreationYear}` },
            { label: 'المعرف العام', value: header.projectID },
        ];

        metaItems.forEach(item => {
            const div = document.createElement('div');
            div.className = 'meta-item';
            div.innerHTML = `
                <span class="meta-label">${item.label}</span>
                <span class="meta-value">${item.value}</span>
            `;
            this.metaGrid.appendChild(div);
        });

        this.fileInfo.hidden = false;
    }

    setupSidebar() {
        this.populateHeaderInfo();
        this.populateVLRs();
        this.populatePointsTable();
        this.populateStats();
        this.populateClassificationFilter();
    }

    populateHeaderInfo() {
        const header = this.parsedData.header;
        this.headerInfo.innerHTML = '';

        const fields = [
            { label: 'توقيع الملف', value: header.fileSignature },
            { label: 'الإصدار', value: `${header.versionMajor}.${header.versionMinor}` },
            { label: 'مصدر الملف', value: header.fileSourceID },
            { label: 'الترميز العام', value: header.globalEncoding },
            { label: 'معرف المشروع', value: header.projectID },
            { label: 'نظام المعرف', value: header.systemIdentifier },
            { label: 'البرنامج المولد', value: header.generatingSoftware },
            { label: 'تاريخ الإنشاء', value: `${header.fileCreationDay}/${header.fileCreationYear}` },
            { label: 'حجم الهيدر', value: `${header.headerSize} بايت` },
            { label: 'إزاحة بيانات النقاط', value: header.offsetToPointData },
            { label: 'عدد VLRs', value: header.numberOfVLRs },
            { label: 'تنسيق بيانات النقاط', value: `${header.pointDataFormatID} - ${LASParser.pointFormatNames[header.pointDataFormatID] || 'غير معروف'}` },
            { label: 'حجم سجل النقطة', value: `${header.pointDataRecordLength} بايت` },
            { label: 'عدد النقاط (Legacy)', value: header.legacyNumberOfPointRecords.toLocaleString() },
            { label: 'مقياس X', value: header.scaleFactorX.toFixed(6) },
            { label: 'مقياس Y', value: header.scaleFactorY.toFixed(6) },
            { label: 'مقياس Z', value: header.scaleFactorZ.toFixed(6) },
            { label: 'إزاحة X', value: header.offsetX.toFixed(3) },
            { label: 'إزاحة Y', value: header.offsetY.toFixed(3) },
            { label: 'إزاحة Z', value: header.offsetZ.toFixed(3) },
            { label: 'الحد الأقصى X', value: header.maxX.toFixed(3) },
            { label: 'الحد الأدنى X', value: header.minX.toFixed(3) },
            { label: 'الحد الأقصى Y', value: header.maxY.toFixed(3) },
            { label: 'الحد الأدنى Y', value: header.minY.toFixed(3) },
            { label: 'الحد الأقصى Z', value: header.maxZ.toFixed(3) },
            { label: 'الحد الأدنى Z', value: header.minZ.toFixed(3) },
        ];

        if (header.versionMinor >= 4) {
            fields.push(
                { label: 'عدد النقاط (Extended)', value: header.extendedNumberOfPointRecords?.toLocaleString() },
            );
        }

        fields.forEach(field => {
            const div = document.createElement('div');
            div.className = 'header-field';
            div.innerHTML = `
                <div class="header-field-label">${field.label}</div>
                <div class="header-field-value">${field.value}</div>
            `;
            this.headerInfo.appendChild(div);
        });
    }

    populateVLRs() {
        this.vlrsList.innerHTML = '';

        if (!this.parsedData.vlrs || this.parsedData.vlrs.length === 0) {
            this.vlrsList.innerHTML = '<p style="color: var(--text-muted); padding: 1rem; text-align: center;">لا توجد سجلات متغيرة الطول (VLRs)</p>';
            return;
        }

        this.parsedData.vlrs.forEach((vlr, index) => {
            const div = document.createElement('div');
            div.className = 'vlr-item';
            div.innerHTML = `
                <div class="vlr-header">
                    <span class="vlr-userid">${vlr.userID}</span>
                    <span class="vlr-recordid">Record ID: ${vlr.recordID}</span>
                </div>
                <div class="vlr-description">${vlr.description}</div>
                <div class="vlr-meta">
                    <span>الحجم: ${vlr.recordLengthAfterHeader} بايت</span>
                    <span>المعرف المحجوز: ${vlr.reserved}</span>
                </div>
            `;
            this.vlrsList.appendChild(div);
        });
    }

    populatePointsTable() {
        if (!this.parsedData.points || this.parsedData.points.length === 0) return;

        const filter = this.classificationFilter.value;
        const limit = parseInt(this.pointsLimit.value) || 500;

        let points = this.parsedData.points;
        if (filter !== '') {
            points = points.filter(p => p.classification == filter);
        }
        points = points.slice(0, limit);

        const formatID = this.parsedData.header.pointDataFormatID;
        const hasGPS = formatID >= 1;
        const hasRGB = formatID === 2 || formatID === 3 || formatID === 5 || formatID === 7 || formatID === 8 || formatID === 9;
        const hasNIR = formatID === 8 || formatID === 9;

        const thead = this.pointsTable.querySelector('thead tr');
        let headers = ['#', 'X', 'Y', 'Z', 'الشدة', 'الرجوع', 'التصنيف', 'زاوية المسح', 'معرف المصدر'];
        if (hasGPS) headers.push('GPS Time');
        if (hasRGB) headers.push('R', 'G', 'B');
        if (hasNIR) headers.push('NIR');

        thead.innerHTML = headers.map(h => `<th>${h}</th>`).join('');

        const tbody = this.pointsTable.querySelector('tbody');
        tbody.innerHTML = points.map((p, i) => {
            let cells = [
                `<td>${i + 1}</td>`,
                `<td>${p.x.toFixed(3)}</td>`,
                `<td>${p.y.toFixed(3)}</td>`,
                `<td>${p.z.toFixed(3)}</td>`,
                `<td>${p.intensity}</td>`,
                `<td>${p.returnNumber}/${p.numberOfReturns}</td>`,
                `<td>${LASParser.classificationNames[p.classification] || `Class ${p.classification}`}</td>`,
                `<td>${p.scanAngleRank}°</td>`,
                `<td>${p.pointSourceID}</td>`
            ];
            if (hasGPS) cells.push(`<td>${p.gpsTime?.toFixed(6) || '-'}</td>`);
            if (hasRGB) cells.push(`<td>${p.red}</td><td>${p.green}</td><td>${p.blue}</td>`);
            if (hasNIR) cells.push(`<td>${p.nir}</td>`);
            return `<tr>${cells.join('')}</tr>`;
        }).join('');
    }

    populateClassificationFilter() {
        if (!this.parsedData.points) return;

        const classes = {};
        this.parsedData.points.forEach(p => {
            const name = LASParser.classificationNames[p.classification] || `Class ${p.classification}`;
            classes[name] = (classes[name] || 0) + 1;
        });

        this.classificationFilter.innerHTML = '<option value="">الكل</option>';
        Object.entries(classes).sort((a, b) => b[1] - a[1]).forEach(([name, count]) => {
            const opt = document.createElement('option');
            opt.value = Object.keys(LASParser.classificationNames).find(k => LASParser.classificationNames[k] === name) || name;
            opt.textContent = `${name} (${count.toLocaleString()})`;
            this.classificationFilter.appendChild(opt);
        });
    }

    populateStats() {
        const stats = this.parsedData.stats;
        if (!stats) return;

        this.statsGrid.innerHTML = '';

        const statCards = [
            { label: 'إجمالي النقاط', value: stats.pointCount.toLocaleString(), icon: '📍' },
            { label: 'الارتفاع المتوسط', value: stats.center.z.toFixed(2), unit: 'm', icon: '⬆️' },
            { label: 'الشدة المتوسطة', value: stats.intensity.avg.toFixed(1), icon: '💡' },
            { label: 'نطاق X', value: (stats.bounds.maxX - stats.bounds.minX).toFixed(2), unit: 'm', icon: '↔️' },
            { label: 'نطاق Y', value: (stats.bounds.maxY - stats.bounds.minY).toFixed(2), unit: 'm', icon: '↕️' },
            { label: 'نطاق Z', value: (stats.bounds.maxZ - stats.bounds.minZ).toFixed(2), unit: 'm', icon: '📏' },
        ];

        this.statsGrid.innerHTML = statCards.map(s => `
            <div class="stat-card">
                <div class="stat-header">
                    <span class="stat-name">${s.label}</span>
                    ${s.unit ? `<span class="stat-unit">${s.unit}</span>` : ''}
                </div>
                <div class="stat-value">${s.value}</div>
            </div>
        `).join('');
    }

    updateOverview() {
        const header = this.parsedData.header;
        const stats = this.parsedData.stats;
        const points = this.parsedData.points;

        this.overviewCards.innerHTML = `
            <div class="overview-card">
                <div class="overview-card-value">${stats.pointCount?.toLocaleString() || '0'}</div>
                <div class="overview-card-label">النقاط</div>
            </div>
            <div class="overview-card">
                <div class="overview-card-value">${header.pointDataFormatID}</div>
                <div class="overview-card-label">تنسيق النقاط</div>
            </div>
            <div class="overview-card">
                <div class="overview-card-value">${header.numberOfVLRs}</div>
                <div class="overview-card-label">VLRs</div>
            </div>
            <div class="overview-card">
                <div class="overview-card-value">${(stats.bounds?.maxZ - stats.bounds?.minZ).toFixed(1) || '0'}</div>
                <div class="overview-card-label">المدى الرأسي (m)</div>
            </div>
            <div class="overview-card">
                <div class="overview-card-value">${header.versionMajor}.${header.versionMinor}</div>
                <div class="overview-card-label">إصدار LAS</div>
            </div>
            <div class="overview-card">
                <div class="overview-card-value">${this.getUniqueClassifications(points).length}</div>
                <div class="overview-card-label">التصنيفات</div>
            </div>
        `;
    }

    getUniqueClassifications(points) {
        if (!points) return [];
        const classes = new Set();
        points.forEach(p => classes.add(p.classification));
        return Array.from(classes);
    }

    updateCharts() {
        if (!this.parsedData.points) return;

        const points = this.parsedData.points;
        const stats = this.parsedData.stats;

        // Classification distribution
        const classCounts = {};
        points.forEach(p => {
            const name = LASParser.classificationNames[p.classification] || `Class ${p.classification}`;
            classCounts[name] = (classCounts[name] || 0) + 1;
        });

        const sortedClasses = Object.entries(classCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);

        if (this.chart) {
            this.chart.destroy();
        }

        const ctx = this.distributionChart.getContext('2d');
        this.chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: sortedClasses.map(c => c[0]),
                datasets: [{
                    label: 'عدد النقاط',
                    data: sortedClasses.map(c => c[1]),
                    backgroundColor: 'rgba(5, 150, 105, 0.7)',
                    borderColor: 'rgba(5, 150, 105, 1)',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (context) => `${context.parsed.x.toLocaleString()} نقطة`
                        }
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: { callback: (v) => v.toLocaleString() }
                    }
                }
            }
        });
    }

    switchSidebarTab(tabName) {
        this.tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
            btn.setAttribute('aria-selected', btn.dataset.tab === tabName);
        });

        document.querySelectorAll('.tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `${tabName}Panel`);
        });

        // Initialize 3D viewer when tab is selected
        if (tabName === 'viewer3d' && !this.viewer3d) {
            // Small delay to ensure panel is visible and has dimensions
            setTimeout(() => this.init3DViewer(), 100);
        } else if (tabName === 'viewer3d' && this.viewer3d) {
            // Resize renderer if already initialized
            setTimeout(() => this.onViewerResize(), 100);
        }
    }

    switchPanel(panelName) {
        this.panelTabs.forEach(tab => {
            tab.classList.toggle('active', tab.dataset.panel === panelName);
            tab.setAttribute('aria-selected', tab.dataset.panel === panelName);
        });

        // Update chart based on panel
        if (panelName === 'classification' || panelName === 'summary') {
            this.updateCharts();
        }
    }

    exportCSV() {
        if (!this.parsedData.points) return;

        const points = this.parsedData.points;
        const formatID = this.parsedData.header.pointDataFormatID;
        const hasGPS = formatID >= 1;
        const hasRGB = formatID === 2 || formatID === 3 || formatID === 5 || formatID === 7 || formatID === 8 || formatID === 9;
        const hasNIR = formatID === 8 || formatID === 9;

        const headers = ['X', 'Y', 'Z', 'Intensity', 'ReturnNumber', 'NumberOfReturns', 'Classification', 'ScanAngleRank', 'PointSourceID'];
        if (hasGPS) headers.push('GPSTime');
        if (hasRGB) headers.push('Red', 'Green', 'Blue');
        if (hasNIR) headers.push('NIR');

        const rows = points.map(p => {
            let row = [p.x.toFixed(3), p.y.toFixed(3), p.z.toFixed(3), p.intensity, p.returnNumber, p.numberOfReturns, p.classification, p.scanAngleRank, p.pointSourceID];
            if (hasGPS) row.push(p.gpsTime?.toFixed(6) || '');
            if (hasRGB) row.push(p.red, p.green, p.blue);
            if (hasNIR) row.push(p.nir);
            return row.join(',');
        });

        const csv = headers.join(',') + '\n' + rows.join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.download = `lidar-points-${Date.now()}.csv`;
        link.href = URL.createObjectURL(blob);
        link.click();
        this.showToast('تم تصدير البيانات كملف CSV', 'success');
    }

    exportGeoJSON() {
        if (!this.parsedData.points) return;

        const features = this.parsedData.points.map(p => ({
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [p.x, p.y, p.z]
            },
            properties: {
                intensity: p.intensity,
                returnNumber: p.returnNumber,
                numberOfReturns: p.numberOfReturns,
                classification: p.classification,
                classificationName: LASParser.classificationNames[p.classification] || `Class ${p.classification}`,
                scanAngleRank: p.scanAngleRank,
                pointSourceID: p.pointSourceID
            }
        }));

        const geojson = {
            type: 'FeatureCollection',
            features
        };

        const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
        const link = document.createElement('a');
        link.download = `lidar-points-${Date.now()}.geojson`;
        link.href = URL.createObjectURL(blob);
        link.click();
        this.showToast('تم تصدير البيانات كملف GeoJSON', 'success');
    }

    clearFile() {
        this.parsedData = null;
        this.fileInput.value = '';
        this.fileInfo.hidden = true;
        this.workspace.hidden = true;
        this.emptyState.hidden = false;
        this.dropZone.classList.remove('dragover');
        this.progressFill.style.width = '0%';

        if (this.chart) {
            this.chart.destroy();
            this.chart = null;
        }

        if (this.viewer3d) {
            if (this.viewer3d.resizeObserver) {
                this.viewer3d.resizeObserver.disconnect();
            }
            // Dispose Three.js resources
            if (this.viewer3d.renderer) {
                this.viewer3d.renderer.dispose();
            }
            if (this.viewer3d.pointsGeometry) {
                this.viewer3d.pointsGeometry.dispose();
            }
            if (this.viewer3d.pointsMaterial) {
                this.viewer3d.pointsMaterial.dispose();
            }
            this.viewer3d = null;
        }

        this.headerInfo.innerHTML = '';
        this.vlrsList.innerHTML = '';
        this.pointsTable.querySelector('thead tr').innerHTML = '';
        this.pointsTable.querySelector('tbody').innerHTML = '';
        this.statsGrid.innerHTML = '';
        this.overviewCards.innerHTML = '';
        this.classificationFilter.innerHTML = '<option value="">الكل</option>';
    }

    // 3D Viewer Methods
    init3DViewer() {
        if (!this.parsedData || !this.parsedData.points || !window.THREE) {
            console.warn('Three.js not available or no data');
            return;
        }

        const canvas = this.viewer3dCanvas;
        const container = canvas.parentElement;

        // Initialize Three.js scene
        this.viewer3d = {
            scene: new THREE.Scene(),
            camera: new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000000),
            renderer: new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }),
            controls: null,
            pointCloud: null,
            pointsGeometry: null,
            pointsMaterial: null,
            pointsData: null,
            colors: null,
            measurementMode: null,
            measurementPoints: [],
            measurementObjects: [],
            fps: 0,
            lastTime: performance.now(),
            frameCount: 0,
            resizeObserver: null
        };

        const { scene, camera, renderer, controls } = this.viewer3d;

        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0x000000, 1);

        // Camera position based on data bounds
        const stats = this.parsedData.stats;
        const center = new THREE.Vector3(stats.center.x, stats.center.y, stats.center.z);
        const maxDim = Math.max(
            stats.bounds.maxX - stats.bounds.minX,
            stats.bounds.maxY - stats.bounds.minY,
            stats.bounds.maxZ - stats.bounds.minZ
        );
        camera.position.set(center.x, center.y - maxDim * 1.5, center.z + maxDim * 1.5);
        camera.lookAt(center);

        // OrbitControls
        const OrbitControls = THREE.OrbitControls || window.OrbitControls;
        if (!OrbitControls) {
            console.error('OrbitControls not loaded. Check three-stdlib CDN.');
            return;
        }
        this.viewer3d.controls = new OrbitControls(camera, renderer.domElement);
        this.viewer3d.controls.enableDamping = true;
        this.viewer3d.controls.dampingFactor = 0.05;
        this.viewer3d.controls.screenSpacePanning = true;
        this.viewer3d.controls.minDistance = 0.1;
        this.viewer3d.controls.maxDistance = maxDim * 10;
        this.viewer3d.controls.target.copy(center);

        // ResizeObserver for automatic resizing
        this.viewer3d.resizeObserver = new ResizeObserver(() => this.onViewerResize());
        this.viewer3d.resizeObserver.observe(container);

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(1, 1, 1);
        scene.add(dirLight);

        const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.4);
        dirLight2.position.set(-1, -1, -1);
        scene.add(dirLight2);

        // Build initial point cloud
        this.buildPointCloud();

        // Start render loop
        this.animate3D();

        // Handle resize
        window.addEventListener('resize', () => this.onViewerResize());
    }

    buildPointCloud() {
        if (!this.viewer3d || !this.parsedData.points) return;

        const points = this.parsedData.points;
        const sampleRate = parseInt(this.sampleRateSelect.value) || 1;
        const formatID = this.parsedData.header.pointDataFormatID;
        const hasRGB = formatID === 2 || formatID === 3 || formatID === 5 || formatID === 7 || formatID === 8 || formatID === 9;

        // Calculate color range for elevation/intensity
        const stats = this.parsedData.stats;
        const zMin = stats.bounds.minZ;
        const zMax = stats.bounds.maxZ;
        const iMin = stats.intensity.min;
        const iMax = stats.intensity.max;

        // Sample points
        const sampledPoints = [];
        const sampledColors = [];
        const colorMode = this.colorModeSelect.value;

        for (let i = 0; i < points.length; i += sampleRate) {
            const p = points[i];
            sampledPoints.push(p.x, p.y, p.z);

            let color = new THREE.Color();

            switch (colorMode) {
                case 'elevation':
                    const t = (p.z - zMin) / (zMax - zMin || 1);
                    color.setHSL(0.6 * (1 - Math.max(0, Math.min(1, t))), 0.8, 0.5);
                    break;
                case 'intensity':
                    const it = (p.intensity - iMin) / (iMax - iMin || 1);
                    color.setHSL(0.6 * (1 - Math.max(0, Math.min(1, it))), 0.8, 0.5);
                    break;
                case 'classification':
                    const classColors = {
                        0: 0x808080, 1: 0x00ff00, 2: 0x0000ff, 3: 0xff0000,
                        4: 0x00ffff, 5: 0xffff00, 6: 0xff00ff, 7: 0xffffff,
                        8: 0x808000, 9: 0x008080, 10: 0x800080, 11: 0xffa500,
                        12: 0xff00ff, 13: 0x00ff00, 14: 0x0000ff, 15: 0xffff00
                    };
                    color.setHex(classColors[p.classification] || 0x808080);
                    break;
                case 'rgb':
                    if (hasRGB && p.red !== undefined) {
                        color.setRGB(p.red / 65535, p.green / 65535, p.blue / 65535);
                    } else {
                        color.setHSL(0.6, 0.8, 0.5);
                    }
                    break;
                case 'return':
                    const returnColors = [0x808080, 0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff, 0xffffff];
                    color.setHex(returnColors[p.returnNumber] || 0x808080);
                    break;
                default:
                    color.setHSL(0.6, 0.8, 0.5);
            }

            sampledColors.push(color.r, color.g, color.b);
        }

        // Dispose old geometry/material
        if (this.viewer3d.pointCloud) {
            this.viewer3d.scene.remove(this.viewer3d.pointCloud);
            if (this.viewer3d.pointsGeometry) this.viewer3d.pointsGeometry.dispose();
            if (this.viewer3d.pointsMaterial) this.viewer3d.pointsMaterial.dispose();
        }

        // Create geometry
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(sampledPoints, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(sampledColors, 3));
        geometry.computeBoundingSphere();

        this.viewer3d.pointsGeometry = geometry;
        this.viewer3d.pointsData = sampledPoints;

        // Create material based on render mode
        this.updateRenderMode();

        // Update rendered points count
        this.renderedPointsEl.textContent = (sampledPoints.length / 3).toLocaleString();
    }

    updateRenderMode() {
        if (!this.viewer3d) return;

        const mode = this.renderModeSelect.value;
        const pointSize = parseFloat(this.pointSizeInput.value) || 2;

        // Remove old point cloud
        if (this.viewer3d.pointCloud) {
            this.viewer3d.scene.remove(this.viewer3d.pointCloud);
            if (this.viewer3d.pointsMaterial) this.viewer3d.pointsMaterial.dispose();
        }

        let material;
        if (mode === 'points') {
            material = new THREE.PointsMaterial({
                size: pointSize,
                vertexColors: true,
                sizeAttenuation: true,
                transparent: true,
                opacity: 0.8
            });
        } else if (mode === 'spheres') {
            // Use InstancedMesh for spheres (more performant for large datasets)
            // For simplicity, use Points with circle texture
            const canvas = document.createElement('canvas');
            canvas.width = 64;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            ctx.beginPath();
            ctx.arc(32, 32, 32, 0, Math.PI * 2);
            ctx.fillStyle = 'white';
            ctx.fill();
            const texture = new THREE.CanvasTexture(canvas);
            
            material = new THREE.PointsMaterial({
                size: pointSize,
                vertexColors: true,
                sizeAttenuation: true,
                map: texture,
                alphaTest: 0.5,
                transparent: true,
                opacity: 0.8
            });
        } else if (mode === 'splats') {
            // Square splats
            const canvas = document.createElement('canvas');
            canvas.width = 64;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, 64, 64);
            const texture = new THREE.CanvasTexture(canvas);
            
            material = new THREE.PointsMaterial({
                size: pointSize,
                vertexColors: true,
                sizeAttenuation: true,
                map: texture,
                transparent: true,
                opacity: 0.8
            });
        }

        this.viewer3d.pointsMaterial = material;
        this.viewer3d.pointCloud = new THREE.Points(this.viewer3d.pointsGeometry, material);
        this.viewer3d.scene.add(this.viewer3d.pointCloud);
    }

    updateColorMode() {
        this.buildPointCloud();
    }

    updatePointSize(size) {
        if (this.viewer3d && this.viewer3d.pointsMaterial) {
            this.viewer3d.pointsMaterial.size = size;
        }
    }

    rebuildPointCloud() {
        this.buildPointCloud();
    }

    animate3D() {
        if (!this.viewer3d) return;

        const { renderer, scene, camera, controls, pointCloud } = this.viewer3d;

        controls.update();

        // FPS calculation
        const now = performance.now();
        this.viewer3d.frameCount++;
        if (now - this.viewer3d.lastTime >= 1000) {
            this.viewer3d.fps = Math.round(this.viewer3d.frameCount * 1000 / (now - this.viewer3d.lastTime));
            this.fpsCounterEl.textContent = this.viewer3d.fps;
            this.viewer3d.frameCount = 0;
            this.viewer3d.lastTime = now;
        }

        renderer.render(scene, camera);

        requestAnimationFrame(() => this.animate3D());
    }

    onViewerResize() {
        if (!this.viewer3d) return;

        const container = this.viewer3dCanvas.parentElement;
        const { camera, renderer } = this.viewer3d;

        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    }

    // Measurement Tools
    startMeasurement(type) {
        if (!this.viewer3d) return;

        // Clear previous measurement mode
        this.viewer3d.measurementMode = type;
        this.viewer3d.measurementPoints = [];
        this.clearMeasurementObjects();

        // Update UI
        document.querySelectorAll('.measure-buttons .btn').forEach(btn => btn.classList.remove('active'));
        const btnMap = {
            distance: this.measureDistanceBtn,
            elevation: this.measureElevationBtn,
            area: this.measureAreaBtn,
            volume: this.measureVolumeBtn
        };
        if (btnMap[type]) btnMap[type].classList.add('active');

        // Add click listener for measurements
        this.addMeasurementListener();
    }

    addMeasurementListener() {
        if (this.viewer3d._measureClickHandler) {
            this.viewer3dCanvas.removeEventListener('click', this.viewer3d._measureClickHandler);
        }

        this.viewer3d._measureClickHandler = (event) => this.handleMeasurementClick(event);
        this.viewer3dCanvas.addEventListener('click', this.viewer3d._measureClickHandler);
    }

    handleMeasurementClick(event) {
        if (!this.viewer3d || !this.viewer3d.measurementMode) return;

        const rect = this.viewer3dCanvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.viewer3d.camera);

        // Intersect with point cloud
        if (this.viewer3d.pointCloud) {
            const intersects = raycaster.intersectObject(this.viewer3d.pointCloud);
            if (intersects.length > 0) {
                const point = intersects[0].point;
                this.viewer3d.measurementPoints.push(point.clone());
                this.addMeasurementMarker(point);

                if (this.viewer3d.measurementMode === 'distance' && this.viewer3d.measurementPoints.length === 2) {
                    this.calculateDistance();
                } else if (this.viewer3d.measurementMode === 'elevation' && this.viewer3d.measurementPoints.length === 2) {
                    this.calculateElevation();
                } else if (this.viewer3d.measurementMode === 'area' && this.viewer3d.measurementPoints.length >= 3) {
                    this.calculateArea();
                } else if (this.viewer3d.measurementMode === 'volume' && this.viewer3d.measurementPoints.length >= 3) {
                    this.calculateVolume();
                }
            }
        }
    }

    addMeasurementMarker(point) {
        const geometry = new THREE.SphereGeometry(0.5, 16, 16);
        const material = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const sphere = new THREE.Mesh(geometry, material);
        sphere.position.copy(point);
        this.viewer3d.scene.add(sphere);
        this.viewer3d.measurementObjects.push(sphere);

        // Add label
        const label = this.createLabel(`P${this.viewer3d.measurementPoints.length}`, point);
        this.viewer3d.scene.add(label);
        this.viewer3d.measurementObjects.push(label);
    }

    createLabel(text, position) {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 256;
        canvas.height = 64;
        context.font = 'bold 32px Arial';
        context.fillStyle = 'white';
        context.strokeStyle = 'black';
        context.lineWidth = 4;
        context.textAlign = 'center';
        context.strokeText(text, 128, 40);
        context.fillText(text, 128, 40);

        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
        const sprite = new THREE.Sprite(material);
        sprite.position.copy(position);
        sprite.position.z += 2;
        sprite.scale.set(10, 2.5, 1);
        return sprite;
    }

    calculateDistance() {
        const [p1, p2] = this.viewer3d.measurementPoints;
        const dist = p1.distanceTo(p2);
        
        // Draw line
        const geometry = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        const material = new THREE.LineBasicMaterial({ color: 0xffff00, linewidth: 3 });
        const line = new THREE.Line(geometry, material);
        this.viewer3d.scene.add(line);
        this.viewer3d.measurementObjects.push(line);

        // Midpoint label
        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        const label = this.createLabel(`${dist.toFixed(2)} m`, mid);
        this.viewer3d.scene.add(label);
        this.viewer3d.measurementObjects.push(label);

        this.addMeasurementResult('المسافة', `${dist.toFixed(2)} m`, [p1, p2]);
        this.viewer3d.measurementMode = null;
    }

    calculateElevation() {
        const [p1, p2] = this.viewer3d.measurementPoints;
        const diff = Math.abs(p1.z - p2.z);
        const horizontalDist = Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
        
        // Draw vertical lines
        const geometry = new THREE.BufferGeometry().setFromPoints([
            p1, new THREE.Vector3(p1.x, p1.y, p2.z),
            p2, new THREE.Vector3(p2.x, p2.y, p1.z)
        ]);
        const material = new THREE.LineBasicMaterial({ color: 0x00ffff, linewidth: 2 });
        const line = new THREE.LineSegments(geometry, material);
        this.viewer3d.scene.add(line);
        this.viewer3d.measurementObjects.push(line);

        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        const label = this.createLabel(`ΔZ: ${diff.toFixed(2)} m`, mid);
        this.viewer3d.scene.add(label);
        this.viewer3d.measurementObjects.push(label);

        this.addMeasurementResult('فرق الارتفاع', `${diff.toFixed(2)} m`, [p1, p2]);
        this.viewer3d.measurementMode = null;
    }

    calculateArea() {
        const points = this.viewer3d.measurementPoints;
        // Calculate polygon area using shoelace formula (projected to XY plane)
        let area = 0;
        for (let i = 0; i < points.length; i++) {
            const j = (i + 1) % points.length;
            area += points[i].x * points[j].y;
            area -= points[j].x * points[i].y;
        }
        area = Math.abs(area) / 2;

        // Draw polygon
        const geometry = new THREE.BufferGeometry().setFromPoints([...points, points[0]]);
        const material = new THREE.LineBasicMaterial({ color: 0xff00ff, linewidth: 2 });
        const line = new THREE.Line(geometry, material);
        this.viewer3d.scene.add(line);
        this.viewer3d.measurementObjects.push(line);

        // Fill polygon
        const shape = new THREE.Shape();
        points.forEach((p, i) => {
            if (i === 0) shape.moveTo(p.x, p.y);
            else shape.lineTo(p.x, p.y);
        });
        shape.closePath();
        const fillGeometry = new THREE.ShapeGeometry(shape);
        const fillMaterial = new THREE.MeshBasicMaterial({ color: 0xff00ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide });
        const fill = new THREE.Mesh(fillGeometry, fillMaterial);
        fill.rotation.x = -Math.PI / 2;
        fill.position.z = points[0].z;
        this.viewer3d.scene.add(fill);
        this.viewer3d.measurementObjects.push(fill);

        const centroid = new THREE.Vector3();
        points.forEach(p => centroid.add(p));
        centroid.divideScalar(points.length);
        const label = this.createLabel(`المساحة: ${area.toFixed(2)} m²`, centroid);
        this.viewer3d.scene.add(label);
        this.viewer3d.measurementObjects.push(label);

        this.addMeasurementResult('المساحة', `${area.toFixed(2)} m²`, points);
    }

    calculateVolume() {
        const points = this.viewer3d.measurementPoints;
        // Simple volume estimation: area * average height
        let area = 0;
        for (let i = 0; i < points.length; i++) {
            const j = (i + 1) % points.length;
            area += points[i].x * points[j].y;
            area -= points[j].x * points[i].y;
        }
        area = Math.abs(area) / 2;

        const avgZ = points.reduce((sum, p) => sum + p.z, 0) / points.length;
        const minZ = Math.min(...points.map(p => p.z));
        const volume = area * (avgZ - minZ);

        // Draw base polygon
        const geometry = new THREE.BufferGeometry().setFromPoints([...points, points[0]]);
        const material = new THREE.LineBasicMaterial({ color: 0xffa500, linewidth: 3 });
        const line = new THREE.Line(geometry, material);
        this.viewer3d.scene.add(line);
        this.viewer3d.measurementObjects.push(line);

        // Draw vertical walls
        const wallGeometry = new THREE.BufferGeometry();
        const wallPositions = [];
        for (let i = 0; i < points.length; i++) {
            const j = (i + 1) % points.length;
            const p1 = points[i];
            const p2 = points[j];
            wallPositions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
            wallPositions.push(p1.x, p1.y, minZ, p2.x, p2.y, minZ);
            wallPositions.push(p1.x, p1.y, p1.z, p1.x, p1.y, minZ);
        }
        wallGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wallPositions, 3));
        const wallMaterial = new THREE.LineBasicMaterial({ color: 0xffa500, transparent: true, opacity: 0.5 });
        const walls = new THREE.LineSegments(wallGeometry, wallMaterial);
        this.viewer3d.scene.add(walls);
        this.viewer3d.measurementObjects.push(walls);

        const centroid = new THREE.Vector3();
        points.forEach(p => centroid.add(p));
        centroid.divideScalar(points.length);
        centroid.z = avgZ;
        const label = this.createLabel(`الحجم: ${volume.toFixed(2)} m³`, centroid);
        this.viewer3d.scene.add(label);
        this.viewer3d.measurementObjects.push(label);

        this.addMeasurementResult('الحجم', `${volume.toFixed(2)} m³`, points);
    }

    addMeasurementResult(type, value, points) {
        const div = document.createElement('div');
        div.className = 'measure-item';
        div.innerHTML = `
            <span class="measure-type">${type}</span>
            <span class="measure-value">${value}</span>
            <button class="measure-clear" title="حذف">×</button>
        `;
        div.querySelector('.measure-clear').addEventListener('click', () => {
            div.remove();
            this.removeMeasurementByPoints(points);
        });
        this.measurementResults.appendChild(div);
    }

    removeMeasurementByPoints(points) {
        // Remove associated objects (simplified - removes last added)
        if (this.viewer3d.measurementObjects.length > 0) {
            const obj = this.viewer3d.measurementObjects.pop();
            this.viewer3d.scene.remove(obj);
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                else obj.material.dispose();
            }
        }
    }

    clearMeasurements() {
        this.clearMeasurementObjects();
        this.measurementResults.innerHTML = '';
        this.viewer3d.measurementMode = null;
        this.viewer3d.measurementPoints = [];
        document.querySelectorAll('.measure-buttons .btn').forEach(btn => btn.classList.remove('active'));
        if (this.viewer3d._measureClickHandler) {
            this.viewer3dCanvas.removeEventListener('click', this.viewer3d._measureClickHandler);
        }
    }

    clearMeasurementObjects() {
        this.viewer3d.measurementObjects.forEach(obj => {
            this.viewer3d.scene.remove(obj);
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                else obj.material.dispose();
            }
        });
        this.viewer3d.measurementObjects = [];
    }

    showWorkspace() {
        this.emptyState.hidden = true;
        this.workspace.hidden = false;
    }

    showLoading(show) {
        const loadingEl = this.dropZoneLoading;
        const contentEl = this.dropZone?.querySelector('.drop-zone-content');

        if (loadingEl) loadingEl.hidden = !show;
        if (contentEl) contentEl.hidden = show;
        if (this.selectFileBtn) this.selectFileBtn.disabled = show;
        if (this.fileInput) this.fileInput.disabled = show;
        if (show && this.progressFill) {
            this.progressFill.style.width = '0%';
        }
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>',
            error: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
            warning: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
            info: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
        };

        toast.innerHTML = `
            ${icons[type] || icons.info}
            <span class="toast-message">${message}</span>
            <button class="toast-close" aria-label="إغلاق">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        `;

        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.style.animation = 'slideInRight 0.2s ease-in reverse';
            setTimeout(() => toast.remove(), 200);
        });

        container.appendChild(toast);

        setTimeout(() => {
            if (toast.parentNode) {
                toast.style.animation = 'slideInRight 0.3s ease-in reverse';
                setTimeout(() => toast.remove(), 300);
            }
        }, 4000);
    }

    hideError() {
        // No error section in new UI
    }

    toggleTheme() {
        const html = document.documentElement;
        const currentTheme = html.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    }

    loadTheme() {
        const savedTheme = localStorage.getItem('theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const theme = savedTheme || (prefersDark ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);
    }

    handleKeyboard(e) {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        switch (e.key) {
            case 'o':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    this.fileInput.click();
                }
                break;
            case 'Delete':
                if (this.parsedData && !this.workspace.hidden) {
                    this.clearFile();
                }
                break;
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.lidarViewer = new LiDARViewer();
});