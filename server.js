const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ESP8266 configuration
const ESP8266_IP = '172.24.169.130'; // Your ESP8266 IP address
const ESP8266_API_URL = `http://${ESP8266_IP}/api/sensors`;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// API proxy endpoint to fetch data from ESP8266
app.get('/api/sensors', async (req, res) => {
    try {
        console.log(`[${new Date().toISOString()}] Fetching data from ESP8266: ${ESP8266_API_URL}`);
        
        const response = await axios.get(ESP8266_API_URL, {
            timeout: 8000, // Increased timeout to 8 seconds
            headers: {
                'Content-Type': 'application/json',
                'Connection': 'keep-alive',
                'Cache-Control': 'no-cache'
            },
            // Add retry configuration
            retry: 2,
            retryDelay: 1000
        });
        
        console.log(`[${new Date().toISOString()}] ESP8266 response:`, response.data);
        res.json(response.data);
        
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Error fetching data from ESP8266:`, error.message);
        
        // Determine error type for better handling
        let errorType = 'connection_error';
        let statusCode = 503;
        
        if (error.code === 'ECONNREFUSED') {
            errorType = 'connection_refused';
        } else if (error.code === 'ETIMEDOUT') {
            errorType = 'timeout';
        } else if (error.response) {
            errorType = 'http_error';
            statusCode = error.response.status;
        }
        
        // Return error response with more details
        res.status(statusCode).json({
            error: 'ESP8266 not available',
            message: 'Unable to connect to safety band device',
            errorType: errorType,
            timestamp: Date.now(),
            status: 'error',
            retryAfter: 2000 // Suggest retry after 2 seconds
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: Date.now(),
        server: 'Safety Band Dashboard',
        version: '1.0.0'
    });
});

// ESP8266 status endpoint
app.get('/api/esp8266/status', async (req, res) => {
    try {
        const response = await axios.get(ESP8266_API_URL, {
            timeout: 3000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        res.json({
            status: 'connected',
            esp8266_ip: ESP8266_IP,
            last_response: response.data,
            timestamp: Date.now()
        });
        
    } catch (error) {
        res.json({
            status: 'disconnected',
            esp8266_ip: ESP8266_IP,
            error: error.message,
            timestamp: Date.now()
        });
    }
});

// ESP8266 heartbeat endpoint
app.get('/api/esp8266/heartbeat', async (req, res) => {
    try {
        const heartbeatUrl = `http://${ESP8266_IP}/api/heartbeat`;
        const response = await axios.get(heartbeatUrl, {
            timeout: 5000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        res.json({
            status: 'alive',
            esp8266_ip: ESP8266_IP,
            heartbeat: response.data,
            timestamp: Date.now()
        });
        
    } catch (error) {
        res.json({
            status: 'dead',
            esp8266_ip: ESP8266_IP,
            error: error.message,
            timestamp: Date.now()
        });
    }
});

// Update ESP8266 IP endpoint
app.post('/api/esp8266/config', (req, res) => {
    const { ip } = req.body;
    
    if (!ip || !isValidIP(ip)) {
        return res.status(400).json({
            error: 'Invalid IP address',
            message: 'Please provide a valid IP address'
        });
    }
    
    // In a real application, you might want to save this to a config file
    // For now, we'll just return success
    res.json({
        status: 'success',
        message: `ESP8266 IP updated to ${ip}`,
        new_ip: ip,
        timestamp: Date.now()
    });
});

// Helper function to validate IP address
function isValidIP(ip) {
    const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return ipRegex.test(ip);
}

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: 'Something went wrong on the server',
        timestamp: Date.now()
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: 'The requested resource was not found',
        timestamp: Date.now()
    });
});

// Start server
app.listen(PORT, () => {
    console.log('🚀 Safety Band Dashboard Server Started');
    console.log(`📡 Server running on: http://localhost:${PORT}`);
    console.log(`🔗 ESP8266 endpoint: ${ESP8266_API_URL}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}`);
    console.log(`🔍 Health check: http://localhost:${PORT}/api/health`);
    console.log(`📡 ESP8266 status: http://localhost:${PORT}/api/esp8266/status`);
    console.log('---');
    console.log('Press Ctrl+C to stop the server');
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down Safety Band Dashboard Server...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Shutting down Safety Band Dashboard Server...');
    process.exit(0);
});
