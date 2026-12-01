class LiDARViewer {
    constructor() {
        this.parsedData = null;
        this.chart = null;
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

        this.headerInfo.innerHTML = '';
        this.vlrsList.innerHTML = '';
        this.pointsTable.querySelector('thead tr').innerHTML = '';
        this.pointsTable.querySelector('tbody').innerHTML = '';
        this.statsGrid.innerHTML = '';
        this.overviewCards.innerHTML = '';
        this.classificationFilter.innerHTML = '<option value="">الكل</option>';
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