// Safety Band Dashboard JavaScript
class SafetyDashboard {
    constructor() {
        this.data = {
            heartRate: 0,
            spo2: 0,
            temperature: 0,
            humidity: 0,
            flameDetected: false,
            coLevel: 0
        };
        
        this.charts = {};
        this.updateInterval = null;
        this.isConnected = false;
        this.alertHistory = [];
        this.connectionRetries = 0;
        this.maxRetries = 5;
        this.retryDelay = 1000; // Start with 1 second
        this.maxRetryDelay = 30000; // Max 30 seconds
        this.lastSuccessfulConnection = null;
        this.connectionAttempts = 0;
        this.isReconnecting = false;
        this.heartbeatInterval = null;
        this.lastHeartbeat = null;
        
        this.init();
    }
    
    init() {
        this.setupCharts();
        this.startDataUpdates();
        this.startHeartbeatMonitoring();
        this.setupEventListeners();
        console.log('Safety Dashboard initialized');
    }
    
    setupCharts() {
        // Heart Rate Mini Chart (blue)
        const heartRateCtx = document.getElementById('heartRateChart').getContext('2d');
        this.charts.heartRate = new Chart(heartRateCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Heart Rate',
                    data: [],
                    borderColor: '#1d4ed8',
                    backgroundColor: 'rgba(29, 78, 216, 0.15)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 2,
                    pointHoverRadius: 4,
                    borderWidth: 2,
                    pointBackgroundColor: '#1d4ed8',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        enabled: true,
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        borderColor: '#1d4ed8',
                        borderWidth: 1,
                        callbacks: {
                            label: function(context) {
                                return `Heart Rate: ${context.parsed.y} bpm`;
                            }
                        }
                    }
                },
                scales: {
                    x: { 
                        display: false,
                        grid: { display: false }
                    },
                    y: { 
                        display: false,
                        grid: { display: false },
                        min: 50,
                        max: 110
                    }
                },
                elements: {
                    point: { 
                        radius: 2,
                        hoverRadius: 4
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                },
                animation: {
                    duration: 750,
                    easing: 'easeInOutQuart'
                }
            }
        });
        
        // CO Level Mini Chart (yellow)
        const coCtx = document.getElementById('coChart').getContext('2d');
        this.charts.co = new Chart(coCtx, {
            type: 'bar',
            data: {
                labels: ['5m', '6m', '7m', '8m', '9m', 'now'],
                datasets: [{
                    data: [1, 1, 1, 1, 1, 1],
                    backgroundColor: '#fbbf24',
                    borderColor: '#fbbf24',
                    borderWidth: 0,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { display: false },
                    y: { display: false }
                }
            }
        });
        
        // Climate Chart (blue/yellow)
        const climateCtx = document.getElementById('climateChart').getContext('2d');
        this.charts.climate = new Chart(climateCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Temperature',
                        data: [],
                        borderColor: '#1d4ed8',
                        backgroundColor: 'rgba(29,78,216,0.10)',
                        tension: 0.4,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Humidity',
                        data: [],
                        borderColor: '#fbbf24',
                        backgroundColor: 'rgba(251,191,36,0.10)',
                        tension: 0.4,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom'
                    }
                },
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        min: 0,
                        max: 50
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        min: 0,
                        max: 100,
                        grid: {
                            drawOnChartArea: false,
                        },
                    },
                    x: {
                        display: false
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
        
        // Update time display
        this.updateTimeDisplay();
        setInterval(() => this.updateTimeDisplay(), 1000);

        // Sensor Trend Charts
        const heartRateTrendCanvas = document.getElementById('heartRateTrendChart');
        if (heartRateTrendCanvas) {
            const heartRateTrendCtx = heartRateTrendCanvas.getContext('2d');
            this.charts.heartRateTrend = new Chart(heartRateTrendCtx, {
                type: 'line',
                data: { labels: [], datasets: [{ label: 'Heart Rate (bpm)', data: [], borderColor: '#1d4ed8', backgroundColor: 'rgba(29,78,216,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { display: false }, y: { min: 40, max: 140 } } }
            });
        }

        const spo2TrendCanvas = document.getElementById('spo2TrendChart');
        if (spo2TrendCanvas) {
            const spo2TrendCtx = spo2TrendCanvas.getContext('2d');
            this.charts.spo2Trend = new Chart(spo2TrendCtx, {
                type: 'line',
                data: { labels: [], datasets: [{ label: 'SpO2 (%)', data: [], borderColor: '#fbbf24', backgroundColor: 'rgba(251,191,36,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { display: false }, y: { min: 80, max: 100 } } }
            });
        }

        const coTrendCanvas = document.getElementById('coTrendChart');
        if (coTrendCanvas) {
            const coTrendCtx = coTrendCanvas.getContext('2d');
            this.charts.coTrend = new Chart(coTrendCtx, {
                type: 'line',
                data: { labels: [], datasets: [{ label: 'CO (ppm)', data: [], borderColor: '#1d4ed8', backgroundColor: 'rgba(29,78,216,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { display: false }, y: { min: 0, max: 600 } } }
            });
        }

        const flameTrendCanvas = document.getElementById('flameTrendChart');
        if (flameTrendCanvas) {
            const flameTrendCtx = flameTrendCanvas.getContext('2d');
            this.charts.flameTrend = new Chart(flameTrendCtx, {
                type: 'line',
                data: { labels: [], datasets: [{ label: 'Flame (0/1)', data: [], borderColor: '#fbbf24', backgroundColor: 'rgba(251,191,36,0.12)', fill: true, stepped: true, pointRadius: 0, borderWidth: 2 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { display: false }, y: { min: -0.1, max: 1.1 } } }
            });
        }

        const temperatureTrendCanvas = document.getElementById('temperatureTrendChart');
        if (temperatureTrendCanvas) {
            const temperatureTrendCtx = temperatureTrendCanvas.getContext('2d');
            this.charts.temperatureTrend = new Chart(temperatureTrendCtx, {
                type: 'line',
                data: { labels: [], datasets: [{ label: 'Temperature (°C)', data: [], borderColor: '#1d4ed8', backgroundColor: 'rgba(29,78,216,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { display: false }, y: { min: 0, max: 50 } } }
            });
        }

        const humidityTrendCanvas = document.getElementById('humidityTrendChart');
        if (humidityTrendCanvas) {
            const humidityTrendCtx = humidityTrendCanvas.getContext('2d');
            this.charts.humidityTrend = new Chart(humidityTrendCtx, {
                type: 'line',
                data: { labels: [], datasets: [{ label: 'Humidity (%)', data: [], borderColor: '#fbbf24', backgroundColor: 'rgba(251,191,36,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { display: false }, y: { min: 0, max: 100 } } }
            });
        }
    }
    
    updateTimeDisplay() {
        const now = new Date();
        const timeElement = document.getElementById('currentTime');
        const dateElement = document.getElementById('currentDate');
        
        if (timeElement) {
            timeElement.textContent = now.toLocaleTimeString('en-US', { 
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        }
        
        if (dateElement) {
            dateElement.textContent = now.toLocaleDateString('en-US', { 
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            });
        }
    }
    
    setupEventListeners() {
        // Connection status monitoring
        window.addEventListener('online', () => {
            this.updateConnectionStatus(true);
        });
        
        window.addEventListener('offline', () => {
            this.updateConnectionStatus(false);
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAlert();
            } else if (e.key === 'r' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                this.forceReconnect();
            }
        });
    }
    
    async fetchData() {
        try {
            // Fetch from local server API proxy with timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout
            
            const response = await fetch('/api/sensors', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                },
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Check if the response contains an error (ESP8266 not available)
            if (data.error) {
                throw new Error(data.message || 'ESP8266 not available');
            }
            
            // Connection successful - reset retry counters
            this.connectionRetries = 0;
            this.retryDelay = 1000;
            this.lastSuccessfulConnection = Date.now();
            this.connectionAttempts = 0;
            this.isReconnecting = false;
            
            this.updateConnectionStatus(true);
            return data;
        } catch (error) {
            console.error('Error fetching data:', error);
            this.handleConnectionError(error);
            
            // Return simulated data when ESP8266 is not available
            return this.generateSimulatedData();
        }
    }
    
    handleConnectionError(error) {
        this.connectionAttempts++;
        this.isReconnecting = true;
        
        // Update connection status
        this.updateConnectionStatus(false);
        
        // Log connection attempt
        console.log(`Connection attempt ${this.connectionAttempts} failed:`, error.message);
        
        // Implement exponential backoff for retries
        if (this.connectionRetries < this.maxRetries) {
            this.connectionRetries++;
            this.retryDelay = Math.min(this.retryDelay * 2, this.maxRetryDelay);
            
            console.log(`Retrying connection in ${this.retryDelay}ms (attempt ${this.connectionRetries}/${this.maxRetries})`);
            
            // Schedule retry
            setTimeout(() => {
                if (this.isReconnecting) {
                    this.fetchData();
                }
            }, this.retryDelay);
        } else {
            console.log('Max retries reached. Switching to demo mode.');
            this.isReconnecting = false;
        }
    }
    
    generateSimulatedData() {
        // Generate realistic sensor data for demonstration
        const now = Date.now();
        const timeVariation = Math.sin(now / 10000) * 0.1;
        
        return {
            heartRate: Math.max(60, Math.min(100, Math.round(75 + Math.sin(now / 5000) * 15 + Math.random() * 10 - 5))),
            spo2: Math.max(95, Math.min(100, Math.round(98 + Math.random() * 2))),
            temperature: Math.max(20, Math.min(35, Math.round(25 + Math.sin(now / 8000) * 5 + Math.random() * 3 - 1.5))),
            humidity: Math.max(30, Math.min(70, Math.round(50 + Math.sin(now / 12000) * 15 + Math.random() * 10 - 5))),
            flameDetected: Math.random() < 0.02, // 2% chance of flame detection
            coLevel: Math.max(0, Math.min(500, Math.round(50 + Math.sin(now / 6000) * 30 + Math.random() * 20 - 10))),
            timestamp: now,
            status: 'simulated'
        };
    }
    
    
    updateConnectionStatus(connected) {
        this.isConnected = connected;
        const statusDot = document.getElementById('connectionStatus');
        const statusText = document.getElementById('connectionText');
        
        if (connected) {
            statusDot.className = 'status-dot connected';
            statusText.textContent = 'Connected';
            statusText.title = `Last connected: ${this.lastSuccessfulConnection ? new Date(this.lastSuccessfulConnection).toLocaleTimeString() : 'Unknown'}`;
        } else {
            statusDot.className = 'status-dot disconnected';
            
            if (this.isReconnecting) {
                statusText.textContent = `Reconnecting... (${this.connectionAttempts})`;
                statusText.title = `Attempting to reconnect (${this.connectionRetries}/${this.maxRetries} retries)`;
            } else {
                statusText.textContent = 'Demo Mode';
                statusText.title = `Connection failed after ${this.connectionAttempts} attempts. Using simulated data.`;
            }
        }
    }
    
    updateDashboard(data) {
        if (!data) {
            // No data available - show placeholder values
            this.clearDashboard();
            return;
        }
        
        this.data = data;
        
        // Update vital signs
        this.updateMetric('heartRate', data.heartRate, 'bpm');
        this.updateMetric('spo2', data.spo2, '%');
        
        // Update environmental data
        this.updateMetric('temperature', data.temperature, '°C');
        this.updateMetric('humidity', data.humidity, '%');
        
        // Update safety indicators
        this.updateFlameIndicator(data.flameDetected);
        this.updateMetric('coLevel', data.coLevel, 'ppm');
        
        // Update charts
        this.updateCharts(data);
        
        // Update SpO2 circular progress
        this.updateSpO2Progress(data.spo2);
        
        // Check for alerts
        this.checkAlerts(data);
    }
    
    clearDashboard() {
        // Clear all metric values
        const metrics = ['heartRate', 'spo2', 'temperature', 'humidity', 'coLevel'];
        metrics.forEach(metric => {
            const valueElement = document.getElementById(metric);
            if (valueElement) {
                valueElement.textContent = '--';
            }
        });
        
        // Clear flame indicator
        const flameIcon = document.getElementById('flameIcon');
        const flameStatus = document.getElementById('flameStatus');
        
        if (flameIcon) {
            flameIcon.innerHTML = '<i class="fas fa-fire"></i>';
            flameIcon.style.color = '#10b981';
            flameIcon.style.opacity = '0.3';
        }
        if (flameStatus) {
            flameStatus.textContent = 'Normal';
            flameStatus.style.color = '#10b981';
        }
        
        // Clear SpO2 progress
        this.updateSpO2Progress(0);
        
        // Clear alerts
        this.closeAlert();
    }
    
    updateSpO2Progress(spo2) {
        const circle = document.getElementById('spo2Circle');
        const text = document.getElementById('spo2Text');
        
        if (circle && text) {
            const percentage = Math.max(0, Math.min(100, spo2));
            const degrees = (percentage / 100) * 360;
            
            circle.style.background = `conic-gradient(#fbbf24 ${degrees}deg, #e5e7eb ${degrees}deg)`;
            text.textContent = spo2 > 0 ? `${Math.round(spo2)}%` : '--';
        }
    }
    
    updateMetric(metricId, value, unit) {
        const valueElement = document.getElementById(metricId);
        
        if (valueElement) {
            valueElement.textContent = Math.round(value);
        }
    }
    
    updateFlameIndicator(flameDetected) {
        const flameIcon = document.getElementById('flameIcon');
        const flameStatus = document.getElementById('flameStatus');
        
        if (flameDetected) {
            if (flameIcon) {
                flameIcon.innerHTML = '<i class="fas fa-fire"></i>';
                flameIcon.style.color = '#1d4ed8';
                flameIcon.style.opacity = '1';
            }
            if (flameStatus) {
                flameStatus.textContent = 'Fire Detected!';
                flameStatus.style.color = '#1d4ed8';
            }
            this.showAlert('Fire Alert! Flame detected in the area. Please evacuate immediately!', 'critical');
        } else {
            if (flameIcon) {
                flameIcon.innerHTML = '<i class="fas fa-fire"></i>';
                flameIcon.style.color = '#fbbf24';
                flameIcon.style.opacity = '0.3';
            }
            if (flameStatus) {
                flameStatus.textContent = 'Normal';
                flameStatus.style.color = '#fbbf24';
            }
        }
    }
    
    updateCharts(data) {
        if (!data) {
            return;
        }
        
        const now = new Date().toLocaleTimeString();
        
        // Update heart rate mini chart
        if (this.charts.heartRate) {
            this.charts.heartRate.data.labels.push(now);
            this.charts.heartRate.data.datasets[0].data.push(data.heartRate);
            
            // Keep only last 15 data points for better visualization
            if (this.charts.heartRate.data.labels.length > 15) {
                this.charts.heartRate.data.labels.shift();
                this.charts.heartRate.data.datasets[0].data.shift();
            }
            
            this.charts.heartRate.update('none');
        }
        
        // Update CO chart (simulate bar chart with current value)
        if (this.charts.co) {
            const coValue = Math.max(1, Math.min(10, data.coLevel / 10));
            this.charts.co.data.datasets[0].data = [1, 1, 1, 1, 1, coValue];
            this.charts.co.update('none');
        }
        
        // Update climate chart
        if (this.charts.climate) {
            this.charts.climate.data.labels.push(now);
            this.charts.climate.data.datasets[0].data.push(data.temperature);
            this.charts.climate.data.datasets[1].data.push(data.humidity);
            
            // Keep only last 15 data points
            if (this.charts.climate.data.labels.length > 15) {
                this.charts.climate.data.labels.shift();
                this.charts.climate.data.datasets[0].data.shift();
                this.charts.climate.data.datasets[1].data.shift();
            }
            
            this.charts.climate.update('none');
        }

        // Update trend charts (rolling window)
        const maxPoints = 60; // ~2 minutes at 2s interval
        const pushPoint = (chart, value) => {
            if (!chart) return;
            chart.data.labels.push(now);
            chart.data.datasets[0].data.push(value);
            if (chart.data.labels.length > maxPoints) {
                chart.data.labels.shift();
                chart.data.datasets[0].data.shift();
            }
            chart.update('none');
        };

        pushPoint(this.charts.heartRateTrend, data.heartRate);
        pushPoint(this.charts.spo2Trend, data.spo2);
        pushPoint(this.charts.coTrend, data.coLevel);
        pushPoint(this.charts.flameTrend, data.flameDetected ? 1 : 0);
        pushPoint(this.charts.temperatureTrend, data.temperature);
        pushPoint(this.charts.humidityTrend, data.humidity);
    }
    
    checkAlerts(data) {
        if (!data) {
            // No alerts when no data
            return;
        }
        
        const alerts = [];
        
        // Heart rate alerts
        if (data.heartRate < 50 || data.heartRate > 120) {
            alerts.push({
                type: 'critical',
                message: `Critical Heart Rate: ${Math.round(data.heartRate)} bpm`
            });
        }
        
        // SpO2 alerts
        if (data.spo2 < 90) {
            alerts.push({
                type: 'critical',
                message: `Low Oxygen Saturation: ${Math.round(data.spo2)}%`
            });
        }
        
        // CO level alerts
        if (data.coLevel > 400) {
            alerts.push({
                type: 'critical',
                message: `High CO Level: ${Math.round(data.coLevel)} ppm - Evacuate immediately!`
            });
        }
        
        // Temperature alerts
        if (data.temperature < 15 || data.temperature > 35) {
            alerts.push({
                type: 'warning',
                message: `Extreme Temperature: ${Math.round(data.temperature)}°C`
            });
        }
        
        // Show alerts
        alerts.forEach(alert => {
            this.showAlert(alert.message, alert.type);
        });
    }
    
    showAlert(message, type = 'warning') {
        // Avoid duplicate alerts
        if (this.alertHistory.includes(message)) {
            return;
        }
        
        this.alertHistory.push(message);
        
        // Keep only last 10 alerts in history
        if (this.alertHistory.length > 10) {
            this.alertHistory.shift();
        }
        
        const alertBanner = document.getElementById('alertBanner');
        const alertMessage = document.getElementById('alertMessage');
        
        alertBanner.style.display = 'flex';
        alertBanner.className = `alert-banner ${type}`;
        alertMessage.textContent = message;
        
        // Auto-hide after 10 seconds for non-critical alerts
        if (type !== 'critical') {
            setTimeout(() => {
                this.closeAlert();
            }, 10000);
        }
        
        // Play alert sound (if supported)
        this.playAlertSound(type);
    }
    
    playAlertSound(type) {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            if (type === 'critical') {
                oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
                oscillator.frequency.setValueAtTime(400, audioContext.currentTime + 0.1);
                oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.2);
            } else {
                oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
            }
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.5);
        } catch (error) {
            console.log('Audio not supported');
        }
    }
    
    closeAlert() {
        const alertBanner = document.getElementById('alertBanner');
        alertBanner.style.display = 'none';
    }
    
    startDataUpdates() {
        // Update data every 2 seconds, but with adaptive timing based on connection status
        this.updateInterval = setInterval(async () => {
            try {
                // Skip update if we're in the middle of reconnecting
                if (this.isReconnecting && this.connectionRetries > 0) {
                    return;
                }
                
                const data = await this.fetchData();
                this.updateDashboard(data);
            } catch (error) {
                console.error('Error updating dashboard:', error);
            }
        }, 2000);
        
        // Initial data fetch with retry
        this.initialDataFetch();
    }
    
    async initialDataFetch() {
        try {
            const data = await this.fetchData();
            this.updateDashboard(data);
        } catch (error) {
            console.error('Initial data fetch failed:', error);
            // Fallback to simulated data
            this.updateDashboard(this.generateSimulatedData());
        }
    }
    
    stopDataUpdates() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }
    
    // Manual reconnection method
    async forceReconnect() {
        console.log('Manual reconnection initiated...');
        this.connectionRetries = 0;
        this.retryDelay = 1000;
        this.isReconnecting = false;
        this.connectionAttempts = 0;
        
        try {
            const data = await this.fetchData();
            this.updateDashboard(data);
            console.log('Manual reconnection successful!');
        } catch (error) {
            console.error('Manual reconnection failed:', error);
        }
    }
    
    startHeartbeatMonitoring() {
        // Check ESP8266 heartbeat every 30 seconds
        this.heartbeatInterval = setInterval(async () => {
            try {
                const response = await fetch('/api/esp8266/heartbeat', {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                    }
                });
                
                if (response.ok) {
                    const data = await response.json();
                    this.lastHeartbeat = Date.now();
                    
                    if (data.status === 'alive') {
                        console.log('ESP8266 heartbeat: OK');
                    } else {
                        console.warn('ESP8266 heartbeat: Device not responding');
                    }
                } else {
                    console.warn('ESP8266 heartbeat: Failed to check status');
                }
            } catch (error) {
                console.warn('ESP8266 heartbeat: Error checking status:', error.message);
            }
        }, 30000); // Check every 30 seconds
    }
    
    stopHeartbeatMonitoring() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }
    
    destroy() {
        this.stopDataUpdates();
        this.stopHeartbeatMonitoring();
        this.isReconnecting = false;
        Object.values(this.charts).forEach(chart => {
            if (chart) {
                chart.destroy();
            }
        });
    }
}

// Global functions for HTML event handlers
function closeAlert() {
    if (window.safetyDashboard) {
        window.safetyDashboard.closeAlert();
    }
}

function forceReconnect() {
    if (window.safetyDashboard) {
        window.safetyDashboard.forceReconnect();
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.safetyDashboard = new SafetyDashboard();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.safetyDashboard) {
        window.safetyDashboard.destroy();
    }
});
